// The case file in Postgres (Neon in production): `matters`, an append-only `case_records`, an
// `inbox` of events already handled and an `outbox` of events to send, every table carrying
// company_id under FORCED row-level security, queried as the non-owner app role with the company
// set per transaction (as the DSoR adapter does). Records can be inserted and read, never updated
// or deleted (grants and a trigger). The record, its inbox claim and its outbox events are written
// in one transaction. The relay's read of unsent events across shops is the one system read, done
// as the database owner, of event IDs and payloads only.
import type { SqlClient } from "../dsor/adapters/native-neon.ts";
import { CaseFileError, type CaseRecord, type CaseStore, type Matter, type PendingOutboxEvent } from "./case-file.ts";

const APP_ROLE = "ledger_app";
const TABLES = ["matters", "case_records", "inbox", "outbox"] as const;

export function caseFileSql(schema = "public"): string {
	if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error("invalid schema name");
	return `
do $$ begin create role ${APP_ROLE} nologin; exception when duplicate_object then null; end $$;
do $$ begin execute format('grant ${APP_ROLE} to %I', current_user); exception when others then null; end $$;

create table if not exists matters (company_id text not null, matter_id text not null, kind text not null, period text not null, opened_at bigint not null,
  primary key (company_id, matter_id), check (matter_id like 'company:' || company_id || ':%'));
create table if not exists case_records (seq bigserial primary key, record_id text not null unique, company_id text not null, matter_id text not null,
  kind text not null check (kind in ('episode','claim','decision')), summary text not null,
  origin text not null check (origin in ('observed','confirmed','reported','inferred')), source jsonb not null,
  valid_at bigint not null, recorded_at bigint not null, data jsonb, evidence jsonb, ksor jsonb, supersedes text, idem_key text,
  foreign key (company_id, matter_id) references matters (company_id, matter_id),
  check (kind <> 'decision' or (ksor is not null and jsonb_array_length(ksor) > 0)));
create unique index if not exists case_records_idem on case_records (company_id, matter_id, idem_key) where idem_key is not null;
create unique index if not exists case_records_superseded_once on case_records (company_id, supersedes) where supersedes is not null;
create table if not exists inbox (company_id text not null, consumer text not null, event_id text not null, accepted_at bigint not null, primary key (company_id, consumer, event_id));
create table if not exists outbox (company_id text not null, event_id text not null, type text not null, payload jsonb not null, created_at bigint not null, sent_at bigint,
  primary key (company_id, event_id));
create index if not exists outbox_unsent on outbox (created_at) where sent_at is null;
create index if not exists case_records_matter on case_records (company_id, matter_id, seq);

create or replace function case_records_append_only() returns trigger language plpgsql as $f$ begin
  -- One exception (step 30): an erasure, run by the database owner, may blank what a record said. The app role has no update right at all.
  if tg_op = 'UPDATE' and current_setting('app.erasure', true) = 'on' and new.summary = '[erased]' and new.data is null and new.evidence is null
    and (new.seq, new.record_id, new.company_id, new.matter_id, new.kind, new.origin, new.valid_at, new.recorded_at, new.ksor, new.supersedes, new.idem_key)
      is not distinct from (old.seq, old.record_id, old.company_id, old.matter_id, old.kind, old.origin, old.valid_at, old.recorded_at, old.ksor, old.supersedes, old.idem_key)
  then return new; end if;
  raise exception 'the case file is append-only'; end $f$;
drop trigger if exists case_records_append_only on case_records;
create trigger case_records_append_only before update or delete on case_records for each row execute function case_records_append_only();

${TABLES.map(
	(t) => `alter table ${t} enable row level security; alter table ${t} force row level security;
drop policy if exists tenant on ${t};
create policy tenant on ${t} using (company_id = current_setting('app.company_id', true)) with check (company_id = current_setting('app.company_id', true));`,
).join("\n")}

grant usage on schema ${schema} to ${APP_ROLE};
grant select, insert on matters, case_records, inbox to ${APP_ROLE};
grant select, insert, update on outbox to ${APP_ROLE};
grant usage on all sequences in schema ${schema} to ${APP_ROLE};
`;
}

class Lock {
	#tail: Promise<unknown> = Promise.resolve();
	run<T>(fn: () => Promise<T>): Promise<T> {
		const next = this.#tail.then(fn, fn);
		this.#tail = next.catch(() => undefined);
		return next;
	}
}

const toRecord = (r: Record<string, unknown>): CaseRecord => ({
	recordId: String(r.record_id),
	matterId: String(r.matter_id),
	companyId: String(r.company_id),
	seq: Number(r.seq),
	kind: r.kind as CaseRecord["kind"],
	summary: String(r.summary),
	origin: r.origin as CaseRecord["origin"],
	source: r.source as CaseRecord["source"],
	validAt: Number(r.valid_at),
	recordedAt: Number(r.recorded_at),
	...(r.data ? { data: r.data as Record<string, unknown> } : {}),
	...(r.evidence ? { evidence: r.evidence as string[] } : {}),
	...(r.ksor ? { ksor: r.ksor as string[] } : {}),
	...(r.supersedes ? { supersedes: String(r.supersedes) } : {}),
});

