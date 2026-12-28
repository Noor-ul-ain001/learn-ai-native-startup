// The door's operation contracts: who may run each one, what it validates, which approved KSoR
// rules it compiles as controls, whether a person must approve it, and what it does through the port.
// Permission is denied by default: an operation not listed here does not exist.
import { z } from "zod";
import { cite } from "../ksor/rules.ts";
import { pkr, rupees, sumRupees, formatPkr } from "../money.ts";
import type { Role } from "../tenant.ts";
import type { ConfirmedEntryInput, DayCheck, Statement, TenantScope, UdhaarBookPort } from "./port.ts";

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "a day is YYYY-MM-DD");
const Month = z.string().regex(/^\d{4}-\d{2}$/, "a month is YYYY-MM");
const Money = z.object({ amount: z.string(), currency: z.string() }).transform((m, ctx) => {
	try {
		return pkr(m);
	} catch (error) {
		ctx.addIssue({ code: "custom", message: error instanceof Error ? error.message : "invalid amount" });
		return z.NEVER;
	}
});
const ConfirmedEntry = z.object({
	account: z.string().min(1).nullable(),
	label: z.string().min(1).max(120),
	amount: Money,
	direction: z.enum(["credit", "payment"]),
	collectedBy: z.string().min(1).max(120).optional(),
	sourceLine: z.number().int().positive().optional(),
});

export type ExecutionSemantics = "IDEMPOTENT" | "READ_ONLY";

export class Refusal extends Error {
	constructor(
		readonly code: string,
		message: string,
	) {
		super(message);
		this.name = "Refusal";
	}
}

export interface OperationContract<I = unknown, R = unknown> {
	readonly name: string;
	readonly kind: "read" | "write";
	readonly roles: readonly Role[];
	readonly input: z.ZodType<I>;
	/** Approved KSoR rules this operation's controls come from (cited by document and version). */
	readonly rules: readonly number[];
	readonly semantics: ExecutionSemantics;
	/** A person must approve before it executes: a proposal, decided by a human, never by the agent. */
	readonly requiresApproval?: boolean;
	/** In-flight exclusivity (DSOR-EXC-01): only one open proposal over this resource. */
	readonly exclusiveOver?: (input: I) => string;
	/** The adapter is idempotent by key downstream, so a replay after a crash may call it again with the same key. */
	readonly downstreamIdempotent: boolean;
	/** Fresh-state preconditions; throw a Refusal to deny. */
	readonly precondition?: (port: UdhaarBookPort, scope: TenantScope, input: I) => Promise<void>;
	/** Evidence references the outcome row keeps (for example the page photo). */
	readonly evidence?: (input: I) => string[];
	readonly execute: (port: UdhaarBookPort, scope: TenantScope, input: I, key: string) => Promise<R>;
}

const op = <I, R>(c: OperationContract<I, R>): OperationContract<I, R> => {
	// Fails at load time if a contract names a rule `ksor build` did not admit.
	for (const r of c.rules) cite(r);
	return c;
};

const OWNER: readonly Role[] = ["shop_owner"];
/** Reads: every member of the shop (step 20 role table, src/roles.ts). */
const READERS: readonly Role[] = ["shop_owner", "reviewer", "viewer"];

/** Rule 11: opening + credits - payments = closing, recomputed from the entries the statement cites. */
export async function checkStatement(port: UdhaarBookPort, scope: TenantScope, statement: Statement): Promise<string | null> {
	const opening = rupees(statement.opening);
	const credits = rupees(statement.credits);
	const payments = rupees(statement.payments);
	if (opening + credits - payments !== rupees(statement.closing)) {
		return `opening ${statement.opening} + credits ${statement.credits} - payments ${statement.payments} is ${formatPkr(opening + credits - payments)}, not the closing ${statement.closing}`;
	}
	const before = await port.openingFor(scope, statement.month);
	if (before.state !== "known") return `${before.month} is not closed yet, so the opening balance can't be known`;
	const owed = before.balances.find((b) => b.account === statement.account)?.amount ?? "0";
	if (rupees(owed) !== opening) return `the opening balance is ${owed}, not ${statement.opening}`;
	const month = await port.readMonth(scope, statement.month);
	const own = month.entries.filter((e) => e.account === statement.account);
	const fromEntries = {
		credits: sumRupees(own.filter((e) => e.direction === "credit").map((e) => e.amount.amount)),
		payments: sumRupees(own.filter((e) => e.direction === "payment").map((e) => e.amount.amount)),
	};
	if (fromEntries.credits !== credits || fromEntries.payments !== payments) {
		return `the entries now give credits ${formatPkr(fromEntries.credits)} and payments ${formatPkr(fromEntries.payments)}`;
	}
	return null;
}

