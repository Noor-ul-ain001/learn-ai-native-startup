// Test wiring for the node project: one shop's door, tools and signed links, on either adapter.
// Synthetic shops, people and pages only ("Shop A", "Customer 01"): no real data, no key, no network.
export { fakePhoto } from "./fake-photo.ts";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import { createFakeAdapter } from "../../src/dsor/adapters/fake.ts";
import { createNativeNeonAdapter, type SqlClient } from "../../src/dsor/adapters/native-neon.ts";
import type { AdapterName, LedgerAdapter } from "../../src/dsor/adapter.ts";
import { Door } from "../../src/dsor/door.ts";
import { scriptedExtractor, type RecordedExtraction } from "../../src/extraction.ts";
import { signSession, verifySession, type TenantContext } from "../../src/tenant.ts";
import { makeMemo, runTool, type ToolContext, type ToolRun } from "../../src/tools/runner.ts";
import { getTool } from "../../src/tools/registry.ts";
import { neonDevClient, useNeonDev } from "./neon-dev.ts";

export const SHOP_A = "company-shop-a";
export const SHOP_B = "company-shop-b";
export const OWNER_A = "user-owner-a";
export const OWNER_B = "user-owner-b";
export const HELPER_A = "user-helper-a"; // a member of shop A without the owner role

// Test-only secrets, built at run time so no secret-shaped string sits in a file.
const SESSION_SECRET = ["session", "test", crypto.randomUUID()].join("-");
const LINK_SECRET = ["links", "test", crypto.randomUUID()].join("-");

export const DEC_1 = Date.parse("2026-12-01T20:00:00Z");
export const HOUR = 60 * 60 * 1000;

/** PGlite with the app role, so forced row-level security applies (the superuser would bypass it). */
/** Starting Postgres takes seconds; copying a started, empty one doesn't. Each caller still gets its own. */
let blank: Promise<PGlite> | undefined;

export async function pgliteClient(): Promise<SqlClient> {
	blank ??= PGlite.create({ extensions: { vector } }) as unknown as Promise<PGlite>;
	return client(await (await blank).clone());
}

const ready = new Map<string, Promise<PGlite>>();
/** The same, with tables already made: `prepare` runs once per test file and name, then its result is copied. */
export async function preparedClient(name: string, prepare: (sql: SqlClient) => Promise<void>): Promise<SqlClient> {
	let template = ready.get(name);
	if (!template) {
		blank ??= PGlite.create({ extensions: { vector } }) as unknown as Promise<PGlite>;
		template = blank.then(async (b) => {
			const db = (await b.clone()) as PGlite;
			await prepare(client(db));
			return db;
		});
		ready.set(name, template);
	}
	return client(await (await template).clone());
}

function client(db: Pick<PGlite, "query" | "exec">): SqlClient {
	return {
		async query(text, params = []) {
			const result = await db.query(text, params as unknown[]);
			return { rows: result.rows as Record<string, unknown>[] };
		},
		async exec(text) {
			await db.exec(text);
		},
	};
}

export async function makeAdapter(name: AdapterName): Promise<LedgerAdapter> {
	if (name === "fake") return createFakeAdapter();
	if (useNeonDev()) {
		// `npm run test:neon`: the same suites on the real Neon dev branch, one throwaway schema each.
		const { client, schema } = await neonDevClient();
		const live = await createNativeNeonAdapter(client, { schema });
		await live.admin.migrate();
		return live;
	}
	const adapter = await createNativeNeonAdapter(await pgliteClient());
	await adapter.admin.migrate();
	return adapter;
}

export interface TestApp {
	adapter: LedgerAdapter;
	door: Door;
	clock: { now: number };
	ownerA: TenantContext;
	ownerB: TenantContext;
	helperA: TenantContext;
	/** The worker acting for owner A: an agent principal, never able to approve. */
	agentA: TenantContext;
	/** Links the approval sender would have sent, newest last. */
	outbox: { to: string; companyId: string; link: string }[];
	tool(name: string, input: unknown, as?: TenantContext, extraction?: RecordedExtraction | "malformed" | "timeout"): Promise<ToolRun>;
	toolContext(as: TenantContext, extraction?: RecordedExtraction | "malformed" | "timeout"): ToolContext;
	session(companyId: string, userId: string): Promise<string>;
	linkSecret: string;
	sessionSecret: string;
}

export async function makeApp(adapterName: AdapterName = "fake"): Promise<TestApp> {
	const adapter = await makeAdapter(adapterName);
	await adapter.admin.addMembership(SHOP_A, OWNER_A, "shop_owner");
	await adapter.admin.addMembership(SHOP_A, HELPER_A, "viewer");
	await adapter.admin.addMembership(SHOP_B, OWNER_B, "shop_owner");
	const clock = { now: DEC_1 };
	const door = new Door({
		adapters: { [adapterName]: adapter },
		// The adapter comes from the company's settings, never from tool input.
		settings: { adapterFor: async () => adapterName },
		now: () => clock.now,
		linkSecret: LINK_SECRET,
	});
	const session = (companyId: string, userId: string) =>
		signSession(SESSION_SECRET, { companyId, userId, sessionId: crypto.randomUUID(), exp: clock.now + 24 * HOUR });
	const verified = async (companyId: string, userId: string, principal: "human" | "agent" = "human") => {
		const ctx = await verifySession(SESSION_SECRET, await session(companyId, userId), clock.now);
		return { ...ctx, principal };
	};
	const outbox: TestApp["outbox"] = [];
	const toolContext = (as: TenantContext, extraction?: RecordedExtraction | "malformed" | "timeout"): ToolContext => ({
		tenant: as,
		door,
		now: () => clock.now,
		memo: makeMemo(),
		extractor: scriptedExtractor(extraction ?? { lines: [] }),
		approvals: {
			async send(to, companyId, link) {
				outbox.push({ to, companyId, link });
			},
		},
	});
	return {
		adapter,
		door,
		clock,
		ownerA: await verified(SHOP_A, OWNER_A),
		ownerB: await verified(SHOP_B, OWNER_B),
		helperA: await verified(SHOP_A, HELPER_A),
		agentA: await verified(SHOP_A, OWNER_A, "agent"),
		outbox,
		toolContext,
		async tool(name, input, as, extraction) {
			const ctx = toolContext(as ?? (await verified(SHOP_A, OWNER_A, "agent")), extraction);
			return runTool(getTool(name), input, ctx);
		},
		session,
		linkSecret: LINK_SECRET,
		sessionSecret: SESSION_SECRET,
	};
}

/** A recorded extraction answer: what the model read on a synthetic page. */
export function page(...lines: RecordedExtraction["lines"]): RecordedExtraction {
	return { lines };
}
