// The month-end close as a business process (book lessons 34.4 to 34.6). The worker decides; this
// executes fixed steps that run the same way every time, each result saved by the Workflow so a
// restart repeats nothing:
//   open the matter -> take the company-period lock -> wait until every day is resolved ->
//   draft every statement -> for each: ask the owner, wait, act on the decision the BOOKS record ->
//   ask the owner to approve the close itself (process level) -> close -> record and release.
// Every write goes through the door (DSoR). Every decision is recorded in the case file (SSoR)
// before its action, with the KSoR versions it relied on. An event never approves anything: after
// each wait the process re-reads the proposal in the books. A review that never comes, a stop, a
// missing budget or a lock held elsewhere ends the process with a clear state in the case file.
// The Workflow class (src/workflows/monthly-close.ts) only adapts Cloudflare's `step` to this.
import type { Crew } from "../platform/workers.ts";
import { closeJob, correlationId, type UsageLog } from "../platform/usage.ts";
import { signApprovalLink } from "../approvals.ts";
import type { Door } from "../dsor/door.ts";
import type { Statement } from "../dsor/port.ts";
import { scriptedExtractor } from "../extraction.ts";
import { cite } from "../ksor/rules.ts";
import type { CaseFile, OutboxEvent, Source } from "../ssor/case-file.ts";
import type { TenantContext } from "../tenant.ts";
import { checkCloseReady, unresolvedDaysOf } from "../tools/months.ts";
import { getTool } from "../tools/registry.ts";
import { runTool, type Memo, type ToolCallContext } from "../tools/runner.ts";
import type { CoordinatorClient, Grant } from "./coordinator.ts";

/** The stable process ID: a second start for the same shop and month finds the first. */
export const closeId = (companyId: string, month: string): string => `company:${companyId}:close:${month}`;

/**
 * The Workflow instance ID for a close. Cloudflare allows only [a-zA-Z0-9_-] (max 100) in instance
 * IDs, so the process ID's colons become underscores. The prefix and the fixed-length month suffix
 * make this one-to-one: one shop's month has exactly one instance ID, and it parses back.
 */
export function workflowInstanceId(companyId: string, month: string): string {
	if (!/^[A-Za-z0-9_-]{1,64}$/.test(companyId) || !/^\d{4}-\d{2}$/.test(month)) throw new Error("invalid company or month");
	return `company_${companyId}_close_${month}`;
}

export function parseWorkflowInstanceId(id: string): { companyId: string; month: string } | null {
	const m = /^company_([A-Za-z0-9_-]{1,64})_close_(\d{4}-\d{2})$/.exec(id);
	return m ? { companyId: m[1]!, month: m[2]! } : null;
}

/** The approval link's "conversation" for a close: the /approvals route sends the event to the Workflow. */
export const closeConversation = (month: string): string => `close-${month}`;

export class EventTimeout extends Error {
	constructor(readonly type: string) {
		super(`no ${type} event before the timeout`);
		this.name = "EventTimeout";
	}
}

/** The parts of a Workflow's `step` the close uses. */
export interface StepApi {
	do<T>(name: string, fn: () => Promise<T>): Promise<T>;
	/** Resolves with the event, or throws EventTimeout when the timeout passes first. */
	waitForEvent<T>(name: string, options: { type: string; timeout: string }): Promise<{ payload: T }>;
}

export interface CloseDeps {
	readonly door: Door;
	readonly caseFile: CaseFile;
	readonly coordinator: CoordinatorClient;
	/** How each close ended (step 25). */
	readonly usage?: UsageLog;
	/** The worker acting for the shop's owner: an agent principal, never able to approve. */
	agent(companyId: string): TenantContext;
	/** The shop owner's user ID (the one person who approves). */
	owner(companyId: string): Promise<string>;
	readonly linkSecret: string;
	/** Whether the person this close acts for may still run it: their CURRENT membership and role, read again before each step. */
	mayContinue?(companyId: string): Promise<boolean>;
	now(): number;
	readonly reviewTimeout: string;
	readonly daysTimeout: string;
}

