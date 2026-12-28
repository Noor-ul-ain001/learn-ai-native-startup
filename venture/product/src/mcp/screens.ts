// The review screen's tools and its ui:// resource (step 22), with the standard MCP Apps API only.
// Every click is a tool call here, for the person the token names: the role is checked against the one
// table, then the door checks again. "app"-only tools are hidden from the model by the host; hidden is
// not protected, so they check exactly the same.
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { decideAndCarryOut, type NotifyClose } from "../approval-decide.ts";
import type { Door } from "../dsor/door.ts";
import type { ConfirmedEntryInput, DayCheck, DayStatus, Entry } from "../dsor/port.ts";
import { pkr } from "../money.ts";
import { pageJob, type UsageLog } from "../platform/usage.ts";
import { can, type Action } from "../roles.ts";
import { draftsName, type OpenDrafts } from "../screens/drafts.ts";
import { REVIEW_HTML } from "../screens/generated/review.ts";
import { fitToBudget, linesOfCheck, linesOfEntries, reviewAsText, type ReviewDraft, type ReviewPayload } from "../screens/review.ts";
import { asAgent } from "../tenant.ts";
import type { ResolvedTenant } from "../tenant-module.ts";
import { confirmDay } from "../tools/days.ts";
import type { LedgerTool, ToolRun } from "../tools/runner.ts";

export const REVIEW_SCREEN_URI = "ui://ledger-desk/review.html";
/** Where the signed pass travels: the result's `_meta`, which reaches the screen but not the model. */
export const PASS_META_KEY = "ledger-desk/pass";

export interface ScreenDeps {
	readonly door: Door;
	readonly now: () => number;
	readonly drafts: OpenDrafts;
	readonly baseUrl?: string;
	readonly notifyClose?: NotifyClose;
	readonly usage?: UsageLog;
}

type Answer = { content: { type: "text"; text: string }[]; structuredContent?: Record<string, unknown>; _meta?: Record<string, unknown>; isError?: boolean };
type Observe = <T extends { isError?: boolean }>(tool: string, run: () => Promise<T>, input?: unknown) => Promise<T>;

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const LineNo = z.number().int().positive();
const Corrections = z
	.array(z.object({ line: LineNo, label: z.string().trim().min(1).max(120), amount: z.string().trim().min(1).max(40), direction: z.enum(["credit", "payment"]) }))
	.max(200);
const Repeats = z.array(z.object({ lines: z.tuple([LineNo, LineNo]), answer: z.enum(["keep_both", "remove_second"]) })).max(100);
const DraftInput = z.object({ day: Day, corrections: Corrections, repeats: Repeats });

const refuse = (code: string, message: string, extra: Record<string, unknown> = {}): Answer => ({ content: [{ type: "text", text: `Refused (${code}). ${message}` }], structuredContent: { code, message, ...extra }, isError: true });

export const approvePage = (baseUrl: string, proposalId: string) => `${baseUrl}/approve?p=${encodeURIComponent(proposalId)}`;

