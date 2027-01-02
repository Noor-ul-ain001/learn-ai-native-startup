// Getting paid (step 37): one charge for one closed month that the owner approved, never two. The
// server decides who may start new work. No card or payment page lives here or in a chat screen.
import { sha256Hex } from "../crypto.ts";
import { closeJob } from "./usage.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";
import { WorkerRefusal, type Crew } from "./workers.ts";

/** The founder's price (first-price.md, 2026-12-20). No month is free, and there are 14 days to pay (pricing.md, 2027-01-01). */
export const PLAN = { id: "monthly", pricePkr: "1000", graceDays: 14 } as const;
const DAY = 86_400_000;

export const billingSql = tenantTablesSql(
	`create table if not exists subscriptions (company_id text primary key, plan text not null, started_at bigint not null, paid_until bigint, status text not null check (status in ('active','stopped')), changed_at bigint not null);
create table if not exists charges (company_id text not null, charge_key text not null, amount_pkr numeric(14,0) not null check (amount_pkr >= 0), at bigint not null, sent_at bigint, provider_ref text, paid_at bigint, primary key (company_id, charge_key));
alter table charges add column if not exists paid_at bigint;
create unique index if not exists charges_provider_ref on charges (provider_ref) where provider_ref is not null;
create table if not exists disputes (company_id text not null, charge_key text not null, reason text not null, by_user text not null, at bigint not null, outcome text check (outcome in ('upheld','refused')), settled_at bigint, primary key (company_id, charge_key));`,
	{ subscriptions: "select", charges: "select, insert", disputes: "select, insert" },
);

/** A payment processor. The key makes a repeated send one charge on its side too. */
export interface PaymentProvider { charge(input: { key: string; customer: string; amountPkr: string; description: string }): Promise<{ ref: string }> }
/** A processor whose own page takes the payment (src/platform/safepay.ts). */
export interface PayPage {
	start(input: { reference: string; amountPkr: string }): Promise<{ ref: string }>;
	/** A fresh address for the same payment: an address lasts an hour, the payment stays one. */
	url(ref: string, back: { paid: string; cancelled: string }): Promise<string>;
	/** What the processor says was paid, or null while it isn't. */
	paid(ref: string): Promise<PaidReport | null>;
}
/** Minor units are paisas: PKR 1,000 is 100000. */
export interface PaidReport { readonly ref: string; readonly currency: string; readonly minorUnits: number }
export type PayLink = { readonly url: string } | { readonly refused: "NO_CHARGE" | "ALREADY_PAID" | "IN_DISPUTE" | "NOTHING_OWED" };
export interface InvoiceLine { readonly month: string; readonly amountPkr: string; readonly credited: boolean; readonly paid?: true }

export interface Billing {
	/** Reading is always allowed; this is about starting new work. */
	mayStart(companyId: string, now: number): Promise<boolean>;
	/** Charges a month only if its close was approved by a person. Again changes nothing. */
	chargeClosedMonth(companyId: string, month: string, now: number): Promise<"charged" | "already" | "not_accepted">;
	/** Charges every approved close of a shop with a plan, since the plan began. Run by the sweep. */
	chargeDue(now: number): Promise<number>;
	invoice(companyId: string): Promise<{ lines: InvoiceLine[]; duePkr: string }>;
	dispute(companyId: string, month: string, by: string, reason: string, now: number): Promise<boolean>;
	/** The processor's page for one charged month. Asked again, it is the same payment, so a month can't be paid twice. */
	payLink(companyId: string, month: string, page: PayPage, back: { paid: string; cancelled: string }, now: number): Promise<PayLink>;
	/** Asks the processor itself, for when its message is late or lost. */
	checkPaid(companyId: string, month: string, page: PayPage, now: number): Promise<boolean>;
	/** Marks the charge that this payment was started for, once, and only for the exact amount. */
	markPaid(report: PaidReport, now: number): Promise<"paid" | "already" | "wrong_amount" | "unknown">;
	// The founder's side: never reachable by a customer's request.
	setPlan(companyId: string, status: "active" | "stopped", paidUntil: number | null, now: number): Promise<void>;
	settleDispute(companyId: string, month: string, outcome: "upheld" | "refused", now: number): Promise<boolean>;
	sendCharges(provider: PaymentProvider, now: number): Promise<number>;
}

