// Usage (step 25): what each job cost and whether a person had to correct it. One job is one day's
// page (`page:<day>`) or one month's close (`close:<month>`). A row never holds a customer, an amount
// or a photo. Append-only: a wrong row is explained by a later one, never changed.
import type { DayCheck } from "../dsor/port.ts";
import { sha256Hex } from "../crypto.ts";
import { pkr } from "../money.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export type UsageKind = "page_read" | "review_opened" | "page_decided" | "close_ended";
export type Outcome = "accepted" | "corrected" | "rejected" | "failed";

export interface UsageRow {
	readonly job: string;
	readonly kind: UsageKind;
	/** Written once per key: a replay adds nothing. */
	readonly key: string;
	readonly at: number;
	/** The model that was called; null for work done by code or by a person. */
	readonly model: string | null;
	/** Null when the provider reported nothing (a call that failed), never a guess. */
	readonly tokensIn: number | null;
	readonly tokensOut: number | null;
	readonly costUsd: number | null;
	/** From opening the review to the decision. Null when nobody opened it in the app. */
	readonly reviewMinutes: number | null;
	readonly outcome: Outcome | null;
	/** Which worker made the call, with which class of data, and the model that failed first, if one did (step 29). */
	readonly worker: string | null;
	readonly dataClass: string | null;
	readonly fallbackFrom: string | null;
}
export type NewUsage = Pick<UsageRow, "job" | "kind" | "key" | "at"> & Partial<UsageRow>;
export type StoredUsage = UsageRow & { readonly companyId: string; readonly correlationId: string };

export interface UsageLog {
	record(companyId: string, row: NewUsage): Promise<void>;
	forJob(companyId: string, job: string): Promise<StoredUsage[]>;
	list(companyId: string): Promise<StoredUsage[]>;
	/** Every company's rows, for the founder's weekly report only. */
	all(): Promise<StoredUsage[]>;
}

/** One ID per job, the same everywhere it is worked out, so a replay or another process never invents a second. */
export async function correlationId(companyId: string, job: string): Promise<string> {
	const h = await sha256Hex(JSON.stringify([companyId, job]));
	return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}
export const pageJob = (day: string) => `page:${day}`;
export const closeJob = (month: string) => `close:${month}`;

/** The job a tool call is about, from its validated-looking day or month; null for anything else. */
export function jobOfInput(input: unknown): string | null {
	const { day, month } = (input ?? {}) as { day?: unknown; month?: unknown };
	if (typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) return pageJob(day);
	if (typeof month === "string" && /^\d{4}-\d{2}$/.test(month)) return closeJob(month);
	return null;
}

const full = async (companyId: string, r: NewUsage): Promise<StoredUsage> => ({
	model: null, tokensIn: null, tokensOut: null, costUsd: null, reviewMinutes: null, outcome: null, worker: null, dataClass: null, fallbackFrom: null, ...r, companyId, correlationId: await correlationId(companyId, r.job),
});

export const usageSql = tenantTablesSql(
	`create table if not exists usage (seq bigserial primary key, company_id text not null, job text not null, correlation_id text not null, kind text not null, row_key text not null, at bigint not null,
  model text, tokens_in int, tokens_out int, cost_usd numeric(14,8), review_minutes int, outcome text check (outcome in ('accepted','corrected','rejected','failed')), unique (company_id, row_key));
alter table usage add column if not exists worker text, add column if not exists data_class text, add column if not exists fallback_from text;`,
	{ usage: "select, insert" },
);

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const fromDb = (r: Record<string, unknown>): StoredUsage => ({
	companyId: String(r.company_id), job: String(r.job), correlationId: String(r.correlation_id), kind: r.kind as UsageKind, key: String(r.row_key), at: Number(r.at),
	model: (r.model as string | null) ?? null, tokensIn: num(r.tokens_in), tokensOut: num(r.tokens_out), costUsd: num(r.cost_usd), reviewMinutes: num(r.review_minutes), outcome: (r.outcome as Outcome | null) ?? null,
	worker: (r.worker as string | null) ?? null, dataClass: (r.data_class as string | null) ?? null, fallbackFrom: (r.fallback_from as string | null) ?? null,
});