/** Where one day's review stands, for this person. Reads only through the door. */
export async function loadReview(tenant: ResolvedTenant, deps: ScreenDeps, day: string, from = 0): Promise<{ payload: ReviewPayload; pass: string | null } | { refused: string }> {
	const agent = asAgent(tenant);
	const rights = { correct: can(tenant.role, "propose"), approve: can(tenant.role, "approve") };
	const base = { day, repeats: [], lines: [], draft: null, can: rights } as const;
	const recorded = await deps.door.run(agent, "read_day", { day });
	if (recorded.status !== "COMMITTED") return { refused: recorded.code ?? recorded.status };
	const status = recorded.result.status as DayStatus | "missing";
	if (status === "no_udhaar") return { payload: fitToBudget({ ...base, state: "no_udhaar" }), pass: null };
	if (status === "confirmed") return { payload: fitToBudget({ ...base, state: "in_the_books", lines: linesOfEntries(recorded.result.entries as Entry[]) }, from), pass: null };

	const pending = await deps.door.pendingFor(agent, "post_confirmed_day", `day:${day}`);
	if (pending) {
		const lines = linesOfEntries((pending.payload as { entries: ConfirmedEntryInput[] }).entries);
		const approveAt = deps.baseUrl ? { approveAt: approvePage(deps.baseUrl, pending.proposalId) } : {};
		const pass = await deps.door.issuePass(tenant, pending.proposalId);
		return { payload: fitToBudget({ ...base, state: "waiting_for_approval", lines, proposalId: pending.proposalId, ...approveAt }, from), pass };
	}
	const read = await deps.door.run(agent, "read_day_check", { day });
	if (read.status !== "COMMITTED") return { refused: read.code ?? read.status };
	const check = read.result.check as DayCheck | null;
	if (!check) return { payload: fitToBudget({ ...base, state: "no_page" }), pass: null };
	if (check.status === "failed") return { payload: fitToBudget({ ...base, state: "unreadable", ...(check.reason ? { reason: check.reason } : {}) }), pass: null };
	const draft = rights.correct ? await deps.drafts(tenant).get(day) : null;
	const repeats = check.duplicates.map((d) => ({ lines: [d.lines[0], d.lines[1]] as [number, number], question: d.question }));
	return { payload: fitToBudget({ ...base, state: "review", lines: linesOfCheck(check), repeats, draft }, from), pass: null };
}