export function neonBilling(db: TenantDb): Billing {
	return {
		mayStart: (companyId, now) =>
			db.in(companyId, async (q) => {
				const s = (await q("select status, paid_until from subscriptions")).rows[0];
				if (!s || s.status !== "active") return false;
				if (s.paid_until === null || s.paid_until === undefined) {
					// Nothing paid yet: the oldest charge not in dispute has its days of grace. An accepted dispute owes nothing.
					const owed = (await q("select min(c.at) as since from charges c left join disputes d using (company_id, charge_key) where c.amount_pkr > 0 and c.paid_at is null and (d.charge_key is null or d.outcome = 'refused')")).rows[0]!.since;
					return owed === null || Number(owed) + PLAN.graceDays * DAY > now;
				}
				return Number(s.paid_until) + PLAN.graceDays * DAY > now;
			}),
		async chargeClosedMonth(companyId, month, now) {
			return db.in(companyId, async (q) => {
				const accepted = (await q("select 1 from usage where job = $1 and kind = 'close_ended' and outcome = 'accepted'", [closeJob(month)])).rows.length > 0;
				if (!accepted) return "not_accepted" as const;
				const added = await q("insert into charges (company_id, charge_key, amount_pkr, at) values ($1,$2,$3,$4) on conflict do nothing returning 1", [companyId, closeJob(month), PLAN.pricePkr, now]);
				return !added.rows.length ? ("already" as const) : ("charged" as const);
			});
		},
		async chargeDue(now) {
			const due = await db.system(async (q) => (await q("select u.company_id, replace(u.job, 'close:', '') as month from usage u join subscriptions s using (company_id) where u.kind = 'close_ended' and u.outcome = 'accepted' and s.status = 'active' and u.at >= s.started_at and not exists (select 1 from charges c where c.company_id = u.company_id and c.charge_key = u.job) order by u.at limit 100")).rows);
			for (const d of due) await this.chargeClosedMonth(String(d.company_id), String(d.month), now);
			return due.length;
		},
		invoice: (companyId) =>
			db.in(companyId, async (q) => {
				const { rows } = await q("select c.charge_key, c.amount_pkr::text as amount, coalesce(d.outcome = 'upheld', false) as credited, c.paid_at is not null as paid from charges c left join disputes d using (company_id, charge_key) order by c.at, c.charge_key");
				const lines = rows.map((r) => ({ month: String(r.charge_key).replace("close:", ""), amountPkr: String(r.amount), credited: Boolean(r.credited), ...(r.paid ? { paid: true as const } : {}) }));
				return { lines, duePkr: lines.reduce((sum, l) => sum + (l.credited || l.paid ? 0n : BigInt(l.amountPkr)), 0n).toString() };
			}),
		dispute: (companyId, month, by, reason, now) =>
			db.in(companyId, async (q) => (await q("insert into disputes (company_id, charge_key, reason, by_user, at) select $1,$2,$3,$4,$5 where exists (select 1 from charges where charge_key = $2) on conflict do nothing returning 1", [companyId, closeJob(month), reason, by, now])).rows.length > 0),
		async payLink(companyId, month, page, back, now) {
			const key = closeJob(month);
			const c = await db.in(companyId, async (q) => (await q("select c.amount_pkr::text as amount, c.provider_ref, c.paid_at, d.charge_key as disputed, d.outcome from charges c left join disputes d using (company_id, charge_key) where c.charge_key = $1", [key])).rows[0]);
			if (!c) return { refused: "NO_CHARGE" };
			if (c.paid_at !== null) return { refused: "ALREADY_PAID" };
			if (c.disputed && !c.outcome) return { refused: "IN_DISPUTE" };
			if (c.outcome === "upheld" || String(c.amount) === "0") return { refused: "NOTHING_OWED" };
			let ref = c.provider_ref as string | null;
			if (!ref) {
				// The processor sees a code, not the shop's ID or the month.
				const reference = (await sha256Hex(`${companyId}:${key}`)).slice(0, 24);
				const started = await page.start({ reference, amountPkr: String(c.amount) });
				// Two presses at once: the first one saved wins, and only that payment's address is ever given out.
				ref = await db.system(async (q) => {
					await q("update charges set sent_at = $3, provider_ref = $4 where company_id = $1 and charge_key = $2 and provider_ref is null", [companyId, key, now, started.ref]);
					return String((await q("select provider_ref from charges where company_id = $1 and charge_key = $2", [companyId, key])).rows[0]!.provider_ref);
				});
			}
			return { url: await page.url(ref, back) };
		},
		async checkPaid(companyId, month, page, now) {
			const c = await db.in(companyId, async (q) => (await q("select provider_ref, paid_at from charges where charge_key = $1", [closeJob(month)])).rows[0]);
			if (!c) return false;
			if (c.paid_at !== null) return true;
			const report = c.provider_ref ? await page.paid(String(c.provider_ref)) : null;
			return report !== null && ["paid", "already"].includes(await this.markPaid(report, now));
		},
		markPaid: (report, now) =>
			db.system(async (q) => {
				const c = (await q("select company_id, charge_key, (amount_pkr * 100)::text as minor, paid_at from charges where provider_ref = $1", [report.ref])).rows[0];
				if (!c) return "unknown";
				if (report.currency !== "PKR" || String(report.minorUnits) !== String(c.minor)) return "wrong_amount";
				const marked = await q("update charges set paid_at = $3 where company_id = $1 and charge_key = $2 and paid_at is null returning 1", [c.company_id, c.charge_key, now]);
				return marked.rows.length ? "paid" : "already";
			}),
		setPlan: (companyId, status, paidUntil, now) =>
			db.system(async (q) => void (await q("insert into subscriptions (company_id, plan, started_at, paid_until, status, changed_at) values ($1,$2,$3,$4,$5,$3) on conflict (company_id) do update set paid_until = $4, status = $5, changed_at = $3", [companyId, PLAN.id, now, paidUntil, status]))),
		settleDispute: (companyId, month, outcome, now) => db.system(async (q) => (await q("update disputes set outcome = $3, settled_at = $4 where company_id = $1 and charge_key = $2 and outcome is null returning 1", [companyId, closeJob(month), outcome, now])).rows.length > 0),
		async sendCharges(provider, now) {
			// A dispute that is open, or upheld, isn't sent.
			const due = await db.system(async (q) => (await q("select c.company_id, c.charge_key, c.amount_pkr::text as amount from charges c left join disputes d using (company_id, charge_key) where c.sent_at is null and c.paid_at is null and c.amount_pkr > 0 and (d.charge_key is null or d.outcome = 'refused') order by c.at")).rows);
			let sent = 0;
			for (const c of due) {
				try {
					const { ref } = await provider.charge({ key: `${String(c.company_id)}:${String(c.charge_key)}`, customer: String(c.company_id), amountPkr: String(c.amount), description: `Closed month ${String(c.charge_key).replace("close:", "")}` });
					await db.system((q) => q("update charges set sent_at = $3, provider_ref = $4 where company_id = $1 and charge_key = $2 and sent_at is null", [c.company_id, c.charge_key, now, ref]));
					sent++;
				} catch {
					// Not marked as sent, so the next run sends it again with the same key.
				}
			}
			return sent;
		},
	};
}

/** Holds new work back for a shop that hasn't paid. Every face and every process start asks the crew first. */
export function paidCrew(crew: Crew, billing: Billing, now: () => number): Crew {
	const paid = async (companyId: string) => {
		if (!(await billing.mayStart(companyId, now()))) throw new WorkerRefusal("PAYMENT_NEEDED");
	};
	return {
		...crew,
		async forTool(companyId, tool, workerId) {
			const worker = await crew.forTool(companyId, tool, workerId);
			if (worker.id !== "books-answerer") await paid(companyId);
			return worker;
		},
		async forProcess(companyId, process) {
			const worker = await crew.forProcess(companyId, process);
			await paid(companyId);
			return worker;
		},
	};
}
