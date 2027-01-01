// Long work in the chat (step 23): the month-end close as an MCP Task backed by the step 19 Workflow,
// with a status tool for apps without Tasks; two events by poll; and a confirmation before the one
// action that can't be undone, closing the month. The server keeps nothing between calls: a job is
// read from the case file, and a confirmation's context travels sealed with the client. The confirmation
// is MCP's URL elicitation: the app opens the approval page, because a person approves only there
// (roles.ts, "by signed link only"). An answer that comes back through a chat never counts as a yes.
import { PAYMENT_NEEDED, WorkerRefusal } from "../platform/workers.ts";
import { pakistanMonth } from "../pakistan-time.ts";
import { createRequestStateCodec, inputRequired, ProtocolError, ProtocolErrorCode, type McpServer, type ServerContext } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Door } from "../dsor/door.ts";
import { formatPkr, sumRupees } from "../money.ts";
import { parseWorkflowInstanceId, workflowInstanceId } from "../process/close-process.ts";
import { can } from "../roles.ts";
import { currentView, type CaseRecord } from "../ssor/case-file.ts";
import { asAgent } from "../tenant.ts";
import type { ResolvedTenant } from "../tenant-module.ts";
import { checkCloseReady } from "../tools/months.ts";
import type { ToolCallContext } from "../tools/runner.ts";
import { EVENT_TYPES, EVENTS_EXTENSION, isEventName, type EventFeed } from "./events.ts";

export const TASKS_EXTENSION = "io.modelcontextprotocol/tasks";
/** How long a person has to answer a confirmation before it must be asked again. */
export const CONFIRM_TTL_SECONDS = 10 * 60;
const POLL_MS = 60_000;

export interface LongWork {
	/** Starts (or finds) this company's close for a month: the Workflow, through the step 19 starter. */
	start(month: string): Promise<{ created: boolean }>;
	/** The close's own case records, for this company only. */
	records(month: string): Promise<CaseRecord[]>;
	readonly feed: EventFeed;
}

export interface LongWorkDeps {
	readonly door: Door;
	readonly now: () => number;
	readonly work: LongWork;
	/** At least 32 bytes, the same for every instance of the server. */
	readonly stateSecret: string;
	readonly baseUrl?: string;
}

const Month = z.string().regex(/^\d{4}-\d{2}$/);
type Answer = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };
const say = (text: string, structuredContent: Record<string, unknown>, isError = false): Answer => ({ content: [{ type: "text", text }], structuredContent, ...(isError ? { isError } : {}) });
const refuse = (code: string, message: string, extra: Record<string, unknown> = {}) => say(`Refused (${code}). ${message}`, { code, message, ...extra }, true);

type Sealed = { tool: "close_month"; month: string; proposalId: string; payloadHash: string };
/** `requestState` is HMAC-sealed, bound to the company, the person and the method, and expires. */
export const confirmationCodec = (secret: string, tenant: ResolvedTenant) =>
	createRequestStateCodec<Sealed>({ key: secret, ttlSeconds: CONFIRM_TTL_SECONDS, bind: (ctx) => `${tenant.companyId}\0${tenant.userId}\0${ctx.mcpReq.method}` });

/** What this request's client says it can do. Read per request: the server is stateless. */
function clientCan(ctx: ServerContext) {
	const caps = (ctx.mcpReq.envelope as Record<string, unknown> | undefined)?.["io.modelcontextprotocol/clientCapabilities"] as { elicitation?: Record<string, unknown>; extensions?: Record<string, unknown> } | undefined;
	return { tasks: caps?.extensions?.[TASKS_EXTENSION] !== undefined, openPage: caps?.elicitation?.url !== undefined };
}

export interface JobView {
	readonly jobId: string;
	readonly month: string;
	readonly state: string;
	readonly done: boolean;
	readonly succeeded: boolean;
	readonly message: string;
	readonly startedAt: string;
	readonly updatedAt: string;
	readonly proposalId?: string;
}