export type CloseOutcome =
	| { state: "closed"; totals: Record<string, string> }
	| { state: "stopped" | "budget_exhausted" | "locked" | "wrong_company" | "not_authorized" }
	| { state: "days_unresolved"; days: string[] }
	| { state: "review_timed_out"; subject: string }
	| { state: "statement_rejected"; statementId: string; reason: string }
	| { state: "not_approved_in_books"; subject: string; code: string }
	| { state: "not_ready"; code: string; detail?: Record<string, unknown> };

export type DecisionEvent = { decision: "approve" | "reject"; decisionId?: string };

const WORKFLOW: Source = { kind: "system", system: "monthly-close-workflow" };
const DSOR: Source = { kind: "system", system: "dsor" };

/** Keys made from the process ID and a name, so a retried step reuses the same key (no second draft or proposal). */
function stableMemo(prefix: string): Memo {
	const values = new Map<string, unknown>();
	return {
		get: async <T>(name: string) => values.get(name) as T | undefined,
		set: async <T>(name: string, candidate: T) => {
			if (!values.has(name)) values.set(name, typeof candidate === "string" ? `${prefix}:${name}` : candidate);
			return values.get(name) as T;
		},
	};
}

export async function runMonthlyClose(step: StepApi, params: { companyId: string; month: string; instanceId: string }, deps: CloseDeps): Promise<CloseOutcome> {
	const { companyId, month, instanceId } = params;
	// Tenant check on the process ID: it must be this shop's close for this month.
	if (instanceId !== closeId(companyId, month)) return { state: "wrong_company" };
	const matterId = instanceId;
	const agent = deps.agent(companyId);
	const ctx: ToolCallContext = {
		tenant: agent,
		door: deps.door,
		now: () => deps.now(),
		memo: stableMemo(instanceId),
		extractor: scriptedExtractor({ lines: [] }),
		approvals: { send: async () => undefined },
	};
	const lock = { companyId, period: month, holder: instanceId };
	const job = closeJob(month);
	const correlation = await correlationId(companyId, job);

	const record = (kind: "episode" | "claim" | "decision", summary: string, extra: { key: string; source?: Source; data?: Record<string, unknown>; evidence?: string[]; ksor?: string[]; outbox?: OutboxEvent[] }) =>
		deps.caseFile.append(
			companyId,
			matterId,
			{
				kind,
				summary,
				validAt: deps.now(),
				source: extra.source ?? WORKFLOW,
				...(extra.data ? { data: extra.data } : {}),
				...(extra.evidence ? { evidence: extra.evidence } : {}),
				...(extra.ksor ? { ksor: extra.ksor } : {}),
				idempotencyKey: extra.key,
			},
			extra.outbox ?? [],
		);

	/** A notice for the company's MCP event feed (step 23): that something waits, never what a record holds. */
	const notice = (type: "close.waiting_for_you" | "close.ready_to_approve", waitingFor: "days" | "statements" | "close"): OutboxEvent => ({ eventId: `close-${month}-${waitingFor}`, type, payload: { month, waitingFor } });

	/** Ends the process: one claim with the final state, then the lock is released. */
	const end = async <O extends CloseOutcome>(outcome: O, summary: string): Promise<O> => {
		await step.do(`end: ${outcome.state}`, async () => {
			await record("claim", summary, { key: `end:${outcome.state}`, data: { state: outcome.state, outcome } });
			await deps.coordinator.release(lock);
			// A closed month was counted when the door carried it out; a run that ends otherwise is counted here.
			if (outcome.state !== "closed") await deps.usage?.record(companyId, { job, kind: "close_ended", key: `close-ended:${instanceId}:${outcome.state}`, at: deps.now(), outcome: outcome.state === "statement_rejected" ? "rejected" : "failed" });
			console.log(JSON.stringify({ event: "close_ended", companyId, correlationId: correlation, state: outcome.state }));
			return true;
		});
		return outcome;
	};
	/** Before each new step: the stop switch and the budget. A step already running is never cut off. */
	const allowed = async () => !deps.mayContinue || (await deps.mayContinue(companyId));
	type Gate = Grant | { ok: false; reason: "not_authorized" };
	const gate = (name: string): Promise<Gate> => step.do<Gate>(`gate: ${name}`, async () => ((await allowed()) ? deps.coordinator.charge({ units: 1 }) : { ok: false, reason: "not_authorized" }));
	const notAuthorized = () => end({ state: "not_authorized" }, "Stopped: the person this close was started for was removed or no longer has the role. Nothing new was started.");
	const refused = (g: Gate) => {
		if (!g.ok && g.reason === "not_authorized") return notAuthorized();
		const reason = g.ok ? "stopped" : g.reason === "budget_exhausted" ? "budget_exhausted" : "stopped";
		return end({ state: reason }, reason === "stopped" ? "Stopped by the worker's stop switch before the next step; nothing new was started." : "The worker's budget for today ran out; nothing new was started.");
	};

	// 1. The matter, and the company-period lock.
	await step.do("open the matter", async () => {
		await deps.caseFile.open(companyId, matterId, "monthly_close", month);
		await record("episode", "The MonthlyClose Workflow is running.", { key: "running", data: { event: "process_running", correlationId: correlation } });
		return true;
	});
	const locked = await step.do("take the lock", () => deps.coordinator.acquire(lock));
	if (!locked.ok) {
		if (locked.reason === "locked") {
			await step.do("claim: locked", () => record("claim", `Another process holds this month's lock (${locked.heldBy ?? "unknown"}).`, { key: "locked", data: { state: "locked" } }).then(() => true));
			return { state: "locked" };
		}
		return refused(locked);
	}

	// 2. Every day resolved (confirmed or no udhaar): an unresolved day is never assumed empty.
	let g = await gate("check days");
	if (!g.ok) return refused(g);
	let unresolved = await step.do("check days", async () => (await unresolvedDaysOf(ctx, month)) ?? []);
	if (unresolved.length > 0) {
		await step.do("claim: waiting for days", () =>
			record("claim", `Waiting for the owner to resolve ${unresolved.length} day(s).`, { key: "waiting-days", data: { state: "waiting_for_days", waitingOn: { kind: "days", days: unresolved } }, outbox: [notice("close.waiting_for_you", "days")] }).then(() => true),
		);
		try {
			await step.waitForEvent("days resolved", { type: "days-resolved", timeout: deps.daysTimeout });
		} catch (error) {
			if (!(error instanceof EventTimeout)) throw error;
			return end({ state: "days_unresolved", days: unresolved }, `The days were not resolved in time: ${unresolved.join(", ")}.`);
		}
		unresolved = await step.do("check days again", async () => (await unresolvedDaysOf(ctx, month)) ?? []);
		if (unresolved.length > 0) return end({ state: "days_unresolved", days: unresolved }, `Still unresolved: ${unresolved.join(", ")}.`);
	}

	// 3. Draft every customer's statement (totals in code, rule 11).
	g = await gate("draft statements");
	if (!g.ok) return refused(g);
	const drafts = await step.do("draft statements", async () => {
		const run = await runTool(getTool("draft_statements"), { month }, ctx);
		if (run.kind !== "result" || run.isError) return { ok: false as const, code: String(run.kind === "result" ? run.output.code : "PARKED") };
		return { ok: true as const, statements: (run.output.statements as { statementId: string; version: number }[]).map((s) => ({ statementId: s.statementId, version: s.version })) };
	});
	if (!drafts.ok) return end({ state: "not_ready", code: drafts.code }, `The statements could not be drafted (${drafts.code}).`);

	/** Asks the owner (a proposal, a signed link sent through the outbox), then waits and acts on what the books record. */
	const askAndWait = async (first: boolean, subject: string, operation: "approve_statement" | "approve_close", input: Record<string, unknown>, ksor: string[]) => {
		const asked = await step.do(`ask owner: ${subject}`, async () => {
			await record("decision", `Ask the owner to approve ${subject}.`, { key: `decide-ask:${subject}`, ksor, data: { action: operation, subject } });
			const proposed = await deps.door.run(agent, operation, input, { idempotencyKey: `${instanceId}:${operation}:${subject}` });
			if (proposed.status !== "REQUIRE_APPROVAL") return { ok: false as const, code: ("code" in proposed ? proposed.code : undefined) ?? proposed.status };
			const link = await deps.door.issueLink(agent, proposed.proposalId, closeConversation(month));
			if (!link) return { ok: false as const, code: "NO_LINK" };
			const to = await deps.owner(companyId);
			await record("claim", `Waiting for the owner to approve ${subject}.`, {
				key: `waiting:${subject}`,
				evidence: [proposed.proposalId],
				data: { state: "waiting_for_owner", waitingOn: { kind: operation === "approve_close" ? "close_approval" : "statement_approval", proposalId: proposed.proposalId, subject } },
				// The link goes to the owner only (rule 6), sent by the outbox consumer, once.
				outbox: [
					{ eventId: `approval-link:${proposed.proposalId}`, type: "approval_link", payload: { proposalId: proposed.proposalId, to, link } },
					// One notice for all the statements, not one each: thirty notices would be noise.
					...(first ? [operation === "approve_close" ? notice("close.ready_to_approve", "close") : notice("close.waiting_for_you", "statements")] : []),
				],
			});
			return { ok: true as const, proposalId: proposed.proposalId };
		});
		if (!asked.ok) return { kind: "refused" as const, code: asked.code };
		try {
			await step.waitForEvent<DecisionEvent>(`decision: ${subject}`, { type: `decision-${asked.proposalId}`, timeout: deps.reviewTimeout });
		} catch (error) {
			if (!(error instanceof EventTimeout)) throw error;
			await step.do(`expire: ${subject}`, async () => (await deps.door.expire(agent, asked.proposalId)).status);
			return { kind: "timed_out" as const };
		}
		// The event only wakes the process. What the owner decided is read from the books, through the door.
		const acted = await step.do(`act on decision: ${subject}`, async () => {
			// Hours may have passed: the person's rights are checked again now, not when the work started.
			if (!(await allowed())) return { state: "not_authorized" as const };
			await record("decision", `Carry out what the books record for ${subject}.`, { key: `decide-act:${subject}`, ksor, data: { action: operation === "approve_close" ? "close_month" : operation, subject } });
			const done = await deps.door.execute(agent, asked.proposalId);
			if (done.status === "COMMITTED") {
				await record("episode", operation === "approve_close" ? "The month is closed." : `The owner approved ${subject}.`, {
					key: `done:${subject}`,
					source: DSOR,
					evidence: [done.decisionId, asked.proposalId],
					data: { event: operation === "approve_close" ? "month_closed" : "statement_approved", subject },
					...(operation === "approve_close" ? { outbox: [{ eventId: `month-closed:${instanceId}`, type: "month_closed", payload: { matterId } }] } : {}),
				});
				return { state: "approved" as const };
			}
			if ("code" in done && done.code === "PROPOSAL_REJECTED") {
				const reason = operation === "approve_statement" ? await rejectionReason(deps.door, agent, month, String(input.statementId)) : "rejected by the owner";
				await deps.door.run(agent, "record_hold", { kind: "statement_rejected", subject, reason, detail: null }, { idempotencyKey: `${instanceId}:hold:${subject}` });
				const owner = await deps.owner(companyId);
				await record("episode", `The owner rejected ${subject}: ${reason}`, {
					key: `rejected:${subject}`,
					source: { kind: "person", userId: owner, role: "shop_owner" },
					evidence: [asked.proposalId],
					data: { event: "statement_rejected", subject, reason },
				});
				return { state: "rejected" as const, reason };
			}
			return { state: "not_approved" as const, code: ("code" in done ? done.code : undefined) ?? done.status };
		});
		return { kind: "acted" as const, ...acted };
	};

	// 4. Worker level: each statement, approved by the owner (rule 6).
	for (const [i, s] of drafts.statements.entries()) {
		const subject = `statement ${s.statementId}@${s.version}`;
		g = await gate(`ask owner: ${subject}`);
		if (!g.ok) return refused(g);
		const r = await askAndWait(i === 0, subject, "approve_statement", { statementId: s.statementId, version: s.version }, [cite(6), cite(11), cite(19)]);
		if (r.kind === "refused") return end({ state: "not_ready", code: r.code }, `Could not ask the owner about ${subject} (${r.code}).`);
		if (r.kind === "timed_out") return end({ state: "review_timed_out", subject }, `Nobody approved ${subject} in time; the request expired and nothing changed.`);
		if (r.state === "not_authorized") return notAuthorized();
		if (r.state === "rejected") return end({ state: "statement_rejected", statementId: s.statementId, reason: r.reason }, `The owner rejected ${subject}; it is held for a person.`);
		if (r.state === "not_approved") return end({ state: "not_approved_in_books", subject, code: r.code }, `The books do not record an approval of ${subject} (${r.code}); nothing changed.`);
	}

	// 5. Process level: the owner approves the close itself, then it happens.
	g = await gate("check the close");
	if (!g.ok) return refused(g);
	const ready = await step.do("check the close", () => checkCloseReady(ctx, month));
	if (!ready.ok) return end({ state: "not_ready", code: ready.code, ...(ready.detail ? { detail: ready.detail } : {}) }, `The month is not ready to close (${ready.code}).`);
	g = await gate("ask owner: the close");
	if (!g.ok) return refused(g);
	const closed = await askAndWait(true, `the close of ${month}`, "approve_close", { month, totals: ready.totals }, [cite(6), cite(11), cite(17)]);
	if (closed.kind === "refused") return end({ state: "not_ready", code: closed.code }, `Could not ask the owner to approve the close (${closed.code}).`);
	if (closed.kind === "timed_out") return end({ state: "review_timed_out", subject: `the close of ${month}` }, "Nobody approved the close in time; nothing changed.");
	if (closed.state === "not_authorized") return notAuthorized();
	if (closed.state !== "approved") return end({ state: "not_approved_in_books", subject: `the close of ${month}`, code: closed.state === "rejected" ? "PROPOSAL_REJECTED" : closed.code }, "The books do not record an approval of the close.");
	return end({ state: "closed", totals: ready.totals }, `Closed ${month}: every statement and the close approved by the owner.`);
}

