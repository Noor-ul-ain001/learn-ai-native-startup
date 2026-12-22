// The worker on Pi Durable (spec.md), in a Durable Object. Pi commits every turn to the
// Object's SQLite storage as it happens, so a run cut off mid-flight resumes where it stopped
// instead of starting again or repeating a side effect.
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { createModels } from "@earendil-works/pi-ai/models";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import {
	createRegistry,
	defineExtension,
	defineTool,
	Harness,
	AssistantEntry,
	type ConversationId,
	type EntryRecord,
	type SettledSubmissionRecord,
	type Submission,
	type SubmissionId,
} from "@earendil-works/pi-durable";
import type { FauxResponseStep } from "@earendil-works/pi-ai/providers/faux";
import { openDurableObjectSqliteStorage } from "@earendil-works/pi-durable/storage/sqlite/cloudflare";
import { obj, opt, str } from "@earendil-works/pi-schema";
import { DurableObject } from "cloudflare:workers";
import { TEST_MODEL } from "./model-setting.ts";
import { freshState, report, type RunState } from "./run-state.ts";
import {
	answerFromTool,
	getMonthlySpend,
	INSTRUCTIONS,
	REFUSAL_TEXT,
	scriptedDecision,
	toolCallArguments,
} from "./spend.ts";

// Offline failure tests drive the scripted model; the worker's real model is the
// ACTIVE_MODEL setting in model-setting.ts, read by the Promptfoo eval provider.
const MODEL = TEST_MODEL;

type Scenario = "records" | "refusal" | "kill";

/** What survives a kill: the run's identity, so a restarted object can pick the run up. */
interface DurableRun {
	question: string;
	scenario: Scenario;
	conversationId: ConversationId;
	submissionId: SubmissionId;
	killed: boolean;
}

/** The text of a conversation entry's assistant messages, as the model wrote it. */
function entryText(entry: EntryRecord | undefined): string {
	const parts: string[] = [];
	for (const message of entry?.model ?? []) {
		if (message.role !== "assistant") continue;
		const content: unknown = message.content;
		if (typeof content === "string") {
			parts.push(content);
			continue;
		}
		if (!Array.isArray(content)) continue;
		for (const block of content as Array<{ type?: string; text?: string }>) {
			if (block.type === "text" && typeof block.text === "string") parts.push(block.text);
		}
	}
	return parts.join("").trim();
}

export class PiWorker extends DurableObject<Env> {
	readonly #faux = fauxProvider();
	readonly #models = createModels();
	readonly #registry = createRegistry();
	#harness: Harness | undefined;
	#state: RunState | null = null;
	#run: DurableRun | null = null;
	#resuming = false;
	#callsAtAsk = 0;

