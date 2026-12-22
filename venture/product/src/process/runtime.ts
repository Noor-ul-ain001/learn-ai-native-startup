// The step 19 process parts as the deployed Worker builds them: the door over the native-neon
// adapter and the case file over Neon (both under forced RLS, as the app role), the coordinator
// Durable Object, and the system reads the Cron and the outbox relay need. Without DATABASE_URL
// (the hermetic test runtime only, TEST_HOOKS on) the books and the case file are in memory.
// Learning code: local, made-up data, never deployed for customers (decision log).
import { Pool, types } from "@neondatabase/serverless";
import { createFakeAdapter } from "../dsor/adapters/fake.ts";
import { createNativeNeonAdapter, type SqlClient } from "../dsor/adapters/native-neon.ts";
import { Door } from "../dsor/door.ts";
import { CaseFile, memoryCaseStore, type CaseStore } from "../ssor/case-file.ts";
import { createNeonCaseStore } from "../ssor/neon-case-store.ts";
import type { MembershipSync } from "../auth.ts";
import { asAgent, type Role, type TenantContext } from "../tenant.ts";
import { workerSecrets } from "../worker/secrets.ts";
import type { CloseDeps } from "./close-process.ts";
import { COORDINATOR_NAME, type Coordinator } from "./coordinator-object.ts";
import type { CoordinatorClient } from "./coordinator.ts";
import { stepConnection } from "./step-connection.ts";

const DATE_OID = 1082;

export interface ProcessRuntime {
	readonly door: Door;
	readonly caseFile: CaseFile;
	readonly store: CaseStore;
	readonly coordinator: CoordinatorClient;
	/** The system read for the Cron: each shop and its owner (one owner per shop in this slice). */
	shopOwners(): Promise<{ companyId: string; ownerUserId: string }[]>;
	/** A member's role in the books' own records (the door's check), for channels that are not the door. */
	membership(companyId: string, userId: string): Promise<Role | null>;
	/** Better Auth's membership changes, copied into the books (src/auth.ts). */
	readonly memberships: MembershipSync;
	/** The system tables' connection (phone links, channel inbox): absent in the hermetic test runtime. */
	readonly sql?: SqlClient;
	/** Releases the database connection; the next use opens a new one. A Workflow calls it after every step. */
	close(): Promise<void>;
}

/**
 * Postgres for one invocation, opened per step: the connection opens on first use and `close()`
 * releases it, so a Workflow releases it after every step and never holds one across a wait.
 */
function connect(url: string): { sql: SqlClient; end: () => Promise<void> } {
	const typeConfig = { getTypeParser: (oid: number, format?: "text" | "binary") => (oid === DATE_OID ? (v: string) => v : types.getTypeParser(oid, format)) };
	const conn = stepConnection(async () => {
		const pool = new Pool({ connectionString: url, max: 1 });
		const client = await pool.connect();
		return {
			async query(text: string, params: readonly unknown[] = []) {
				const r = await client.query({ text, values: params as unknown[], types: typeConfig });
				return { rows: r.rows as Record<string, unknown>[] };
			},
			async release() {
				client.release(true);
				await pool.end();
			},
		};
	});
	return { sql: conn.sql, end: () => conn.release() };
}

/** In-memory books for the hermetic test runtime, kept per isolate like the step 18 worker's. */
let memory: { adapter: ReturnType<typeof createFakeAdapter>; store: CaseStore } | undefined;

export async function processRuntime(env: Env): Promise<ProcessRuntime> {
	const ns = env.Coordinator as unknown as DurableObjectNamespace<Coordinator>;
	const stub = ns.get(ns.idFromName(COORDINATOR_NAME));
	const coordinator: CoordinatorClient = {
		acquire: (i) => stub.acquire(i),
		charge: (i) => stub.charge(i),
		release: (i) => stub.release(i),
	};
	const secrets = workerSecrets(env);
	const url = env.DATABASE_URL as string | undefined;
	if (!url) {
		if ((env.TEST_HOOKS as string) !== "on") throw new Error("DATABASE_URL is not set");
		memory ??= { adapter: createFakeAdapter(), store: memoryCaseStore() };
		const door = new Door({ adapters: { fake: memory.adapter }, settings: { adapterFor: async () => "fake" }, now: () => Date.now(), linkSecret: secrets.link });
		return { door, store: memory.store, caseFile: new CaseFile(memory.store, () => Date.now()), coordinator, shopOwners: async () => [], membership: (c, u) => memory!.adapter.membership({ companyId: c }, u), memberships: syncInto(memory.adapter), close: async () => undefined };
	}
	const { sql, end } = connect(url);
	const adapter = await createNativeNeonAdapter(sql);
	const store = await createNeonCaseStore(sql);
	const door = new Door({ adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => Date.now(), linkSecret: secrets.link });
	return {
		door,
		store,
		caseFile: new CaseFile(store, () => Date.now()),
		coordinator,
		// A system read across shops, as the database owner: company and owner IDs only.
		shopOwners: async () => {
			const { rows } = await sql.query("select company_id, min(user_id) as user_id from memberships where role = 'shop_owner' group by company_id");
			return rows.map((r) => ({ companyId: String(r.company_id), ownerUserId: String(r.user_id) }));
		},
		membership: (c, u) => adapter.membership({ companyId: c }, u),
		memberships: syncInto(adapter),
		sql,
		close: end,
	};
}

function syncInto(adapter: { admin: { addMembership(c: string, u: string, r: Role): Promise<void>; removeMembership(c: string, u: string): Promise<void> } }): MembershipSync {
	return { set: (c, u, r) => adapter.admin.addMembership(c, u, r), remove: (c, u) => adapter.admin.removeMembership(c, u) };
}

/** The close's dependencies inside the Workflow. The worker acts as an agent for the shop's owner. */
export function closeDeps(rt: ProcessRuntime, linkSecret: string, ownerUserId: string): CloseDeps {
	return {
		door: rt.door,
		caseFile: rt.caseFile,
		coordinator: rt.coordinator,
		agent: (companyId): TenantContext => asAgent({ companyId, userId: ownerUserId, sessionId: `workflow:${companyId}`, principal: "human" }),
		owner: async () => ownerUserId,
		linkSecret,
		now: () => Date.now(),
		reviewTimeout: "48 hours",
		daysTimeout: "7 days",
	};
}