async function rejectionReason(door: Door, agent: TenantContext, month: string, statementId: string): Promise<string> {
	const listed = await door.run(agent, "list_statements", { month });
	if (listed.status !== "COMMITTED") return "rejected by the owner";
	const s = (listed.result.statements as Statement[]).filter((x) => x.statementId === statementId && x.status === "rejected").at(-1);
	return s?.reason ?? "rejected by the owner";
}

/** A signed approval link that routes to this shop's close, for the owner. */
export function approvalLinkFor(secret: string, input: { companyId: string; proposalId: string; reviewer: string; month: string; expiresAt: number }): Promise<string> {
	return signApprovalLink(secret, { companyId: input.companyId, proposalId: input.proposalId, reviewer: input.reviewer, exp: input.expiresAt, conversation: closeConversation(input.month) });
}

/** What a close instance is started with. The owner is the one person who approves (rule 6). */
export interface CloseParams {
	readonly companyId: string;
	readonly month: string;
	readonly ownerUserId: string;
}

/** A Workflow binding as the starter sees it. */
export interface WorkflowLike {
	create(options: { id: string; params: CloseParams }): Promise<unknown>;
	get(id: string): Promise<unknown>;
}

/**
 * Starts a shop's close, from the Cron Trigger or the owner's message. The stable ID makes a second
 * start find the first: if the process died after the Workflow started but before the start was
 * recorded, the retry finds the instance and records the start once.
 */