export function neonUsage(db: TenantDb): UsageLog {
	return {
		async record(companyId, row) {
			const r = await full(companyId, row);
			await db.in(companyId, (q) =>
				q("insert into usage (company_id, job, correlation_id, kind, row_key, at, model, tokens_in, tokens_out, cost_usd, review_minutes, outcome, worker, data_class, fallback_from) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict do nothing", [
					companyId, r.job, r.correlationId, r.kind, r.key, r.at, r.model, r.tokensIn, r.tokensOut, r.costUsd, r.reviewMinutes, r.outcome, r.worker, r.dataClass, r.fallbackFrom,
				]),
			);
		},
		forJob: (companyId, job) => db.in(companyId, async (q) => (await q("select * from usage where job = $1 order by seq", [job])).rows.map(fromDb)),
		list: (companyId) => db.in(companyId, async (q) => (await q("select * from usage order by seq")).rows.map(fromDb)),
		all: () => db.system(async (q) => (await q("select * from usage order by seq")).rows.map(fromDb)),
	};
}

export function memoryUsage(): UsageLog {
	const rows: StoredUsage[] = [];
	return {
		async record(companyId, row) {
			const r = await full(companyId, row);
			if (!rows.some((x) => x.companyId === companyId && x.key === r.key)) rows.push(r);
		},
		forJob: async (companyId, job) => rows.filter((r) => r.companyId === companyId && r.job === job),
		list: async (companyId) => rows.filter((r) => r.companyId === companyId),
		all: async () => [...rows],
	};
}

/** Accepted only when what the person confirmed is exactly what the worker read. Any change or filled-in line is a correction. */
export function pageOutcome(check: DayCheck | null, entries: readonly { label: string; amount: { amount: string }; direction: string }[]): "accepted" | "corrected" {
	if (!check || check.status === "failed" || check.lines.length !== entries.length) return "corrected";
	const same = check.lines.every((l, i) => {
		const e = entries[i]!;
		return l.sure && l.label === e.label && l.direction === e.direction && pkr(l.amount!).amount === pkr(e.amount.amount).amount;
	});
	return same ? "accepted" : "corrected";
}

/** What the door reports after a person's decision has been carried out, or after a rejection. */
export interface Settled {
	readonly companyId: string;
	readonly operation: string;
	readonly proposalId: string;
	readonly payload: unknown;
	readonly decision: "carried_out" | "rejected";
	readonly dayCheck: (day: string) => Promise<DayCheck | null>;
}

/** Turns a settled decision into its usage row. */
export function settledToUsage(usage: UsageLog, now: () => number): (e: Settled) => Promise<void> {
	return async (e) => {
		const at = now();
		if (e.operation === "post_confirmed_day") {
			const { day, entries } = e.payload as { day: string; entries: Parameters<typeof pageOutcome>[1] };
			const job = pageJob(day);
			const opened = (await usage.forJob(e.companyId, job)).filter((r) => r.kind === "review_opened" && r.at <= at).at(-1);
			await usage.record(e.companyId, {
				job, kind: "page_decided", key: `decided:${e.proposalId}`, at,
				reviewMinutes: opened ? Math.round((at - opened.at) / 60_000) : null,
				outcome: e.decision === "rejected" ? "rejected" : pageOutcome(await e.dayCheck(day), entries),
			});
		}
		if ((e.operation === "approve_close" || e.operation === "close_month") && e.decision === "carried_out") {
			const { month } = e.payload as { month: string };
			await usage.record(e.companyId, { job: closeJob(month), kind: "close_ended", key: `closed:${month}`, at, outcome: "accepted" });
		}
	};
}
