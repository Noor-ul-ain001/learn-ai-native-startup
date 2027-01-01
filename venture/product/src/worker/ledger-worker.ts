// The durable udhaar worker (step 18): Pi Durable in a Durable Object, one object per conversation,
// named company:<companyId>:conversation:<conversationId> from the verified session. Pi commits every
// turn to the object's SQLite storage, so a killed conversation resumes where it stopped. Every tool
// comes from the one tool layer (src/tools/) and reaches the shop's records only through the door.
// A tool that needs the owner parks on a signal: no code runs while it waits; the owner's signed-link
// decision (or the deadline) wakes it.
//
// Learning code, local only (decision log, 2026-12-22): the shop's books here are the in-memory fake
// adapter, kept outside the object so a simulated kill does not lose them (they stand for the outside
// system of record); a fixed test company until step 20; recorded model answers only.
import { memoryUsage, settledToUsage, type UsageLog } from "../platform/usage.ts";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { fauxProvider, type FauxResponseStep } from "@earendil-works/pi-ai/providers/faux";
import {
	AssistantEntry,
	createRegistry,
	defineExtension,
	defineSignal,
	defineTool,
	Harness,
	type EntryRecord,
	type SettledSubmissionRecord,
	type Submission,
	type SubmissionId,
	type TaskId,
} from "@earendil-works/pi-durable";
import { openDurableObjectSqliteStorage } from "@earendil-works/pi-durable/storage/sqlite/cloudflare";
import { obj, opt, str, unsafe } from "@earendil-works/pi-schema";
import { DurableObject } from "cloudflare:workers";
import { z } from "zod";
import { SimulatedCrash, type LedgerAdapter } from "../dsor/adapter.ts";
import { createFakeAdapter } from "../dsor/adapters/fake.ts";
import { Door } from "../dsor/door.ts";
import { r2EvidenceStore } from "../evidence.ts";
import { gatewayOf, pageReader, scriptedExtractor, type Extractor } from "../extraction.ts";
import { TEST_MODEL } from "../model-setting.ts";
import { asAgent, type TenantContext } from "../tenant.ts";
import { TOOLS } from "../tools/registry.ts";
import { runTool, type LedgerTool, type Memo, type ToolCallContext, type Wake } from "../tools/runner.ts";
import { INSTRUCTIONS } from "./instructions.ts";
import { lastText, SCENARIOS, script, type Scenario } from "./scripts.ts";
import { workerSecrets } from "./secrets.ts";

/** A person's decision, delivered to the parked tool. */
export const ApprovalSignal = defineSignal({
	name: "ledger.approval",
	version: 1,
	schema: obj({ proposalId: str(), decision: str(), reason: opt(str()), decisionId: str() }),
});

type Phase = "idle" | "running" | "waiting_for_person" | "done" | "lost";

interface MessageRecord {
	messageId: string;
	text: string;
	submissionId: SubmissionId;
	settled: boolean;
	answer?: string;
}

interface WorkerState {
	name: string;
	conversation: string;
	companyId: string;
	userId: string;
	scenario: Scenario;
	day: string;
	phase: Phase;
	messages: MessageRecord[];
	toolLog: { tool: string; messageId: string; event: "start" | "end" }[];
	approvals: { proposalId: string; status: string }[];
	parkedTools: number;
	resumed: boolean;
	killed: boolean;
	clockOffsetMs: number;
}

/** The shop's books, outside the object: a kill of the conversation does not touch them. */
const BOOKS = new Map<string, { adapter: LedgerAdapter; outbox: string[]; usage: UsageLog }>();

const CLEAN_PAGE = {
	lines: [
		{ line: 1, customer: "Customer 01", amount: "500", direction: "credit" as const, confidence: "sure" as const },
		{ line: 2, customer: "Customer 02", amount: "1250", direction: "credit" as const, confidence: "sure" as const },
		{ line: 3, customer: "Customer 01", amount: "200", direction: "payment" as const, confidence: "sure" as const },
	],
};