	constructor(ctx: DurableObjectState, env: Env) {
		super(ctx, env);
		this.#models.setProvider(this.#faux.provider);
		this.#registry.install(
			defineExtension({
				name: "ledger-desk",
				tools: [
					defineTool({
						name: "get_monthly_spend",
						description: "Read this shop's records for one month and total them. Read-only.",
						parameters: obj({ month: str(), category: opt(str()) }),
						// Read-only, so an interrupted call may rerun after a crash without repeating anything.
						replay: "safe",
						execute: async (args) => {
							const result = getMonthlySpend(args.month, args.category);
							const state = this.#state;
							if (state) {
								state.toolCalls.push("get_monthly_spend");
								state.toolResult = result;
								await this.#saveState();
							}
							return { output: [{ type: "text", text: JSON.stringify(result) }] };
						},
					}),
				],
			}),
		);
		void ctx.blockConcurrencyWhile(async () => {
			this.#state = (await ctx.storage.get<RunState>("state")) ?? null;
			this.#run = (await ctx.storage.get<DurableRun>("run")) ?? null;
		});
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		try {
			if (url.pathname === "/ask" && request.method === "POST") return await this.#ask(request);
			if (url.pathname === "/state") return await this.#report();
			if (url.pathname === "/kill" && request.method === "POST") return await this.#kill();
			return Response.json({ error: "not found" }, { status: 404 });
		} catch (error) {
			return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
		}
	}

	async #ask(request: Request): Promise<Response> {
		const body = (await request.json()) as { scenario?: string; question?: string };
		const scenario: Scenario = body.scenario === "kill" || body.scenario === "refusal" ? body.scenario : "records";
		const question = body.question ?? "";

		this.#state = freshState();
		this.#run = null;
		this.#callsAtAsk = this.#faux.state.callCount;
		this.#faux.setResponses(this.#script(scenario, question));
		await this.#saveState();

		const harness = await this.#open();
		const conversation = await harness.root(BACKGROUND_CONTEXT, {
			agent: { model: MODEL, instructions: INSTRUCTIONS },
		});
		const submission = await conversation.submit({ type: "input", content: question }, BACKGROUND_CONTEXT);
		this.#run = {
			question,
			scenario,
			conversationId: conversation.id,
			submissionId: submission.id,
			killed: false,
		};
		await this.#saveRun();
		this.ctx.waitUntil(this.#watch(submission));
		return Response.json({ accepted: true }, { status: 202 });
	}

	async #report(): Promise<Response> {
		const state = this.#state ?? (await this.#loadState());
		if (!state) return Response.json(report(freshState()));
		// The faux provider counts model calls on this instance; the count is what /state reports.
		state.modelCalls = Math.max(state.modelCalls, this.#faux.state.callCount - this.#callsAtAsk);
		// A killed run is picked up again here, whether this object survived the kill or was restarted.
		if (this.#run?.killed && state.phase !== "done") this.ctx.waitUntil(this.#resume());
		return Response.json(report(state));
	}

	async #kill(): Promise<Response> {
		if (this.#run) {
			this.#run.killed = true;
			await this.#saveRun();
		}
		// The process dies: everything held in memory goes, and only what was committed stays.
		// The harness is closed (which aborts its in-flight model request) and dropped; the next
		// request opens a fresh harness over the same Durable Object SQLite storage.
		const harness = this.#harness;
		this.#harness = undefined;
		this.#state = null;
		this.#resuming = false;
		if (harness) {
			await harness.close(BACKGROUND_CONTEXT).catch(() => undefined);
		}
		return Response.json({ killed: true });
	}

	/** Picks a killed run up from durable storage, without asking the question again. */
	async #resume(): Promise<void> {
		if (this.#resuming) return;
		const run = this.#run;
		const state = this.#state ?? (await this.#loadState());
		if (!run || !state || state.phase === "done") return;
		this.#resuming = true;
		state.phase = "resuming";
		await this.#saveState();
		try {
			// The retried model call needs a script again: the queue lived in memory and died with the process.
			this.#faux.setResponses(this.#retryScript(run));
			const harness = await this.#open();
			harness.resume();
			const submission = await harness.submission(run.submissionId, BACKGROUND_CONTEXT);
			if (!submission) {
				state.phase = "lost";
				return;
			}
			const settled = await submission.wait(BACKGROUND_CONTEXT).catch(() => undefined);
			if (settled?.status === "done") {
				state.answer = await this.#answerText(settled);
				state.phase = "done";
				state.resumed = true;
			} else {
				state.phase = "lost";
			}
		} catch {
			state.phase = "lost";
		} finally {
			this.#resuming = false;
			await this.#saveState();
		}
	}

	/** Waits for one run and records what came of it. */
	async #watch(submission: Submission): Promise<void> {
		const settled = await submission.wait(BACKGROUND_CONTEXT).catch(() => undefined);
		const state = this.#state;
		if (!state) return;
		if (settled?.status === "done") {
			state.answer = await this.#answerText(settled);
			state.phase = "done";
		} else {
			state.phase = "lost";
		}
		await this.#saveState();
	}

	/**
	 * The answer: the tool's number when the tool ran, otherwise the model's own words (a
	 * refusal). The model never does the arithmetic.
	 */
	async #answerText(settled: SettledSubmissionRecord): Promise<string> {
		const state = this.#state;
		if (!state || settled.status !== "done" || settled.answer === undefined) return "";
		if (state.toolResult) return answerFromTool(state.toolResult);
		const harness = this.#harness;
		if (!harness) return "";
		const conversation = await harness.conversation(settled.conversationId, BACKGROUND_CONTEXT);
		if (!conversation) return "";
		// The answer entry is named by the settled submission; AssistantEntry reads it without a new write.
		const entry = await conversation.commit((tx) => tx.entry(AssistantEntry, settled.answer), BACKGROUND_CONTEXT);
		return entryText(entry) || REFUSAL_TEXT;
	}

	async #open(): Promise<Harness> {
		if (this.#harness) return this.#harness;
		const storage = await openDurableObjectSqliteStorage(this.ctx.storage);
		this.#harness = await Harness.open(
			storage,
			{
				models: this.#models,
				registry: this.#registry,
				// A model request the process died during is retried; a short backoff keeps the test quick.
				settings: { retry: { enabled: true, maxRetries: 5, baseDelayMs: 10 } },
			},
			BACKGROUND_CONTEXT,
		);
		return this.#harness;
	}

	#script(scenario: Scenario, question: string): FauxResponseStep[] {
		const decision = scriptedDecision(question);
		if (decision.kind === "refuse") return [fauxAssistantMessage(REFUSAL_TEXT)];
		const call = fauxAssistantMessage([fauxToolCall("get_monthly_spend", toolCallArguments(decision))], { stopReason: "toolUse" });
		if (scenario === "kill") {
			// The second call hangs on purpose: that is the moment the kill test kills. It listens
			// for the harness's abort so closing the harness (the simulated process death) can end it.
			const hang: FauxResponseStep = (_context, options) =>
				new Promise((_resolve, reject) => {
					const signal = options?.signal;
					if (signal?.aborted) return reject(new Error("kill test"));
					signal?.addEventListener("abort", () => reject(new Error("kill test")), { once: true });
				});
			return [call, hang, call, fauxAssistantMessage("")];
		}
		return [call, fauxAssistantMessage("")];
	}

	/** What a retried run may ask for: the answer alone, or the whole round again from the question. */
	#retryScript(run: DurableRun): FauxResponseStep[] {
		const decision = scriptedDecision(run.question);
		if (decision.kind === "refuse") return [fauxAssistantMessage(REFUSAL_TEXT)];
		return [
			fauxAssistantMessage(""),
			fauxAssistantMessage([fauxToolCall("get_monthly_spend", toolCallArguments(decision))], { stopReason: "toolUse" }),
			fauxAssistantMessage(""),
		];
	}

	async #loadState(): Promise<RunState | null> {
		this.#state = (await this.ctx.storage.get<RunState>("state")) ?? null;
		this.#run = (await this.ctx.storage.get<DurableRun>("run")) ?? this.#run;
		return this.#state;
	}

	async #saveState(): Promise<void> {
		if (this.#state) await this.ctx.storage.put("state", this.#state);
	}

	async #saveRun(): Promise<void> {
		if (this.#run) await this.ctx.storage.put("run", this.#run);
	}
}
