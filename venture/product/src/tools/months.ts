// The month-end tools (spec.md): see what is unresolved, draft every customer's statement from
// confirmed entries (totals in code, rule 11), ask the owner to approve each one, close the month,
// and answer typed questions from the books. Every read and write goes through the door.
import { z } from "zod";
import { cite } from "../ksor/rules.ts";
import { formatPkr, rupees, sumRupees } from "../money.ts";
import type { DayStatus, Entry, Statement } from "../dsor/port.ts";
import { proposeAndWait } from "./approval-wait.ts";
import { refusal, result, type LedgerTool, type ToolCallContext } from "./runner.ts";

const Month = z.string().regex(/^\d{4}-\d{2}$/);
const MonthInput = z.object({ month: Month });

function daysOf(month: string): string[] {
	const [y, m] = month.split("-").map(Number) as [number, number];
	const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
	return Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

async function readMonth(ctx: ToolCallContext, month: string) {
	const read = await ctx.door.run(ctx.tenant, "read_month", { month });
	if (read.status !== "COMMITTED") return null;
	return read.result as { days: Record<string, DayStatus>; entries: Entry[] };
}

/** The latest version of each statement. */
function latest(statements: Statement[]): Statement[] {
	const byId = new Map<string, Statement>();
	for (const s of statements) if ((byId.get(s.statementId)?.version ?? 0) < s.version) byId.set(s.statementId, s);
	return [...byId.values()].sort((a, b) => a.account.localeCompare(b.account));
}

function totalsByAccount(entries: Entry[]) {
	const accounts = new Map<string, { label: string; credits: string[]; payments: string[]; entryIds: string[] }>();
	for (const e of entries) {
		const a = accounts.get(e.account) ?? { label: e.label, credits: [], payments: [], entryIds: [] };
		(e.direction === "credit" ? a.credits : a.payments).push(e.amount.amount);
		a.entryIds.push(e.entryId);
		accounts.set(e.account, a);
	}
	return [...accounts.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([account, a]) => {
			const credits = sumRupees(a.credits);
			const payments = sumRupees(a.payments);
			return { account, label: a.label, credits, payments, closing: credits - payments, entryIds: a.entryIds };
		});
}

export const getMonthSummary: LedgerTool<z.infer<typeof MonthInput>> = {
	name: "get_month_summary",
	title: "Month summary",
	description: "Show the month so far: which days are confirmed, reported as no udhaar, or still unresolved, and how many entries are recorded. An unresolved day is never assumed to be empty.",
	input: MonthInput,
	annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	role: "shop_owner",
	async execute({ month }, ctx) {
		const books = await readMonth(ctx, month);
		if (!books) return refusal("NOT_AVAILABLE");
		const unresolvedDays = daysOf(month).filter((d) => !books.days[d]);
		const confirmedDays = Object.keys(books.days).filter((d) => books.days[d] === "confirmed");
		const noUdhaarDays = Object.keys(books.days).filter((d) => books.days[d] === "no_udhaar");
		return result({ month, confirmedDays, noUdhaarDays, unresolvedDays, entries: books.entries.length });
	},
};

export const draftStatements: LedgerTool<z.infer<typeof MonthInput>> = {
	name: "draft_statements",
	title: "Draft the month's statements",
	description: "Once every day of the month is confirmed or reported as no udhaar, draft one statement per customer account from the confirmed entries. Totals are computed in code. Nothing is sent to anyone.",
	input: MonthInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
	role: "shop_owner",
	async execute({ month }, ctx) {
		const books = await readMonth(ctx, month);
		if (!books) return refusal("NOT_AVAILABLE");
		const unresolvedDays = daysOf(month).filter((d) => !books.days[d]);
		if (unresolvedDays.length > 0) return refusal("DAYS_UNRESOLVED", { unresolvedDays });
		const statements: Record<string, unknown>[] = [];
		for (const t of totalsByAccount(books.entries)) {
			// The opening balance is 0 in the slice's first month: there is no earlier closed period yet.
			const draft = {
				month,
				account: t.account,
				label: t.label,
				opening: "0",
				credits: formatPkr(t.credits),
				payments: formatPkr(t.payments),
				closing: formatPkr(t.closing),
				entryIds: t.entryIds,
			};
			const key = await ctx.memo.set(`draft.${month}.${t.account}`, crypto.randomUUID());
			const saved = await ctx.door.run(ctx.tenant, "save_statement_draft", draft, { idempotencyKey: key });
			if (saved.status !== "COMMITTED") return refusal(saved.code ?? saved.status, { account: t.account });
			const s = saved.result as Statement;
			statements.push({ statementId: s.statementId, version: s.version, account: s.account, label: s.label, opening: s.opening, credits: s.credits, payments: s.payments, closing: s.closing });
		}
		return result({ month, statements, rules: [cite(11), cite(12)] });
	},
};

const StatementInput = z.object({ statementId: z.string().min(1).max(80), version: z.number().int().positive() });

export const requestApproval: LedgerTool<z.infer<typeof StatementInput>> = {
	name: "request_approval",
	title: "Ask the owner to approve a statement",
	description: "Check a drafted statement's totals again and send the owner a signed link to approve or reject it, then wait. Only the owner decides; a rejected statement is kept with its reason and nothing is changed.",
	input: StatementInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	role: "shop_owner",
	execute: (input, ctx) =>
		proposeAndWait(ctx, "approve_statement", input, {
			approved: async () => result({ statementId: input.statementId, version: input.version, statementStatus: "approved" }),
			rejected: async (signal) => {
				// Spec F6: the version stays rejected with its reason (the door recorded it); the case is held for a person.
				const hold = await ctx.door.run(
					ctx.tenant,
					"record_hold",
					{ kind: "statement_rejected", subject: `${input.statementId}@${input.version}`, reason: signal.reason ?? "rejected by the owner", detail: null },
					{ idempotencyKey: `hold:${signal.decisionId}` },
				);
				return result({ statementId: input.statementId, version: input.version, statementStatus: "rejected", reason: signal.reason ?? null, held: hold.status === "COMMITTED" });
			},
			expired: async () => result({ statementId: input.statementId, version: input.version, statementStatus: "pending", expired: true, note: "Nobody answered in time; nothing changed." }),
		}),
};

/**
 * Whether a month can close: every day resolved, every account's latest statement approved and
 * still equal to the entries (rule 11). Shared by the close tool and the MonthlyClose Workflow.
 */
export async function checkCloseReady(
	ctx: ToolCallContext,
	month: string,
): Promise<{ ok: true; totals: Record<string, string>; statementIds: string[] } | { ok: false; code: string; detail?: Record<string, unknown> }> {
	const books = await readMonth(ctx, month);
	if (!books) return { ok: false, code: "NOT_AVAILABLE" };
	const unresolvedDays = daysOf(month).filter((d) => !books.days[d]);
	if (unresolvedDays.length > 0) return { ok: false, code: "DAYS_UNRESOLVED", detail: { unresolvedDays } };
	const listed = await ctx.door.run(ctx.tenant, "list_statements", { month });
	if (listed.status !== "COMMITTED") return { ok: false, code: listed.code ?? listed.status };
	const current = latest(listed.result.statements as Statement[]);
	const accounts = totalsByAccount(books.entries);
	const notApproved = accounts.filter((a) => current.find((s) => s.account === a.account)?.status !== "approved").map((a) => a.account);
	if (notApproved.length > 0) return { ok: false, code: "STATEMENTS_NOT_APPROVED", detail: { accounts: notApproved } };
	for (const a of accounts) {
		const s = current.find((x) => x.account === a.account)!;
		if (rupees(s.closing) !== a.closing) return { ok: false, code: "TOTAL_CHECK_FAILED", detail: { account: a.account, detail: "the approved statement no longer matches the entries" } };
	}
	return { ok: true, totals: Object.fromEntries(accounts.map((a) => [a.account, formatPkr(a.closing)])), statementIds: current.map((s) => `${s.statementId}@${s.version}`) };
}

/** The month's unresolved days, for the Workflow's wait. */
export async function unresolvedDaysOf(ctx: ToolCallContext, month: string): Promise<string[] | null> {
	const books = await readMonth(ctx, month);
	return books ? daysOf(month).filter((d) => !books.days[d]) : null;
}

export const closeMonth: LedgerTool<z.infer<typeof MonthInput>> = {
	name: "close_month",
	title: "Close the month",
	description: "Close the month once every day is resolved and every customer's latest statement is approved by the owner. Closing twice changes nothing.",
	input: MonthInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	role: "shop_owner",
	async execute({ month }, ctx) {
		const ready = await checkCloseReady(ctx, month);
		if (!ready.ok) return refusal(ready.code, ready.detail);
		const totals = ready.totals;
		// One key per month: a second close replays the first answer instead of closing again.
		const closed = await ctx.door.run(ctx.tenant, "close_month", { month, totals }, { idempotencyKey: `close:${month}` });
		if (closed.status !== "COMMITTED") return refusal(closed.code ?? closed.status, { detail: closed.detail });
		return result({ month, monthStatus: "closed", totals, replayed: closed.replayed ?? false });
	},
};

const Query = z.discriminatedUnion("kind", [
	z.object({ kind: z.literal("customer_balance"), account: z.string().min(1).max(40) }),
	z.object({ kind: z.literal("month_totals") }),
	z.object({ kind: z.literal("unresolved_days") }),
]);
const AskInput = z.object({ month: Month, query: Query });

export const askBooks: LedgerTool<z.infer<typeof AskInput>> = {
	name: "ask_books",
	title: "Ask the books",
	description:
		"Answer one typed question about the month from the confirmed entries: a customer's balance, the month's totals, or the unresolved days. Computed in code, with the entries it used and an as-of time. Not for any other question.",
	input: AskInput,
	annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	role: "shop_owner",
	async execute({ month, query }, ctx) {
		const books = await readMonth(ctx, month);
		if (!books) return refusal("NOT_AVAILABLE");
		const asOf = new Date(ctx.now()).toISOString();
		const rules = [cite(11), cite(12)];
		const unresolvedDays = daysOf(month).filter((d) => !books.days[d]);
		if (query.kind === "unresolved_days") return result({ month, unresolvedDays, asOf, citations: [], rules });
		if (query.kind === "month_totals") {
			const credits = sumRupees(books.entries.filter((e) => e.direction === "credit").map((e) => e.amount.amount));
			const payments = sumRupees(books.entries.filter((e) => e.direction === "payment").map((e) => e.amount.amount));
			return result({
				month,
				credits: { amount: formatPkr(credits), currency: "PKR" },
				payments: { amount: formatPkr(payments), currency: "PKR" },
				outstanding: { amount: formatPkr(credits - payments), currency: "PKR" },
				asOf,
				complete: unresolvedDays.length === 0,
				citations: books.entries.map((e) => e.entryId),
				rules,
			});
		}
		const own = books.entries.filter((e) => e.account === query.account);
		const t = totalsByAccount(own)[0];
		return result({
			month,
			account: query.account,
			balance: { amount: formatPkr(t?.closing ?? 0n), currency: "PKR" },
			asOf,
			complete: unresolvedDays.length === 0,
			citations: own.map((e) => e.entryId),
			rules,
		});
	},
};