export function registerReviewScreen(server: McpServer, tenant: ResolvedTenant, deps: ScreenDeps, call: (tool: LedgerTool, input: unknown) => Promise<ToolRun>, observe: Observe): void {
	draftsName(tenant); // refuses an ID that could collide with another person's drafts, before any tool runs
	const allow = (action: Action): Answer | null => (can(tenant.role, action) ? null : refuse("PERMISSION_DENIED", `Your role (${tenant.role}) may not do this.`));

	const show = async (day: string, from = 0): Promise<Answer> => {
		const loaded = await loadReview(tenant, deps, day, from);
		if ("refused" in loaded) return refuse(loaded.refused, "This day can't be shown.");
		return {
			content: [{ type: "text", text: reviewAsText(loaded.payload) }],
			structuredContent: loaded.payload,
			...(loaded.pass ? { _meta: { [PASS_META_KEY]: loaded.pass } } : {}),
		};
	};
	const guarded = (name: string, action: Action, run: () => Promise<Answer>, input?: unknown) =>
		observe(name, async () => {
			const refused = allow(action);
			if (refused) return refused;
			try {
				return await run();
			} catch {
				return refuse("NOT_AVAILABLE", "This could not be done just now. Open the day again before retrying.");
			}
		}, input);

	registerAppResource(server, "Review screen", REVIEW_SCREEN_URI, { description: "Review one day's udhaar page: accept, correct and send for approval.", _meta: { ui: { prefersBorder: true } } }, async () => ({
		contents: [{ uri: REVIEW_SCREEN_URI, mimeType: RESOURCE_MIME_TYPE, text: REVIEW_HTML, _meta: { ui: { prefersBorder: true } } }],
	}));

	registerAppTool(
		server,
		"review_open_questions",
		{
			title: "Review a day's page",
			description:
				"Open one day's udhaar page as an interactive review: the lines the worker could not read for certain, repeated lines, and the clear ones, so the owner can accept or correct them and send the day for approval. Use it when the owner wants to check, fix or finish a day. The answer also holds the whole review as text. For the whole month use get_month_summary.",
			inputSchema: z.object({ day: Day, from: z.number().int().min(0).max(200).optional() }),
			annotations: { title: "Review a day's page", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
			_meta: { ui: { resourceUri: REVIEW_SCREEN_URI, visibility: ["model", "app"] } },
		},
		async ({ day, from }) => guarded("review_open_questions", "read", async () => {
				const shown = await show(day, from);
				// When a review was opened, for the time it took (step 25). Turning a page isn't opening it again.
				if (!shown.isError && !from) await deps.usage?.record(tenant.companyId, { job: pageJob(day), kind: "review_opened", key: `opened:${crypto.randomUUID()}`, at: deps.now() });
				return shown;
			}, { day }),
	);

	registerAppTool(
		server,
		"save_review_draft",
		{
			title: "Keep a half-finished review",
			description: "Used by the review screen to keep this person's answers so far. Nothing is recorded in the books.",
			inputSchema: DraftInput,
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
			_meta: { ui: { resourceUri: REVIEW_SCREEN_URI, visibility: ["app"] } },
		},
		async ({ day, corrections, repeats }) =>
			guarded("save_review_draft", "propose", async () => {
				const loaded = await loadReview(tenant, deps, day);
				if ("refused" in loaded) return refuse(loaded.refused, "This day can't be shown.");
				if (loaded.payload.state !== "review") return refuse("NOT_IN_REVIEW", "This day is no longer being reviewed. Open it again.");
				const draft: ReviewDraft = { corrections, repeats, savedAt: deps.now() };
				await deps.drafts(tenant).put(day, draft);
				return { content: [{ type: "text", text: "Draft kept." }], structuredContent: { saved: true, savedAt: draft.savedAt } };
			}, { day }),
	);

	registerAppTool(
		server,
		"submit_review",
		{
			title: "Send the day for approval",
			description: "Used by the review screen to send the checked day for approval. The books change only after a person approves.",
			inputSchema: DraftInput,
			annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
			_meta: { ui: { resourceUri: REVIEW_SCREEN_URI, visibility: ["app"] } },
		},
		async ({ day, corrections, repeats }) =>
			guarded("submit_review", "propose", async () => {
				for (const c of corrections) {
					try {
						pkr(c.amount);
					} catch {
						return refuse("INVALID_AMOUNT", `Line ${c.line}: write the amount in whole rupees, for example 450.`, { line: c.line });
					}
				}
				// The same tool the worker uses, so the screen can never do more than the conversation can.
				const run = await call(confirmDay as unknown as LedgerTool, { day, corrections, duplicateAnswers: repeats });
				if (run.kind === "result") {
					const code = String(run.output.code ?? "REFUSED");
					const open = [...((run.output.unanswered as number[] | undefined) ?? []), ...((run.output.unansweredDuplicates as number[][] | undefined) ?? []).flat()];
					return refuse(code, code === "NEEDS_ANSWERS" ? `These lines still need an answer: ${open.join(", ")}.` : code === "CONFLICT" ? "This day was already sent for approval." : String(run.output.detail ?? "The day was not sent."), open.length ? { open } : {});
				}
				await deps.drafts(tenant).remove(day);
				return show(day);
			}, { day }),
	);

	registerAppTool(
		server,
		"decide_approval",
		{
			title: "Approve or reject",
			description: "Used by the review screen when the signed-in person presses Approve or Reject. It needs the signed pass that only the screen holds.",
			inputSchema: z.object({ pass: z.string().min(1).max(1024), decision: z.enum(["approve", "reject"]), reason: z.string().trim().max(500).optional() }),
			annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
			_meta: { ui: { resourceUri: REVIEW_SCREEN_URI, visibility: ["app"] } },
		},
		async ({ pass, decision, reason }) =>
			guarded("decide_approval", "approve", async () => {
				const decided = await decideAndCarryOut(deps.door, pass, { decision, ...(reason ? { reason } : {}) }, { session: tenant, ...(deps.notifyClose ? { notifyClose: deps.notifyClose } : {}) });
				if (!decided.ok) return refuse(decided.code ?? "NOT_DECIDED", decided.state === "outcome_unknown" ? "The change may or may not have been made. It is not retried; check the books first." : "This could not be decided. Open the day again.");
				return { content: [{ type: "text", text: decided.state === "rejected" ? "Rejected. Nothing was recorded." : "Approved." }], structuredContent: { decided: decided.state } };
			}),
	);
}