const RUNNING: Record<string, string> = {
	started: "Started. The statements are being prepared.",
	waiting_for_days: "Waiting for you: some days have no answer yet. Confirm each day or say it had no udhaar.",
	waiting_for_statement: "Waiting for a person to approve a statement.",
	paused: "Paused by Ledger Desk for now. Nothing is lost: it goes on by itself, so there is no need to start it again.",
	resumed: "Going on again after a pause.",
	waiting_for_close: "Every statement is approved. Waiting for a person to approve the close itself.",
};
const ENDED: Record<string, string> = {
	closed: "The month is closed.",
	stopped: "Ended: it was paused for too long. Nothing new was started.",
	budget_exhausted: "Stopped: the day's work budget ran out.",
	locked: "Another close already holds this month.",
	days_unresolved: "Ended: the open days were not resolved in time.",
	review_timed_out: "Ended: nobody approved in time. Nothing changed.",
	statement_rejected: "Ended: a statement was rejected and is held for a person.",
	not_approved_in_books: "Ended: the books hold no approval. Nothing changed.",
	not_ready: "Ended: the month was not ready to close.",
	not_authorized: "Stopped: the person this close was started for may no longer do it.",
};

export function jobView(companyId: string, month: string, records: readonly CaseRecord[]): JobView | null {
	if (!records.some((r) => r.data?.event === "close_started" || r.data?.event === "process_running")) return null;
	const view = currentView(records);
	const raw = view.state ?? "started";
	const state = raw === "waiting_for_owner" ? (view.waitingOn?.kind === "close_approval" ? "waiting_for_close" : "waiting_for_statement") : raw;
	const done = state in ENDED;
	return {
		jobId: workflowInstanceId(companyId, month),
		month,
		state,
		done,
		succeeded: state === "closed",
		message: ENDED[state] ?? RUNNING[state] ?? "Working.",
		startedAt: new Date(Math.min(...records.map((r) => r.recordedAt))).toISOString(),
		updatedAt: new Date(Math.max(...records.map((r) => r.recordedAt))).toISOString(),
		...(!done && view.waitingOn?.proposalId ? { proposalId: view.waitingOn.proposalId } : {}),
	};
}

