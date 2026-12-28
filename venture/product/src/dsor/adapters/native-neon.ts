// The native-neon adapter: the shop's own records in Postgres (Neon in production), every table
// carrying company_id under FORCED row-level security, every query run as the non-owner app role
// with the company set per transaction. The audit table can be inserted into and read, never
// updated or deleted (grants and a trigger). Learning code (decision log, 2026-12-22): tested on
// PGlite locally; before any pilot the same contract suite runs on a Neon dev branch with approval.
// Page photos are kept in a table here until R2 is approved (architecture.md: R2 is "later").
import { monthAfter, monthBefore } from "../../opening-balances.ts";
import { rupees } from "../../money.ts";
import type { Role } from "../../tenant.ts";
import { TestHooks, type AuditRow, type ClaimRecord, type LedgerAdapter, type Proposal } from "../adapter.ts";
import type { DayCheck, DayStatus, Entry, Opening, Statement, TenantScope } from "../port.ts";

export interface SqlClient {
	query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
	exec(text: string): Promise<void>;
}

const APP_ROLE = "ledger_app";
const TENANT_TABLES = [
	"memberships",
	"assignments",
	"accounts",
	"page_photos",
	"day_checks",
	"days",
	"entries",
	"statements",
	"holds",
	"periods",
	"opening_balances",
	"idempotency",
	"proposals",
	"audit",
] as const;

/** The schema, in a named Postgres schema ("public" in production; a throwaway one per test on the Neon dev branch). */
export function schemaSql(schema = "public"): string {
	if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error("invalid schema name");
	return `
do $$ begin create role ${APP_ROLE} nologin; exception when duplicate_object then null; end $$;
-- Neon (Postgres 16+): the role that created ledger_app must also be a member to SET ROLE to it.
do $$ begin execute format('grant ${APP_ROLE} to %I', current_user); exception when others then null; end $$;

create table if not exists memberships (company_id text not null, user_id text not null, role text not null, primary key (company_id, user_id));
create table if not exists assignments (company_id text not null, idem_key text not null, conversation text not null, started_at bigint not null, primary key (company_id, idem_key));
create table if not exists accounts (company_id text not null, label text not null, account text not null, primary key (company_id, label));
create table if not exists page_photos (company_id text not null, day date not null, sha256 text not null, photo_ref text not null, content_type text not null, bytes text not null, idem_key text not null, unique (company_id, sha256), unique (company_id, idem_key));
create table if not exists day_checks (company_id text not null, day date not null, body jsonb not null, primary key (company_id, day));
create table if not exists days (company_id text not null, day date not null, status text not null check (status in ('confirmed','no_udhaar')), idem_key text not null, entry_ids jsonb not null, primary key (company_id, day));
create table if not exists entries (seq bigserial primary key, entry_id text not null unique, company_id text not null, day date not null, account text not null, label text not null,
  amount numeric(14,0) not null check (amount > 0), currency text not null check (currency = 'PKR'), direction text not null check (direction in ('credit','payment')),
  collected_by text, source_line int, idem_key text not null);
create index if not exists entries_company_day on entries (company_id, day);
create table if not exists statements (company_id text not null, statement_id text not null, version int not null, month text not null, account text not null, label text not null,
  opening numeric(14,0) not null, credits numeric(14,0) not null, payments numeric(14,0) not null, closing numeric(14,0) not null, entry_ids jsonb not null,
  status text not null check (status in ('draft','approved','rejected')), reason text, decision_id text, primary key (company_id, statement_id, version));
create table if not exists holds (company_id text not null, hold_id text not null, idem_key text not null, kind text not null, subject text not null, reason text not null, detail jsonb, primary key (company_id, idem_key));
create table if not exists periods (company_id text not null, month text not null, status text not null, totals jsonb not null, idem_key text not null, primary key (company_id, month));
alter table periods add column if not exists closed_at timestamptz not null default now();
create table if not exists opening_balances (company_id text not null, month text not null, account text not null, label text not null, amount numeric(14,0) not null, idem_key text not null, primary key (company_id, account));
create table if not exists idempotency (company_id text not null, principal_id text not null, operation text not null, idem_key text not null, payload_hash text not null, record jsonb,
  primary key (company_id, principal_id, operation, idem_key));
create table if not exists proposals (company_id text not null, proposal_id text not null, operation text not null, exclusive_over text not null, payload jsonb not null, payload_hash text not null,
  requested_by text not null, expires_at bigint not null, status text not null, reason text, decided_by text, primary key (company_id, proposal_id));
create table if not exists audit (seq bigserial primary key, company_id text not null, at bigint not null, body jsonb not null);

create or replace function audit_is_append_only() returns trigger language plpgsql as $f$ begin
  -- One exception (step 30): an erasure may take a row's free text away, and nothing else.
  if tg_op = 'UPDATE' and current_setting('app.erasure', true) = 'on' and (new.seq, new.company_id, new.at) is not distinct from (old.seq, old.company_id, old.at)
    and new.body = (old.body - 'detail' - 'evidence' - 'payloadHash' - 'idempotencyKey') || '{"erased": true}'::jsonb
  then return new; end if;
  raise exception 'audit is append-only'; end $f$;
drop trigger if exists audit_append_only on audit;
create trigger audit_append_only before update or delete on audit for each row execute function audit_is_append_only();

${TENANT_TABLES.map(
	(t) => `alter table ${t} enable row level security; alter table ${t} force row level security;
drop policy if exists tenant on ${t};
create policy tenant on ${t} using (company_id = current_setting('app.company_id', true)) with check (company_id = current_setting('app.company_id', true));`,
).join("\n")}

grant usage on schema ${schema} to ${APP_ROLE};
grant delete on memberships to ${APP_ROLE};
grant select, insert, update on memberships, assignments, accounts, page_photos, day_checks, statements, holds, periods, idempotency, proposals to ${APP_ROLE};
grant select, insert on days, entries, opening_balances, audit to ${APP_ROLE};
grant usage on all sequences in schema ${schema} to ${APP_ROLE};
`;
}