function entryText(entry: EntryRecord | undefined): string {
	const parts: string[] = [];
	for (const message of entry?.model ?? []) {
		if (message.role !== "assistant") continue;
		const content: unknown = message.content;
		if (typeof content === "string") parts.push(content);
		else if (Array.isArray(content)) {
			for (const block of content as { type?: string; text?: string }[]) if (block.type === "text" && typeof block.text === "string") parts.push(block.text);
		}
	}
	return parts.join("").trim();
}

/** A tool's input schema for the model: the same Zod schema the tool validates with, as JSON Schema. */
function parametersOf(tool: LedgerTool) {
	const schema = z.toJSONSchema(tool.input) as Record<string, unknown>;
	delete schema.$schema;
	return unsafe<Record<string, unknown>>(schema as never);
}

export class LedgerWorker extends DurableObject<Env> {
	readonly #faux = fauxProvider();
	readonly #models = createModels();
	readonly #registry = createRegistry();
	#harness: Harness | undefined;
	#opening: Promise<Harness> | undefined;
	#state: WorkerState | null = null;
	#door: Door | undefined;
	#epoch = 0;
	#currentMessage = "";
	#killSwitch = new AbortController();
	#resuming = false;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.#models.setProvider(this.#faux.provider);
		this.#registry.install(
			defineExtension({
				name: "ledger-desk-udhaar",
				tools: TOOLS.map((tool) =>
					defineTool({
						name: tool.name,
						description: tool.description,
						parameters: parametersOf(tool),
						// Every side effect inside goes through the door with a memoized key, so a rerun after a crash repeats nothing.
						replay: "safe",
						execute: (args: unknown, api: never, context: never) => this.#runTool(tool, args, api, context),
					} as never),
				),
			}),
		);
		void ctx.blockConcurrencyWhile(async () => {
			this.#state = (await ctx.storage.get<WorkerState>("state")) ?? null;
		});
	}

	#now(): number {
		return Date.now() + (this.#state?.clockOffsetMs ?? 0);
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const route = url.pathname;
		try {
			if (route === "/approvals" && request.method === "POST") return await this.#approval(request);
			const company = request.headers.get("x-ledger-company") ?? "";
			const user = request.headers.get("x-ledger-user") ?? "";
			if (route === "/test/start" && request.method === "POST") return await this.#start(request, company, user);
			const state = this.#state;
			// The session's company must be this object's company: the name came from it.
			if (!state || state.companyId !== company || state.userId !== user) return Response.json({ error: "not found" }, { status: 404 });
			if (route === "/messages" && request.method === "POST") return await this.#message(request);
			if (route === "/state") return await this.#report();
			if (route === "/test/outbox") return Response.json({ links: this.#books().outbox });
			if (route === "/test/kill" && request.method === "POST") return await this.#kill();
			if (route === "/test/crash-after-post" && request.method === "POST") return this.#crashAfterPost();
			if (route === "/test/advance-clock" && request.method === "POST") return await this.#advance(request);
			if (route === "/test/tick" && request.method === "POST") return await this.#tick();
			return Response.json({ error: "not found" }, { status: 404 });
		} catch (error) {
			// The reason goes to the log by kind only; the caller gets no internal detail.
			console.error(JSON.stringify({ event: "worker_error", route, kind: error instanceof Error ? error.name : "unknown" }));
			return Response.json({ error: "something went wrong; try again" }, { status: 500 });
		}
	}

	override async alarm(): Promise<void> {
		const harness = await this.#open();
		await this.#arm({ ...harness.wake(), active: true });
		harness.resume();
	}

	// --- conversation ------------------------------------------------------------------------

	async #start(request: Request, companyId: string, userId: string): Promise<Response> {
		const body = (await request.json()) as { scenario?: string; day?: string };
		const scenario = SCENARIOS.find((s) => s === body.scenario);
		const day = /^\d{4}-\d{2}-\d{2}$/.test(body.day ?? "") ? body.day! : "";
		const name = request.headers.get("x-ledger-name") ?? "";
		const conversation = request.headers.get("x-ledger-conversation") ?? "";
		if (!scenario || !day || !name) return Response.json({ error: "scenario and day are required" }, { status: 400 });
		this.#state = {
			name,
			conversation,
			companyId,
			userId,
			scenario,
			day,
			phase: "idle",
			messages: [],
			toolLog: [],
			approvals: [],
			parkedTools: 0,
			resumed: false,
			killed: false,
			clockOffsetMs: 0,
		};
		await this.#save();
		// Synthetic books for the test company: made-up customers, no real data.
		const adapter = createFakeAdapter();
		BOOKS.set(name, { adapter, outbox: [], usage: memoryUsage() });
		await adapter.admin.addMembership(companyId, userId, "shop_owner");
		const owner: TenantContext = { companyId, userId, sessionId: "test-start", principal: "human" };
		if (scenario.startsWith("ask-balance")) {
			await adapter.postConfirmedDay(
				{ companyId },
				{
					day,
					entries: CLEAN_PAGE.lines.map((l) => ({ account: null, label: l.customer, amount: { amount: l.amount, currency: "PKR" as const }, direction: l.direction, sourceLine: l.line })),
				},
				`seed-${day}`,
			);
		} else {
			// The owner sent tonight's page earlier; its reading is a recorded model answer.
			const raw = new TextEncoder().encode(`synthetic udhaar page ${day}`);
			const bytes = btoa(String.fromCharCode(...raw));
			// The hash is of the photo's bytes, as R2 evidence checks it, not of their base64 text.
			const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", raw)), (b) => b.toString(16).padStart(2, "0")).join("");
			await runTool(TOOLS.find((t) => t.name === "submit_page_photo")!, { day, photo: { sha256, contentType: "image/jpeg", base64: bytes } }, {
				...this.#toolBase(owner),
				extractor: scriptedExtractor(CLEAN_PAGE),
			});
		}
		this.#faux.setResponses(script(scenario, day).map((step) => this.#tracked(step)));
		return Response.json({ started: true });
	}

	async #message(request: Request): Promise<Response> {
		const { messageId, text } = (await request.json()) as { messageId?: string; text?: string };
		if (!messageId || !/^[A-Za-z0-9_-]{1,64}$/.test(messageId) || typeof text !== "string" || text.length > 4000) {
			return Response.json({ error: "messageId and text are required" }, { status: 400 });
		}
		const state = this.#state!;
		// The same message delivered twice is one submission (the requestId), and is watched once.
		if (state.messages.some((m) => m.messageId === messageId)) return Response.json({ accepted: true, duplicate: true }, { status: 202 });
		const harness = await this.#open();
		const conversation = await harness.root(BACKGROUND_CONTEXT, { agent: { model: TEST_MODEL, instructions: INSTRUCTIONS } });
		await this.#arm({ ...harness.wake(), active: true });
		const submission = await conversation.submit({ type: "input", content: text, requestId: messageId }, BACKGROUND_CONTEXT);
		if (state.messages.some((m) => m.messageId === messageId)) return Response.json({ accepted: true, duplicate: true }, { status: 202 });
		state.messages.push({ messageId, text, submissionId: submission.id, settled: false });
		state.phase = state.parkedTools > 0 ? "waiting_for_person" : "running";
		await this.#save();
		this.ctx.waitUntil(this.#watch(submission, messageId, this.#epoch));
		return Response.json({ accepted: true }, { status: 202 });
	}

	async #watch(submission: Submission, messageId: string, epoch: number): Promise<void> {
		const settled = await submission.wait(BACKGROUND_CONTEXT).catch(() => undefined);
		if (epoch !== this.#epoch) return; // the process "died": a later resume settles it
		await this.#settle(messageId, settled);
	}

	async #settle(messageId: string, settled: SettledSubmissionRecord | undefined): Promise<void> {
		const state = this.#state;
		const record = state?.messages.find((m) => m.messageId === messageId);
		if (!state || !record || record.settled) return;
		record.settled = true;
		if (settled?.status === "done") record.answer = await this.#answerText(settled);
		else state.phase = "lost";
		if (state.phase !== "lost" && state.messages.every((m) => m.settled)) state.phase = "done";
		await this.#save();
	}

	async #answerText(settled: SettledSubmissionRecord): Promise<string> {
		if (settled.status !== "done" || settled.answer === undefined) return "";
		const conversation = await this.#harness?.conversation(settled.conversationId, BACKGROUND_CONTEXT);
		if (!conversation) return "";
		const entry = await conversation.commit((tx) => tx.entry(AssistantEntry, settled.answer), BACKGROUND_CONTEXT);
		return entryText(entry);
	}

	async #report(): Promise<Response> {
		const state = this.#state!;
		// A killed conversation is picked up again from durable storage, not asked again.
		if (state.killed && state.phase !== "done" && state.phase !== "lost") this.ctx.waitUntil(this.#resume());
		const month = await this.#books().adapter.readMonth({ companyId: state.companyId }, state.day.slice(0, 7));
		const postings = Object.values(month.days).filter((s) => s === "confirmed").length - (state.scenario.startsWith("ask-balance") ? 1 : 0);
		return Response.json({
			name: state.name,
			phase: state.phase,
			answers: state.messages.filter((m) => m.settled && m.answer !== undefined).map((m) => m.answer),
			toolLog: state.toolLog,
			postings,
			approvals: state.approvals,
			parkedTools: state.parkedTools,
			resumed: state.resumed,
		});
	}

	// --- the tool host -----------------------------------------------------------------------

	#toolBase(tenant: TenantContext): ToolCallContext {
		const books = this.#books();
		const pages = (this.env as { PAGES?: R2Bucket }).PAGES;
		return {
			tenant,
			door: this.#getDoor(),
			now: () => this.#now(),
			memo: memoInMemory(),
			// The founder's free image model when its key is bound; without one, no page is read (the owner reads the lines out).
			extractor: this.#extractor(),
			usage: books.usage,
			// Page photos go to R2 under the signed-in company's key; the door keeps the reference.
			// PAGES is bound only once R2 is enabled (cloudflare.config.ts).
			...(pages ? { evidence: r2EvidenceStore(pages) } : {}),
			approvals: {
				// The link goes to the owner only (rule 6). Here: the test outbox; a channel arrives in step 20.
				send: async (_to, _companyId, link) => {
					books.outbox.push(link);
				},
			},
			conversation: this.#state?.conversation,
		};
	}

	async #runTool(tool: LedgerTool, args: unknown, api: PiToolApi, context: unknown): Promise<unknown> {
		const state = this.#state!;
		const messageId = this.#currentMessage;
		state.toolLog.push({ tool: tool.name, messageId, event: "start" });
		await this.#save();
		const checkpoint = api.checkpoint as { proposalId: string } | undefined;
		let wake: Wake | undefined;
		if (api.wake && checkpoint) {
			const signal = api.wake.reason === "signal" ? await api.readSignal(ApprovalSignal, `approval-${checkpoint.proposalId}`, context) : undefined;
			wake = signal?.kind === "value" ? { kind: "signal", value: signal.value as never } : { kind: "expired" };
		}
		const parsed = tool.input.safeParse(args);
		if (!parsed.success) return { output: [{ type: "text", text: JSON.stringify({ code: "INVALID_INPUT" }) }], isError: true };
		const memo: Memo = {
			get: (name) => api.memo(name, context) as never,
			set: (name, candidate) => api.memo(name, candidate as never, context) as never,
		};
		const step = await tool.execute(parsed.data, {
			...this.#toolBase(asAgent({ companyId: state.companyId, userId: state.userId, sessionId: `conversation:${state.conversation}`, principal: "human" })),
			memo,
			...(wake ? { wake } : {}),
			...(checkpoint ? { checkpoint } : {}),
		});
		if (step.kind === "park") {
			// Who to wake when the owner answers: kept with the conversation, by proposal.
			await this.ctx.storage.put(`parked:${step.checkpoint.proposalId}`, api.taskId);
			if (!state.approvals.some((a) => a.proposalId === step.checkpoint.proposalId)) state.approvals.push({ proposalId: step.checkpoint.proposalId, status: "pending" });
			state.parkedTools += 1;
			state.phase = "waiting_for_person";
			await this.#save();
			return { kind: "sleep", signals: [ApprovalSignal.key(step.signalKey)], until: step.until, checkpoint: step.checkpoint };
		}
		if (wake && checkpoint) {
			const approval = state.approvals.find((a) => a.proposalId === checkpoint.proposalId);
			if (approval) approval.status = wake.kind === "expired" ? "expired" : wake.value.decision;
			state.parkedTools = Math.max(0, state.parkedTools - 1);
			state.phase = "running";
		}
		state.toolLog.push({ tool: tool.name, messageId, event: "end" });
		await this.#save();
		return { output: [{ type: "text", text: JSON.stringify(step.output) }], isError: step.kind === "result" && step.isError === true };
	}

	/** The owner's signed-link decision: the door checks the link, then the parked tool is woken. */
	async #approval(request: Request): Promise<Response> {
		const { link, decision, reason } = (await request.json()) as { link?: string; decision?: string; reason?: string };
		if (typeof link !== "string" || (decision !== "approve" && decision !== "reject")) return Response.json({ error: "link and decision are required" }, { status: 400 });
		if (!this.#state) return Response.json({ error: "invalid link" }, { status: 403 });
		const decided = await this.#getDoor().decideByLink(link, { decision, ...(typeof reason === "string" ? { reason: reason.slice(0, 500) } : {}) });
		if (decided.status !== "COMMITTED") {
			const status = decided.code === "LINK_EXPIRED" ? 410 : decided.code === "INVALID_LINK" ? 403 : 409;
			return Response.json({ status: decided.status, code: decided.code }, { status });
		}
		const signal = decided.result.signal as { proposalId: string; decision: string; reason?: string; decisionId: string };
		const taskId = await this.ctx.storage.get<TaskId>(`parked:${signal.proposalId}`);
		if (taskId === undefined) return Response.json({ decided: true, delivered: "not_found" });
		const harness = await this.#open();
		await this.#arm({ ...harness.wake(), active: true });
		const delivered = await harness.signal(taskId, ApprovalSignal, `approval-${signal.proposalId}`, signal, BACKGROUND_CONTEXT);
		return Response.json({ decided: true, delivered });
	}

	// --- durability --------------------------------------------------------------------------

	async #open(): Promise<Harness> {
		if (this.#harness) return this.#harness;
		this.#opening ??= (async () => {
			const storage = await openDurableObjectSqliteStorage(this.ctx.storage);
			const harness = await Harness.open(
				storage,
				{
					models: this.#models,
					registry: this.#registry,
					now: () => this.#now(),
					onWake: (wake) => void this.#arm(wake).catch(() => this.ctx.abort("alarm write failed")),
					settings: { retry: { enabled: true, maxRetries: 5, baseDelayMs: 10 } },
				},
				BACKGROUND_CONTEXT,
			);
			this.#harness = harness;
			this.#opening = undefined;
			await this.#arm(harness.wake());
			return harness;
		})();
		return this.#opening;
	}

	/** Keeps the object's alarm on the earliest sleep (in this clock) or a heartbeat while work runs. */
	async #arm(wake: { active: boolean; at?: number }): Promise<void> {
		const offset = this.#state?.clockOffsetMs ?? 0;
		const heartbeat = wake.active ? Date.now() + 60_000 : undefined;
		const sleep = wake.at === undefined ? undefined : wake.at - offset;
		const at = heartbeat === undefined || sleep === undefined ? (heartbeat ?? sleep) : Math.min(heartbeat, sleep);
		if (at === undefined) await this.ctx.storage.deleteAlarm();
		else await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 1));
	}

	/** Picks a killed conversation up from its storage: Pi reruns the interrupted tool, which repeats nothing. */
	async #resume(): Promise<void> {
		const state = this.#state;
		if (this.#resuming || !state || state.phase === "done" || state.phase === "lost") return;
		this.#resuming = true;
		try {
			const harness = await this.#open();
			harness.resume();
			for (const message of state.messages.filter((m) => !m.settled)) {
				const submission = await harness.submission(message.submissionId, BACKGROUND_CONTEXT);
				const settled = submission ? await submission.wait(BACKGROUND_CONTEXT).catch(() => undefined) : undefined;
				state.resumed = true;
				await this.#settle(message.messageId, settled);
			}
			state.killed = false;
			await this.#save();
		} finally {
			this.#resuming = false;
		}
	}

	// --- test hooks (learning code; the entrypoint serves them only when TEST_HOOKS is on) ------

	/** The process dies: memory goes, only what was committed stays. Pi's harness is closed and dropped. */
	async #kill(): Promise<Response> {
		const state = this.#state!;
		state.killed = true;
		await this.#save();
		this.#epoch++;
		const harness = this.#harness;
		this.#harness = undefined;
		this.#opening = undefined;
		// Close first, so the tool cut off by the kill has no result committed; then end the hung call.
		const closing = harness?.close(BACKGROUND_CONTEXT).catch(() => undefined);
		this.#killSwitch.abort();
		this.#killSwitch = new AbortController();
		await closing;
		return Response.json({ killed: true });
	}

	/** The next posting reaches the books, then the process hangs until it is killed. */
	#crashAfterPost(): Response {
		const signal = this.#killSwitch.signal;
		this.#books().adapter.admin.crashAfterNext(
			"post_confirmed_day",
			() =>
				new Promise<never>((_resolve, reject) => {
					if (signal.aborted) reject(new SimulatedCrash());
					signal.addEventListener("abort", () => reject(new SimulatedCrash()), { once: true });
				}),
		);
		return Response.json({ armed: true });
	}

	async #advance(request: Request): Promise<Response> {
		const { ms } = (await request.json()) as { ms?: number };
		if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return Response.json({ error: "ms is required" }, { status: 400 });
		this.#state!.clockOffsetMs += ms;
		await this.#save();
		return Response.json({ now: this.#now() });
	}

	async #tick(): Promise<Response> {
		const harness = await this.#open();
		await this.#arm({ ...harness.wake(), active: true });
		harness.resume();
		return Response.json({ ticked: true });
	}

	// --- helpers -----------------------------------------------------------------------------

	#extractor(): Extractor {
		const apiKey = this.env.OPENROUTER_API_KEY?.trim();
		if ((this.env.TEST_HOOKS as string) === "on") return scriptedExtractor({ lines: [] });
		return pageReader({ apiKey: apiKey ?? "", madeUp: (this.env.MADE_UP_DATA as string) === "on", gateway: gatewayOf(this.env) });
	}

	#books() {
		const books = BOOKS.get(this.#state?.name ?? "");
		if (!books) throw new Error("this conversation has no books; start it first");
		return books;
	}

	#getDoor(): Door {
		this.#door ??= new Door({
			adapters: { fake: this.#lazyAdapter() },
			settings: { adapterFor: async () => "fake" },
			settled: (e) => settledToUsage(this.#books().usage, () => this.#now())(e),
			now: () => this.#now(),
			linkSecret: workerSecrets(this.env).link,
		});
		return this.#door;
	}

	/** The door's adapter, looked up per call, so a restarted conversation reaches the same books. */
	#lazyAdapter(): LedgerAdapter {
		return new Proxy({} as LedgerAdapter, {
			get: (_target, prop) => {
				const adapter = this.#books().adapter as unknown as Record<PropertyKey, unknown>;
				const value = adapter[prop];
				return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(adapter) : value;
			},
		});
	}

	/** Each recorded model turn notes which message it answers, so the tool log can show the order. */
	#tracked(step: FauxResponseStep): FauxResponseStep {
		return (context, options, fauxState, model) => {
			const text = lastText(context as never, "user");
			this.#currentMessage = this.#state?.messages.find((m) => m.text === text)?.messageId ?? this.#currentMessage;
			return typeof step === "function" ? step(context, options, fauxState, model) : step;
		};
	}

	async #save(): Promise<void> {
		if (this.#state) await this.ctx.storage.put("state", this.#state);
	}
}

/** The parts of Pi's ToolExecutionApi the host uses. */
interface PiToolApi {
	readonly taskId: TaskId;
	readonly wake: { reason: string } | undefined;
	readonly checkpoint: unknown;
	memo(name: string, context: unknown): Promise<unknown>;
	memo(name: string, candidate: unknown, context: unknown): Promise<unknown>;
	readSignal(token: typeof ApprovalSignal, key: string, context: unknown): Promise<{ kind: "value"; value: unknown } | { kind: "expired" } | undefined>;
}

function memoInMemory(): Memo {
	const values = new Map<string, unknown>();
	return {
		get: async (name) => values.get(name) as never,
		set: async (name, candidate) => {
			if (!values.has(name)) values.set(name, candidate);
			return values.get(name) as never;
		},
	};
}
