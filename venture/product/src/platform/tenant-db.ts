// One way to make and use a company table (steps 23 to 30): every table carries company_id under
// FORCED row-level security, and every query runs as the non-owner app role with the company set for
// that one transaction, exactly as the books (native-neon) and the case file do.
import type { SqlClient } from "../dsor/adapters/native-neon.ts";

const APP_ROLE = "ledger_app";
const NAME = /^[a-z_][a-z0-9_]*$/;

/** What the app role may do on a table. Leave out update and delete for an append-only one. */
export type Grants = Record<string, "select" | "select, insert" | "select, insert, update" | "select, insert, delete" | "select, insert, update, delete">;

export function tenantTablesSql(ddl: string, grants: Grants): string {
	const tables = Object.keys(grants);
	for (const t of tables) if (!NAME.test(t)) throw new Error("invalid table name");
	return `
do $$ begin create role ${APP_ROLE} nologin; exception when duplicate_object then null; end $$;
do $$ begin execute format('grant ${APP_ROLE} to %I', current_user); exception when others then null; end $$;
${ddl}
${tables
	.map(
		(t) => `alter table ${t} enable row level security; alter table ${t} force row level security;
drop policy if exists tenant on ${t};
create policy tenant on ${t} using (company_id = current_setting('app.company_id', true)) with check (company_id = current_setting('app.company_id', true));
grant ${grants[t]} on ${t} to ${APP_ROLE};`,
	)
	.join("\n")}
do $$ begin execute format('grant usage on schema %I to ${APP_ROLE}', current_schema()); execute format('grant usage on all sequences in schema %I to ${APP_ROLE}', current_schema()); end $$;
`;
}

export type Query = (text: string, params?: readonly unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export interface TenantDb {
	/** One transaction for one company. The company comes from a resolved tenant, never from input. */
	in<T>(companyId: string, work: (q: Query) => Promise<T>): Promise<T>;
	/** A read across companies as the database owner: reports and relays only, never a customer's request. */
	system<T>(work: (q: Query) => Promise<T>): Promise<T>;
	migrate(sql: string): Promise<void>;
}

export function tenantDb(sql: SqlClient): TenantDb {
	let tail: Promise<unknown> = Promise.resolve();
	// One connection: transactions wait for each other.
	const alone = <T>(work: () => Promise<T>): Promise<T> => {
		const next = tail.then(work, work);
		tail = next.catch(() => undefined);
		return next;
	};
	const q: Query = (text, params = []) => sql.query(text, params);
	return {
		in: (companyId, work) =>
			alone(async () => {
				if (!companyId) throw new Error("a company is required");
				await sql.exec(`begin; set local role ${APP_ROLE};`);
				try {
					await q("select set_config('app.company_id', $1, true)", [companyId]);
					const out = await work(q);
					await sql.exec("commit");
					return out;
				} catch (error) {
					await sql.exec("rollback");
					throw error;
				}
			}),
		system: (work) => alone(() => work(q)),
		migrate: (text) => alone(() => sql.exec(text)),
	};
}