export async function startClose(
	deps: { workflow: WorkflowLike; caseFile: CaseFile; now: () => number; crew?: Crew },
	input: { companyId: string; month: string; ownerUserId?: string; source: Source },
): Promise<{ id: string; created: boolean }> {
	// A suspended or retired worker starts nothing (step 29).
	await deps.crew?.forProcess(input.companyId, "monthly-close");
	const id = closeId(input.companyId, input.month);
	const instanceId = workflowInstanceId(input.companyId, input.month);
	await deps.caseFile.open(input.companyId, id, "monthly_close", input.month);
	let created = true;
	try {
		await deps.workflow.create({ id: instanceId, params: { companyId: input.companyId, month: input.month, ownerUserId: input.ownerUserId ?? "" } });
	} catch (error) {
		const exists = /exist/i.test(error instanceof Error ? error.message : String(error)) && (await deps.workflow.get(instanceId).then(() => true, () => false));
		if (!exists) throw error;
		created = false;
	}
	const by = input.source.kind === "person" ? "the owner's message" : input.source.kind === "system" ? `the ${input.source.system}` : input.source.kind;
	await deps.caseFile.append(input.companyId, id, {
		kind: "episode",
		summary: `The month-end close was started (${by}).`,
		validAt: deps.now(),
		source: input.source,
		data: { event: "close_started" },
		idempotencyKey: `start:${id}`,
	});
	return { id, created };
}