export const SCHEMA_SQL = schemaSql();

/** One connection's transactions, one at a time (PGlite has one connection; a Neon pool would not need this). */
class Lock {
	#tail: Promise<unknown> = Promise.resolve();
	run<T>(fn: () => Promise<T>): Promise<T> {
		const next = this.#tail.then(fn, fn);
		this.#tail = next.catch(() => undefined);
		return next;
	}
}

export async function createNativeNeonAdapter(sql: SqlClient, options: { schema?: string } = {}): Promise<LedgerAdapter> {
	const migration = schemaSql(options.schema);
	const lock = new Lock();
	const hooks = new TestHooks();

	/** Every statement runs as the app role with the company set for this transaction only. */
	const tenant = <T>(companyId: string, fn: () => Promise<T>): Promise<T> =>
		lock.run(async () => {
			await sql.exec(`begin; set local role ${APP_ROLE};`);
			try {
				await sql.query("select set_config('app.company_id', $1, true)", [companyId]);
				const result = await fn();
				await sql.exec("commit");
				return result;
			} catch (error) {
				await sql.exec("rollback");
				throw error;
			}
		});
	const q = sql.query.bind(sql);
	const id = (scope: TenantScope | string) => (typeof scope === "string" ? scope : scope.companyId);

	/** The next free account code for a new label. A code already used for another customer is never handed out again. */
	const newAccount = async (companyId: string, label: string): Promise<string> => {
		const used = new Set((await q("select account from accounts")).rows.map((r) => String(r.account)));
		const count = await q("select count(*)::int as n from accounts");
		let n = Number(count.rows[0]?.n ?? 0) + 1;
		while (used.has(`C${String(n).padStart(2, "0")}`)) n++;
		const account = `C${String(n).padStart(2, "0")}`;
		await q("insert into accounts (company_id, label, account) values ($1, $2, $3)", [companyId, label, account]);
		return account;
	};
	const toEntry = (r: Record<string, unknown>): Entry => ({
		entryId: String(r.entry_id),
		day: String(r.day),
		account: String(r.account),
		label: String(r.label),
		amount: { amount: String(r.amount), currency: "PKR" },
		direction: r.direction as Entry["direction"],
		...(r.collected_by ? { collectedBy: String(r.collected_by) } : {}),
		...(r.source_line !== null && r.source_line !== undefined ? { sourceLine: Number(r.source_line) } : {}),
	});
	const toStatement = (r: Record<string, unknown>): Statement => ({
		statementId: String(r.statement_id),
		version: Number(r.version),
		month: String(r.month),
		account: String(r.account),
		label: String(r.label),
		opening: String(r.opening),
		credits: String(r.credits),
		payments: String(r.payments),
		closing: String(r.closing),
		entryIds: r.entry_ids as string[],
		status: r.status as Statement["status"],
		...(r.reason ? { reason: String(r.reason) } : {}),
		...(r.decision_id ? { decisionId: String(r.decision_id) } : {}),
	});
	const toProposal = (r: Record<string, unknown>): Proposal => ({
		proposalId: String(r.proposal_id),
		operation: String(r.operation),
		exclusiveOver: String(r.exclusive_over),
		payload: r.payload,
		payloadHash: String(r.payload_hash),
		requestedBy: String(r.requested_by),
		expiresAt: Number(r.expires_at),
		status: r.status as Proposal["status"],
		...(r.reason ? { reason: String(r.reason) } : {}),
		...(r.decided_by ? { decidedBy: String(r.decided_by) } : {}),
	});
	// Dates come back as Date objects from some drivers; days are always YYYY-MM-DD here.
	const dayText = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10));

	const adapter: LedgerAdapter = {
		name: "native-neon",

		membership: (scope, userId) =>
			tenant(id(scope), async () => {
				const { rows } = await q("select role from memberships where user_id = $1", [userId]);
				return (rows[0]?.role as Role | undefined) ?? null;
			}),

		openAssignment: (scope, input, key) =>
			tenant(id(scope), async () => {
				const { rows } = await q(
					"insert into assignments (company_id, idem_key, conversation, started_at) values ($1, $2, $3, $4) on conflict do nothing returning idem_key",
					[id(scope), key, input.conversation, input.startedAt],
				);
				return { created: rows.length === 1 };
			}),

		storePagePhoto: (scope, input, key) =>
			hooks.around("store_page_photo", () =>
				tenant(id(scope), async () => {
					const existing = await q("select photo_ref from page_photos where idem_key = $1 or sha256 = $2", [key, input.sha256]);
					if (existing.rows[0]) return { photoRef: String(existing.rows[0].photo_ref), created: false };
					const photoRef = `org:${id(scope)}:pages/${input.day}/${input.sha256}`;
					await q("insert into page_photos (company_id, day, sha256, photo_ref, content_type, bytes, idem_key) values ($1, $2, $3, $4, $5, $6, $7)", [
						id(scope),
						input.day,
						input.sha256,
						photoRef,
						input.contentType,
						input.bytes,
						key,
					]);
					return { photoRef, created: true };
				}),
			),

		findPhotos: (scope, day) =>
			tenant(id(scope), async () => {
				const { rows } = await q("select photo_ref, sha256, day from page_photos where day = $1 order by photo_ref", [day]);
				return rows.map((r) => ({ photoRef: String(r.photo_ref), sha256: String(r.sha256), day: dayText(r.day) }));
			}),

		saveDayCheck: (scope, check) =>
			tenant(id(scope), async () => {
				await q("insert into day_checks (company_id, day, body) values ($1, $2, $3) on conflict (company_id, day) do update set body = excluded.body", [
					id(scope),
					check.day,
					JSON.stringify(check),
				]);
			}),

		readDayCheck: (scope, day) =>
			tenant(id(scope), async () => {
				const { rows } = await q("select body from day_checks where day = $1", [day]);
				return (rows[0]?.body as DayCheck | undefined) ?? null;
			}),

		readMonth: (scope, month) =>
			tenant(id(scope), async () => {
				const days: Record<string, DayStatus> = {};
				const d = await q("select day, status from days where to_char(day, 'YYYY-MM') = $1 order by day", [month]);
				for (const r of d.rows) days[dayText(r.day)] = r.status as DayStatus;
				const e = await q("select * from entries where to_char(day, 'YYYY-MM') = $1 order by seq", [month]);
				return { days, entries: e.rows.map((r) => ({ ...toEntry(r), day: dayText(r.day) })) };
			}),

		postConfirmedDay: (scope, input, key) =>
			hooks.around("post_confirmed_day", () =>
				tenant(id(scope), async () => {
					const prior = await q("select idem_key, entry_ids from days where day = $1", [input.day]);
					if (prior.rows[0]?.idem_key === key) return { posted: false, entryIds: prior.rows[0].entry_ids as string[] };
					if (prior.rows[0]) throw new Error(`${input.day} is already confirmed`);
					const entryIds: string[] = [];
					for (const e of input.entries) {
						if (rupees(e.amount.amount) <= 0n || e.amount.currency !== "PKR") throw new Error("amounts must be positive PKR");
						let account = e.account;
						if (account) {
							await q("insert into accounts (company_id, label, account) values ($1, $2, $3) on conflict do nothing", [id(scope), e.label, account]);
						} else {
							// Exact label only: two spellings stay two accounts until the owner says otherwise.
							const known = await q("select account from accounts where label = $1", [e.label]);
							account = known.rows[0] ? String(known.rows[0].account) : await newAccount(id(scope), e.label);
						}
						const entryId = `e-${crypto.randomUUID()}`;
						entryIds.push(entryId);
						await q(
							"insert into entries (entry_id, company_id, day, account, label, amount, currency, direction, collected_by, source_line, idem_key) values ($1, $2, $3, $4, $5, $6::numeric, 'PKR', $7, $8, $9, $10)",
							[entryId, id(scope), input.day, account, e.label, e.amount.amount, e.direction, e.collectedBy ?? null, e.sourceLine ?? null, key],
						);
					}
					await q("insert into days (company_id, day, status, idem_key, entry_ids) values ($1, $2, 'confirmed', $3, $4)", [id(scope), input.day, key, JSON.stringify(entryIds)]);
					return { posted: true, entryIds };
				}),
			),

		markNoUdhaar: (scope, input, key) =>
			hooks.around("mark_no_udhaar", () =>
				tenant(id(scope), async () => {
					const prior = await q("select idem_key from days where day = $1", [input.day]);
					if (prior.rows[0]?.idem_key === key) return { marked: false };
					if (prior.rows[0]) throw new Error(`${input.day} is already resolved`);
					await q("insert into days (company_id, day, status, idem_key, entry_ids) values ($1, $2, 'no_udhaar', $3, '[]')", [id(scope), input.day, key]);
					return { marked: true };
				}),
			),

		saveStatementDraft: (scope, draft) =>
			tenant(id(scope), async () => {
				const statementId = `st-${draft.month}-${draft.account}`;
				const v = await q("select coalesce(max(version), 0)::int as v from statements where statement_id = $1", [statementId]);
				const version = Number(v.rows[0]?.v ?? 0) + 1;
				const { rows } = await q(
					`insert into statements (company_id, statement_id, version, month, account, label, opening, credits, payments, closing, entry_ids, status)
					 values ($1, $2, $3, $4, $5, $6, $7::numeric, $8::numeric, $9::numeric, $10::numeric, $11, 'draft')
					 returning statement_id, version, month, account, label, opening::text, credits::text, payments::text, closing::text, entry_ids, status`,
					[id(scope), statementId, version, draft.month, draft.account, draft.label, draft.opening, draft.credits, draft.payments, draft.closing, JSON.stringify(draft.entryIds)],
				);
				return toStatement(rows[0]!);
			}),

		listStatements: (scope, month) =>
			tenant(id(scope), async () => {
				const { rows } = await q(
					`select statement_id, version, month, account, label, opening::text, credits::text, payments::text, closing::text, entry_ids, status, reason, decision_id
					 from statements where month = $1 order by statement_id, version`,
					[month],
				);
				return rows.map(toStatement);
			}),

		setStatementStatus: (scope, input, key) =>
			hooks.around("set_statement_status", () =>
				tenant(id(scope), async () => {
					void key;
					const { rows } = await q("select status, decision_id from statements where statement_id = $1 and version = $2", [input.statementId, input.version]);
					const current = rows[0];
					if (!current) throw new Error("no such statement version");
					if (current.status === input.status && current.decision_id === input.decisionId) return { changed: false };
					if (current.status !== "draft") throw new Error(`statement version is already ${String(current.status)}`);
					await q("update statements set status = $3, reason = $4, decision_id = $5 where statement_id = $1 and version = $2 and status = 'draft'", [
						input.statementId,
						input.version,
						input.status,
						input.reason ?? null,
						input.decisionId,
					]);
					return { changed: true };
				}),
			),

		recordHold: (scope, input, key) =>
			hooks.around("record_hold", () =>
				tenant(id(scope), async () => {
					const holdId = `hold-${crypto.randomUUID()}`;
					await q("insert into holds (company_id, hold_id, idem_key, kind, subject, reason, detail) values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing", [
						id(scope),
						holdId,
						key,
						input.kind,
						input.subject,
						input.reason,
						JSON.stringify(input.detail ?? null),
					]);
					const { rows } = await q("select hold_id from holds where idem_key = $1", [key]);
					return { holdId: String(rows[0]?.hold_id) };
				}),
			),

		closeMonth: (scope, input, key) =>
			hooks.around("close_month", () =>
				tenant(id(scope), async () => {
					const prior = await q("select idem_key from periods where month = $1", [input.month]);
					if (prior.rows[0]?.idem_key === key) return { closed: false };
					if (prior.rows[0]) throw new Error(`${input.month} is already closed`);
					await q("insert into periods (company_id, month, status, totals, idem_key) values ($1, $2, 'closed', $3, $4)", [id(scope), input.month, JSON.stringify(input.totals), key]);
					return { closed: true };
				}),
			),

		openingFor: (scope, month): Promise<Opening> =>
			tenant(id(scope), async () => {
				const last = (await q("select max(month) as m from periods where month < $1", [month])).rows[0]?.m as string | null;
				const open = (
					await q(
						`select min(m) as m from (select to_char(day, 'YYYY-MM') as m from days union all select month from opening_balances) x
						 where m < $1 and ($2::text is null or m > $2::text)`,
						[month, last],
					)
				).rows[0]?.m as string | null;
				if (open) return { state: "earlier_month_open", month: open };
				if (last && last !== monthBefore(month)) return { state: "earlier_month_open", month: monthAfter(last) };
				if (!last) {
					const { rows } = await q("select account, label, amount::text from opening_balances where month = $1 order by account", [month]);
					return { state: "known", balances: rows.map((r) => ({ account: String(r.account), label: String(r.label), amount: String(r.amount) })) };
				}
				const totals = (await q("select totals from periods where month = $1", [last])).rows[0]!.totals as Record<string, string>;
				const labels = new Map((await q("select account, label from statements where month = $1 order by version", [last])).rows.map((r) => [String(r.account), String(r.label)]));
				return { state: "known", balances: Object.entries(totals).map(([account, amount]) => ({ account, label: labels.get(account) ?? account, amount })) };
			}),

		importOpening: (scope, input, key) =>
			hooks.around("import_opening", () =>
				tenant(id(scope), async () => {
					const prior = await q("select idem_key, count(*)::int as n from opening_balances group by idem_key");
					if (prior.rows[0]?.idem_key === key) return { imported: false, customers: Number(prior.rows[0].n) };
					if (prior.rows[0]) throw new Error("opening balances were already brought in");
					for (const b of input.balances) {
						const known = await q("select account from accounts where label = $1", [b.label]);
						const account = known.rows[0] ? String(known.rows[0].account) : await newAccount(id(scope), b.label);
						await q("insert into opening_balances (company_id, month, account, label, amount, idem_key) values ($1, $2, $3, $4, $5::numeric, $6)", [id(scope), input.month, account, b.label, b.amount, key]);
					}
					return { imported: true, customers: input.balances.length };
				}),
			),

		readPeriod: (scope, month) =>
			tenant(id(scope), async () => {
				const { rows } = await q("select month, status, totals from periods where month = $1", [month]);
				const r = rows[0];
				return r ? { month: String(r.month), status: "closed" as const, totals: r.totals as Record<string, string> } : null;
			}),

		claim: (scope, input) =>
			tenant(id(scope), async () => {
				const inserted = await q(
					"insert into idempotency (company_id, principal_id, operation, idem_key, payload_hash) values ($1, $2, $3, $4, $5) on conflict do nothing returning idem_key",
					[id(scope), input.principalId, input.operation, input.key, input.payloadHash],
				);
				if (inserted.rows.length === 1) return { state: "claimed" as const };
				const { rows } = await q("select payload_hash, record from idempotency where principal_id = $1 and operation = $2 and idem_key = $3", [
					input.principalId,
					input.operation,
					input.key,
				]);
				const existing = rows[0]!;
				if (existing.payload_hash !== input.payloadHash) return { state: "conflict" as const };
				return existing.record ? { state: "done" as const, record: existing.record as ClaimRecord } : { state: "in_flight" as const };
			}),

		finishClaim: (scope, input, record) =>
			tenant(id(scope), async () => {
				await q("update idempotency set record = $4 where principal_id = $1 and operation = $2 and idem_key = $3", [input.principalId, input.operation, input.key, JSON.stringify(record)]);
			}),

		appendAudit: (scope, row) =>
			tenant(id(scope), async () => {
				await q("insert into audit (company_id, at, body) values ($1, $2, $3)", [id(scope), row.at, JSON.stringify(row)]);
			}),

		createProposal: (scope, input) =>
			tenant(id(scope), async () => {
				const proposalId = crypto.randomUUID();
				await q(
					"insert into proposals (company_id, proposal_id, operation, exclusive_over, payload, payload_hash, requested_by, expires_at, status) values ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')",
					[id(scope), proposalId, input.operation, input.exclusiveOver, JSON.stringify(input.payload), input.payloadHash, input.requestedBy, input.expiresAt],
				);
				return { ...input, proposalId, status: "pending" as const };
			}),

		getProposal: (scope, proposalId) =>
			tenant(id(scope), async () => {
				const { rows } = await q("select * from proposals where proposal_id = $1", [proposalId]);
				return rows[0] ? toProposal(rows[0]) : null;
			}),

		transitionProposal: (scope, proposalId, from, to, by) =>
			tenant(id(scope), async () => {
				const { rows } = await q(
					"update proposals set status = $3, decided_by = $4, reason = coalesce($5, reason) where proposal_id = $1 and status = $2 returning proposal_id",
					[proposalId, from, to, by.by, by.reason ?? null],
				);
				return rows.length === 1;
			}),

		findOpenProposal: (scope, operation, exclusiveOver) =>
			tenant(id(scope), async () => {
				const { rows } = await q(
					"select * from proposals where operation = $1 and exclusive_over = $2 and status in ('pending','approved','executing','outcome_unknown') limit 1",
					[operation, exclusiveOver],
				);
				return rows[0] ? toProposal(rows[0]) : null;
			}),

		admin: {
			async migrate() {
				await lock.run(() => sql.exec(migration));
			},
			addMembership: (companyId, userId, role) =>
				tenant(companyId, async () => {
					await q("insert into memberships (company_id, user_id, role) values ($1, $2, $3) on conflict (company_id, user_id) do update set role = excluded.role", [companyId, userId, role]);
				}),
			setRole: (companyId, userId, role) =>
				tenant(companyId, async () => {
					await q("update memberships set role = $2 where user_id = $1", [userId, role]);
				}),
			removeMembership: (companyId, userId) =>
				tenant(companyId, async () => {
					await q("delete from memberships where user_id = $1", [userId]);
				}),
			audit: (companyId) =>
				tenant(companyId, async () => {
					const { rows } = await q("select seq, body from audit order by seq");
					return rows.map((r) => ({ ...(r.body as AuditRow), seq: Number(r.seq) }));
				}),
			entryCount: (companyId) =>
				tenant(companyId, async () => {
					const { rows } = await q("select count(*)::int as n from entries");
					return Number(rows[0]?.n ?? 0);
				}),
			tryRewriteAudit: (companyId) =>
				tenant(companyId, async () => {
					await q("update audit set body = '{}'::jsonb");
				}),
			resolveRestOfMonth: (companyId, month, except) =>
				tenant(companyId, async () => {
					const [y, m] = month.split("-").map(Number) as [number, number];
					const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
					for (let d = 1; d <= last; d++) {
						const day = `${month}-${String(d).padStart(2, "0")}`;
						if (except.includes(day)) continue;
						await q("insert into days (company_id, day, status, idem_key, entry_ids) values ($1, $2, 'no_udhaar', $3, '[]') on conflict do nothing", [companyId, day, `seed-${day}`]);
					}
				}),
			// Test only: simulates a corrupted draft as the database owner, outside the app role.
			tamperStatementClosing: (companyId, statementId, closing) =>
				lock.run(async () => {
					await sql.query("update statements set closing = $3::numeric where company_id = $1 and statement_id = $2", [companyId, statementId, closing]);
				}),
			rawCountAs: (asCompany, table) =>
				tenant(asCompany, async () => {
					const { rows } = await q(`select count(*)::int as n from ${table}`);
					return Number(rows[0]?.n ?? 0);
				}),
			rawInsertEntryAs: (asCompany, rowCompany) =>
				tenant(asCompany, async () => {
					await q(
						"insert into entries (entry_id, company_id, day, account, label, amount, currency, direction, idem_key) values ($1, $2, '2026-12-01', 'X', 'X', 1, 'PKR', 'credit', 'x')",
						[`e-${crypto.randomUUID()}`, rowCompany],
					);
				}),
			failNext: (operation, error) => hooks.failNext(operation, error),
			crashAfterNext: (operation, hang) => hooks.crashAfterNext(operation, hang),
			calls: (operation) => hooks.calls(operation),
		},
	};
	return adapter;
}