export const OPERATIONS = {
	open_assignment: op({
		name: "open_assignment",
		kind: "write",
		roles: OWNER,
		input: z.object({ conversation: z.string().min(1), startedAt: z.number() }),
		rules: [19, 20],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: true,
		execute: (port, scope, input, key) => port.openAssignment(scope, input, key),
	}),

	store_page_photo: op({
		name: "store_page_photo",
		kind: "write",
		roles: OWNER,
		input: z.object({ day: Day, sha256: z.string().regex(/^[0-9a-f]{64}$/), contentType: z.enum(["image/jpeg", "image/png", "image/webp"]), bytes: z.string().max(8_000_000) }),
		rules: [18, 19, 20],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: true,
		execute: (port, scope, input, key) => port.storePagePhoto(scope, input, key),
	}),

	find_photos: op({
		name: "find_photos",
		kind: "read",
		roles: READERS,
		input: z.object({ day: Day }),
		rules: [19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: async (port, scope, input) => ({ photos: await port.findPhotos(scope, input.day) }),
	}),

	save_day_check: op({
		name: "save_day_check",
		kind: "write",
		roles: OWNER,
		input: z.custom<DayCheck>((v) => typeof v === "object" && v !== null && typeof (v as DayCheck).day === "string" && typeof (v as DayCheck).photoRef === "string"),
		rules: [18, 19],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: true,
		precondition: async (_port, scope, input) => {
			if (!input.photoRef.startsWith(`org:${scope.companyId}:`)) throw new Refusal("NOT_FOUND", "no such photo");
		},
		execute: async (port, scope, input) => {
			await port.saveDayCheck(scope, input);
			return { saved: true };
		},
	}),

	read_day_check: op({
		name: "read_day_check",
		kind: "read",
		roles: READERS,
		input: z.object({ day: Day }),
		rules: [19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: async (port, scope, input) => ({ check: await port.readDayCheck(scope, input.day) }),
	}),

	read_day: op({
		name: "read_day",
		kind: "read",
		roles: READERS,
		input: z.object({ day: Day }),
		rules: [19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: async (port, scope, input) => {
			const month = await port.readMonth(scope, input.day.slice(0, 7));
			return { day: input.day, status: month.days[input.day] ?? "missing", entries: month.entries.filter((e) => e.day === input.day) };
		},
	}),

	read_month: op({
		name: "read_month",
		kind: "read",
		roles: READERS,
		input: z.object({ month: Month }),
		rules: [11, 12, 19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: (port, scope, input) => port.readMonth(scope, input.month),
	}),

	post_confirmed_day: op({
		name: "post_confirmed_day",
		kind: "write",
		roles: OWNER,
		input: z.object({ day: Day, entries: z.array(ConfirmedEntry).min(1).max(500), photoRef: z.string().optional() }),
		rules: [1, 2, 3, 11, 12, 18, 19],
		semantics: "IDEMPOTENT",
		requiresApproval: true,
		exclusiveOver: (input) => `day:${input.day}`,
		downstreamIdempotent: true,
		evidence: (input) => (input.photoRef ? [input.photoRef] : []),
		precondition: async (port, scope, input) => {
			if (input.photoRef && !input.photoRef.startsWith(`org:${scope.companyId}:`)) throw new Refusal("NOT_FOUND", "no such photo");
			const month = await port.readMonth(scope, input.day.slice(0, 7));
			if (month.days[input.day]) throw new Refusal("DAY_ALREADY_CONFIRMED", `${input.day} is already ${month.days[input.day]}; a late correction is held, never applied`);
		},
		execute: (port, scope, input, key) => port.postConfirmedDay(scope, { day: input.day, entries: input.entries as ConfirmedEntryInput[] }, key),
	}),

	mark_no_udhaar: op({
		name: "mark_no_udhaar",
		kind: "write",
		roles: OWNER,
		input: z.object({ day: Day }),
		rules: [18, 19],
		semantics: "IDEMPOTENT",
		requiresApproval: true,
		exclusiveOver: (input) => `day:${input.day}`,
		downstreamIdempotent: true,
		precondition: async (port, scope, input) => {
			const month = await port.readMonth(scope, input.day.slice(0, 7));
			if (month.days[input.day]) throw new Refusal("DAY_ALREADY_CONFIRMED", `${input.day} is already ${month.days[input.day]}`);
		},
		execute: (port, scope, input, key) => port.markNoUdhaar(scope, input, key),
	}),

	read_opening: op({
		name: "read_opening",
		kind: "read",
		roles: READERS,
		input: z.object({ month: Month }),
		rules: [5, 11, 19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: (port, scope, input) => port.openingFor(scope, input.month),
	}),

	// What customers already owed when the shop started: the owner's own list, approved by the owner.
	import_opening_balances: op({
		name: "import_opening_balances",
		kind: "write",
		roles: OWNER,
		input: z.object({
			month: Month,
			balances: z.array(z.object({ label: z.string().min(1).max(120), amount: z.string().regex(/^-?[1-9]\d{0,10}$/) })).min(1).max(2_000),
			sourceSha256: z.string().regex(/^[0-9a-f]{64}$/),
		}),
		rules: [5, 11, 12, 18, 19, 20],
		semantics: "IDEMPOTENT",
		requiresApproval: true,
		exclusiveOver: () => "opening",
		downstreamIdempotent: true,
		evidence: (input) => [`opening-list:sha256:${input.sourceSha256}`],
		precondition: async (port, scope, input) => {
			if (new Set(input.balances.map((b) => b.label)).size !== input.balances.length) throw new Refusal("INVALID_INPUT", "a customer is on the list twice");
			const before = await port.openingFor(scope, input.month);
			if (before.state !== "known" || before.balances.length > 0 || (await port.readPeriod(scope, input.month)) || (await port.listStatements(scope, input.month)).some((s) => s.status === "approved")) {
				throw new Refusal("OPENING_ALREADY_SET", "opening balances can be brought in once, for the shop's first month, before any statement is approved");
			}
		},
		execute: (port, scope, input, key) => port.importOpening(scope, { month: input.month, balances: input.balances }, key),
	}),

	save_statement_draft: op({
		name: "save_statement_draft",
		kind: "write",
		roles: OWNER,
		input: z.object({
			month: Month,
			account: z.string().min(1),
			label: z.string().min(1),
			opening: z.string().regex(/^-?\d+$/),
			credits: z.string().regex(/^\d+$/),
			payments: z.string().regex(/^\d+$/),
			closing: z.string().regex(/^-?\d+$/),
			entryIds: z.array(z.string()),
		}),
		rules: [5, 11, 12, 13, 19],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: false,
		execute: (port, scope, input) => port.saveStatementDraft(scope, input),
	}),

	list_statements: op({
		name: "list_statements",
		kind: "read",
		roles: READERS,
		input: z.object({ month: Month }),
		rules: [5, 19],
		semantics: "READ_ONLY",
		downstreamIdempotent: true,
		execute: async (port, scope, input) => ({ statements: await port.listStatements(scope, input.month) }),
	}),

	approve_statement: op({
		name: "approve_statement",
		kind: "write",
		roles: OWNER,
		input: z.object({ statementId: z.string().min(1), version: z.number().int().positive() }),
		rules: [5, 6, 11, 12, 19],
		semantics: "IDEMPOTENT",
		requiresApproval: true,
		exclusiveOver: (input) => `statement:${input.statementId}:${input.version}`,
		downstreamIdempotent: true,
		precondition: async (port, scope, input) => {
			const statement = (await port.listStatements(scope, input.statementId.split("-").slice(1, 3).join("-"))).find(
				(s) => s.statementId === input.statementId && s.version === input.version,
			);
			if (!statement) throw new Refusal("NOT_FOUND", "no such statement version");
			if (statement.status !== "draft") throw new Refusal("STATEMENT_DECIDED", `this version is already ${statement.status}`);
			const failed = await checkStatement(port, scope, statement);
			if (failed) throw new Refusal("TOTAL_CHECK_FAILED", `the statement does not add up: ${failed}`);
		},
		execute: (port, scope, input, key) => port.setStatementStatus(scope, { ...input, status: "approved", decisionId: key }, key),
	}),

	record_hold: op({
		name: "record_hold",
		kind: "write",
		roles: OWNER,
		input: z.object({ kind: z.enum(["late_correction", "statement_rejected"]), subject: z.string().min(1), reason: z.string().min(1).max(500), detail: z.unknown() }),
		rules: [18, 19, 20],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: true,
		execute: (port, scope, input, key) => port.recordHold(scope, input, key),
	}),

	close_month: op({
		name: "close_month",
		kind: "write",
		roles: OWNER,
		input: z.object({ month: Month, totals: z.record(z.string(), z.string().regex(/^-?\d+$/)) }),
		rules: [6, 11, 12, 17, 19, 20],
		semantics: "IDEMPOTENT",
		downstreamIdempotent: true,
		precondition: async (port, scope, input) => {
			if (await port.readPeriod(scope, input.month)) throw new Refusal("MONTH_CLOSED", `${input.month} is already closed`);
		},
		execute: (port, scope, input, key) => port.closeMonth(scope, input, key),
	}),

	// The process-level approval (lesson 34.6): the MonthlyClose Workflow closes the month only after
	// the owner approves the close itself, on top of each statement's approval.
	approve_close: op({
		name: "approve_close",
		kind: "write",
		roles: OWNER,
		input: z.object({ month: Month, totals: z.record(z.string(), z.string().regex(/^-?\d+$/)) }),
		rules: [6, 11, 12, 17, 19, 20],
		semantics: "IDEMPOTENT",
		requiresApproval: true,
		exclusiveOver: (input) => `close:${input.month}`,
		downstreamIdempotent: true,
		precondition: async (port, scope, input) => {
			if (await port.readPeriod(scope, input.month)) throw new Refusal("MONTH_CLOSED", `${input.month} is already closed`);
		},
		execute: (port, scope, input, key) => port.closeMonth(scope, input, key),
	}),
} as const;

export type OperationName = keyof typeof OPERATIONS;
export type OperationInput<N extends OperationName> = z.input<(typeof OPERATIONS)[N]["input"]>;