export async function createNeonCaseStore(sql: SqlClient, options: { schema?: string } = {}): Promise<CaseStore & { migrate(): Promise<void> }> {
	const lock = new Lock();
	const migration = caseFileSql(options.schema);
	const q = sql.query.bind(sql);
	const tenant = <T>(companyId: string, fn: () => Promise<T>): Promise<T> =>
		lock.run(async () => {
			await sql.exec(`begin; set local role ${APP_ROLE};`);
			try {
				await q("select set_config('app.company_id', $1, true)", [companyId]);
				const result = await fn();
				await sql.exec("commit");
				return result;
			} catch (error) {
				await sql.exec("rollback");
				throw error;
			}
		});

	return {
		async migrate() {
			await lock.run(() => sql.exec(migration));
		},
		openMatter: (companyId, m: Matter) =>
			tenant(companyId, async () => {
				const { rows } = await q(
					"insert into matters (company_id, matter_id, kind, period, opened_at) values ($1, $2, $3, $4, $5) on conflict do nothing returning matter_id",
					[companyId, m.matterId, m.kind, m.period, m.openedAt],
				);
				return { created: rows.length > 0 };
			}),
		getMatter: (companyId, matterId) =>
			tenant(companyId, async () => {
				const { rows } = await q("select * from matters where matter_id = $1", [matterId]);
				const r = rows[0];
				return r ? { matterId: String(r.matter_id), companyId: String(r.company_id), kind: String(r.kind), period: String(r.period), openedAt: Number(r.opened_at) } : null;
			}),
		append: (companyId, record, options) =>
			tenant(companyId, async () => {
				if (record.companyId !== companyId) throw new CaseFileError("the record belongs to another company");
				if (options.idempotencyKey) {
					const { rows } = await q("select * from case_records where matter_id = $1 and idem_key = $2", [record.matterId, options.idempotencyKey]);
					if (rows[0]) return { record: toRecord(rows[0]), created: false, duplicate: false };
				}
				if (options.accept) {
					const { rows } = await q("insert into inbox (company_id, consumer, event_id, accepted_at) values ($1, $2, $3, $4) on conflict do nothing returning event_id", [
						companyId,
						options.accept.consumer,
						options.accept.eventId,
						record.recordedAt,
					]);
					if (rows.length === 0) return { record: null, created: false, duplicate: true };
				}
				const { rows } = await q(
					`insert into case_records (record_id, company_id, matter_id, kind, summary, origin, source, valid_at, recorded_at, data, evidence, ksor, supersedes, idem_key)
					 values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10::jsonb, $11::jsonb, $12::jsonb, $13, $14) returning *`,
					[
						record.recordId,
						companyId,
						record.matterId,
						record.kind,
						record.summary,
						record.origin,
						JSON.stringify(record.source),
						record.validAt,
						record.recordedAt,
						record.data ? JSON.stringify(record.data) : null,
						record.evidence ? JSON.stringify(record.evidence) : null,
						record.ksor ? JSON.stringify(record.ksor) : null,
						record.supersedes ?? null,
						options.idempotencyKey ?? null,
					],
				);
				for (const e of options.outbox ?? []) {
					await q("insert into outbox (company_id, event_id, type, payload, created_at) values ($1, $2, $3, $4::jsonb, $5) on conflict do nothing", [
						companyId,
						e.eventId,
						e.type,
						JSON.stringify(e.payload),
						record.recordedAt,
					]);
				}
				return { record: toRecord(rows[0]!), created: true, duplicate: false };
			}),
		records: (companyId, matterId) =>
			tenant(companyId, async () => {
				const { rows } = await q("select * from case_records where matter_id = $1 order by seq", [matterId]);
				return rows.map(toRecord);
			}),
		wasAccepted: (companyId, eventId, consumer) =>
			tenant(companyId, async () => {
				const { rows } = await q("select 1 from inbox where consumer = $1 and event_id = $2", [consumer, eventId]);
				return rows.length > 0;
			}),
		acceptOnce: (companyId, eventId, consumer, at) =>
			tenant(companyId, async () => {
				const { rows } = await q("insert into inbox (company_id, consumer, event_id, accepted_at) values ($1, $2, $3, $4) on conflict do nothing returning event_id", [companyId, consumer, eventId, at]);
				return rows.length > 0;
			}),
		// The relay's system read across shops: as the owner role, outbox rows only.
		pendingOutbox: (sentBefore, limit) =>
			lock.run(async () => {
				const { rows } = await q("select company_id, event_id, type, payload, created_at from outbox where sent_at is null or sent_at < $1 order by created_at limit $2", [sentBefore, limit]);
				return rows.map(
					(r): PendingOutboxEvent => ({ companyId: String(r.company_id), eventId: String(r.event_id), type: String(r.type), payload: r.payload as Record<string, unknown>, createdAt: Number(r.created_at) }),
				);
			}),
		markSent: (companyId, eventIds, at) =>
			tenant(companyId, async () => {
				await q("update outbox set sent_at = $1 where event_id = any($2::text[])", [at, eventIds]);
			}),
		tryRewrite: (companyId, recordId) =>
			tenant(companyId, async () => {
				await q("update case_records set summary = 'rewritten' where record_id = $1", [recordId]);
			}),
	};
}