export function registerLongWork(server: McpServer, tenant: ResolvedTenant, deps: LongWorkDeps, toolContext: () => ToolCallContext, observe: <T extends { isError?: boolean }>(tool: string, run: () => Promise<T>, input?: unknown) => Promise<T>): void {
	const agent = asAgent(tenant);
	const codec = confirmationCodec(deps.stateSecret, tenant);
	const pageFor = (proposalId: string) => (deps.baseUrl ? `${deps.baseUrl}/approve?p=${encodeURIComponent(proposalId)}` : undefined);

	/** A handle is read only if it names this member's own company; any other is unknown. */
	const jobOf = async (handle: string): Promise<JobView | null> => {
		const parsed = parseWorkflowInstanceId(handle);
		if (!parsed || parsed.companyId !== tenant.companyId || !can(tenant.role, "read")) return null;
		return jobView(tenant.companyId, parsed.month, await deps.work.records(parsed.month));
	};
	const jobAnswer = (job: JobView): Answer => {
		const page = job.proposalId ? pageFor(job.proposalId) : undefined;
		const { proposalId: _p, ...rest } = job;
		return say(`Close of ${job.month}: ${job.message}${page ? ` The person signs in and decides here: ${page}` : ""}${job.done ? "" : ` Ask again with get_job_status and jobId ${job.jobId}.`}`, { ...rest, ...(page ? { approveAt: page } : {}) });
	};
	const task = (job: JobView) => ({ taskId: job.jobId, status: job.done ? ("completed" as const) : ("working" as const), statusMessage: job.message, createdAt: job.startedAt, lastUpdatedAt: job.updatedAt, ttlMs: null, pollIntervalMs: POLL_MS });

	server.registerTool(
		"start_close",
		{
			title: "Start the month-end close",
			description:
				"Start the month-end close as long work and return at once with a job ID: the worker waits for open days, drafts every statement and asks the owner to approve each one, which can take days. Use it whenever the owner asks to start, run or prepare the close of a month they named, even if nothing is ready yet. Starting it twice finds the first. Follow it with get_job_status. It closes nothing without a person's approval.",
			inputSchema: z.object({ month: Month }),
			annotations: { title: "Start the month-end close", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
		},
		({ month }, ctx) =>
			observe("start_close", async (): Promise<Answer> => {
				if (!can(tenant.role, "start_close")) return refuse("PERMISSION_DENIED", `Your role (${tenant.role}) may not start the close.`);
				if (month > pakistanMonth(deps.now())) return refuse("MONTH_NOT_STARTED", "That month has not started yet.");
				try {
					await deps.work.start(month);
				} catch (error) {
					if (error instanceof WorkerRefusal) return refuse(error.code, error.code === "PAYMENT_NEEDED" ? PAYMENT_NEEDED : "The worker that closes the month is not working for this shop just now. The owner can turn it on in the settings.");
					throw error;
				}
				const job = jobView(tenant.companyId, month, await deps.work.records(month));
				if (!job) return refuse("NOT_AVAILABLE", "The close could not be started just now.");
				// A task handle only for a client that says it understands one, and only once the job can be read back.
				if (clientCan(ctx).tasks && !job.done) return { resultType: "task", ...task(job) } as unknown as Answer;
				return jobAnswer(job);
			}, { month }),
	);

	server.registerTool(
		"get_job_status",
		{
			title: "Check a running job",
			description: "Say where a long job started here stands, by its job ID (from start_close): what it waits for, or how it ended. Use it when the owner asks how the close is going.",
			inputSchema: z.object({ jobId: z.string().min(1).max(100) }),
			annotations: { title: "Check a running job", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
		},
		({ jobId }) =>
			observe("get_job_status", async () => {
				const job = await jobOf(jobId);
				return job ? jobAnswer(job) : refuse("NOT_FOUND", "There is no such job.");
			}),
	);

	server.server.registerCapabilities({ extensions: { [TASKS_EXTENSION]: {}, [EVENTS_EXTENSION]: {} } });
	const TaskParams = z.looseObject({ taskId: z.string().min(1).max(100) });
	const known = async (taskId: string) => {
		const job = await jobOf(taskId);
		if (!job) throw new ProtocolError(ProtocolErrorCode.InvalidParams, "Unknown task");
		return job;
	};
	server.server.setRequestHandler("tasks/get", { params: TaskParams }, async ({ taskId }) => {
		const job = await known(taskId);
		return { ...task(job), ...(job.done ? { result: { ...jobAnswer(job), ...(job.succeeded ? {} : { isError: true }) } } : {}) };
	});
	// Nothing is ever outstanding on a task (approvals are taken on the page), so updates are acknowledged and ignored.
	server.server.setRequestHandler("tasks/update", { params: TaskParams }, async ({ taskId }) => (await known(taskId), {}));
	// Cancelling is a request, not an order (the spec): the close is paused only by the founder's stop switch, and ends only by itself.
	server.server.setRequestHandler("tasks/cancel", { params: TaskParams }, async ({ taskId }) => (await known(taskId), {}));

	const eventInput = { type: "object", properties: {}, additionalProperties: false };
	server.server.setRequestHandler("events/list", { params: z.looseObject({}) }, async () => ({
		events: Object.entries(EVENT_TYPES).map(([name, description]) => ({
			name,
			description,
			delivery: ["poll"],
			inputSchema: eventInput,
			payloadSchema: { type: "object", properties: { month: { type: "string" }, waitingFor: { type: "string", enum: ["days", "statements", "close"] } }, required: ["month", "waitingFor"] },
		})),
	}));
	server.server.setRequestHandler(
		"events/poll",
		{ params: z.looseObject({ name: z.string(), cursor: z.string().regex(/^\d{1,15}$/).nullish(), maxEvents: z.number().int().min(1).max(100).optional(), maxAgeMs: z.number().int().positive().optional() }) },
		async ({ name, cursor, maxEvents = 50, maxAgeMs }) => {
			if (!isEventName(name)) throw new ProtocolError(ProtocolErrorCode.InvalidParams, "No such event");
			// Checked on every poll: the person's current company and role, not those at subscribe time.
			if (!can(tenant.role, "read")) throw new ProtocolError(ProtocolErrorCode.InvalidRequest, "Not allowed");
			if (cursor === null || cursor === undefined) return { events: [], cursor: String(await deps.work.feed.latest(tenant.companyId)), truncated: false, hasMore: false, nextPollMs: POLL_MS };
			const found = await deps.work.feed.read(tenant.companyId, name, Number(cursor), maxEvents + 1);
			const batch = found.slice(0, maxEvents);
			const fresh = maxAgeMs ? batch.filter((e) => e.at >= deps.now() - maxAgeMs) : batch;
			return {
				events: fresh.map((e) => ({ eventId: e.eventId, name: e.name, timestamp: new Date(e.at).toISOString(), data: e.data })),
				cursor: String(batch.at(-1)?.seq ?? cursor),
				truncated: fresh.length < batch.length,
				hasMore: found.length > maxEvents,
				nextPollMs: POLL_MS,
			};
		},
	);

	server.registerTool(
		"close_month",
		{
			title: "Close the month",
			description:
				"Close a month whose days are all resolved and whose statements are all approved. It can't be undone, so the signed-in person is sent to a page to confirm first; you can't confirm for them. Use it only when the owner says the days and statements are done and asks to finish. To start a close, or for a month that still needs statements or approvals, use start_close. If the owner didn't say which month, ask; never take today's month.",
			inputSchema: z.object({ month: Month }),
			annotations: { title: "Close the month", readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
		},
		({ month }, ctx) =>
			observe("close_month", async () => {
				if (!can(tenant.role, "start_close")) return refuse("PERMISSION_DENIED", `Your role (${tenant.role}) may not use close_month.`);

				// A second round. The SDK has already checked the seal: this person, this company, not expired.
				// The app's "accepted" is not evidence of anything: what the person decided is read from the books.
				const sealed = ctx.mcpReq.requestState<Sealed>();
				if (sealed) {
					const asked = sealed.tool === "close_month" && sealed.month === month ? await deps.door.viewProposal(agent, sealed.proposalId) : null;
					if (!asked || asked.payloadHash !== sealed.payloadHash) return refuse("CONFIRMATION_MISMATCH", "This confirmation was for something else. Nothing was closed; ask again.");
					if (asked.status === "executed") return say(`${month} is closed.`, { month, monthStatus: "closed", confirmed: true });
					if (asked.status === "approved" || asked.status === "executing") return say(`Approved. ${month} is being closed.`, { month, monthStatus: "closing", confirmed: true });
					return say(`Not confirmed (${asked.status}). ${month} stays open; nothing changed.`, { month, monthStatus: "open", confirmed: false });
				}

				// What would be closed now: the proposal already open (a running close's), or a new one.
				let open = await deps.door.pendingFor(agent, "approve_close", `close:${month}`);
				if (!open) {
					const ready = await checkCloseReady(toolContext(), month);
					if (!ready.ok) return refuse(ready.code, "The month can't be closed yet. Nothing was closed. If the owner wants the close started, start_close does that: it waits for the open days, drafts the statements and asks for each approval.", ready.detail ?? {});
					// The door replays its first answer for the same request, so a proposal already decided can come
					// back. A closed month is reported; one rejected or expired is asked again, under a new key.
					let idempotencyKey: string | undefined;
					for (let tries = 0; tries < 20 && open?.status !== "pending"; tries++) {
						const proposed = await deps.door.run(agent, "approve_close", { month, totals: ready.totals }, idempotencyKey ? { idempotencyKey } : {});
						if ("code" in proposed && proposed.code === "MONTH_CLOSED") return say(`${month} is closed.`, { month, monthStatus: "closed", confirmed: true });
						if (proposed.status !== "REQUIRE_APPROVAL") return refuse(("code" in proposed && proposed.code) || proposed.status, "The month can't be closed.");
						open = await deps.door.viewProposal(agent, proposed.proposalId);
						if (open?.status === "executed") return say(`${month} is closed.`, { month, monthStatus: "closed", confirmed: true });
						if (open?.status === "approved" || open?.status === "executing") return say(`Approved. ${month} is being closed.`, { month, monthStatus: "closing", confirmed: true });
						idempotencyKey = `approve-close:${month}:after:${proposed.proposalId}`;
					}
					if (open?.status !== "pending") return refuse("NOT_AVAILABLE", "This could not be done just now.");
				}
				const page = open && pageFor(open.proposalId);
				if (!open || !page) return refuse("NOT_AVAILABLE", "There is no page to confirm on here.");

				const totals = Object.values((open.payload as { totals: Record<string, string> }).totals);
				const facts = `${totals.length} customer${totals.length === 1 ? "" : "s"}, Rs ${formatPkr(sumRupees(totals))} outstanding in all`;
				if (clientCan(ctx).openPage) {
					return inputRequired({
						inputRequests: { confirm: inputRequired.elicitUrl({ message: `Close ${month}? ${facts}. After this the month can't be changed.`, url: page }) },
						requestState: await codec.mint({ tool: "close_month", month, proposalId: open.proposalId, payloadHash: open.payloadHash }, ctx),
					}) as unknown as Answer;
				}
				// Two calls for an app that can't open the page itself: the person goes there, then the tool is called again.
				return say(`Not closed yet: ${facts}. The person signs in and decides here: ${page} Then call close_month again to see the result.`, { month, monthStatus: "waiting_for_confirmation", confirmed: false, approveAt: page });
			}, { month }),
	);
}
