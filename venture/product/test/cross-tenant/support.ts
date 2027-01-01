// Two made-up shops with something in every Postgres table, written through the product's own code, plus
// Better Auth's real tables. Shop B also holds a secret word that must never reach shop A.
import { PostgresAdapter, PostgresIntrospector, PostgresQueryCompiler, type DatabaseConnection, type Dialect, type Kysely } from "kysely";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "../../src/auth.ts";
import { createNeonPhoneLinks, phoneLinksSql } from "../../src/channels/phone-links-neon.ts";
import { createNativeNeonAdapter, type SqlClient } from "../../src/dsor/adapters/native-neon.ts";
import { Door } from "../../src/dsor/door.ts";
import { buildDayCheck } from "../../src/extraction.ts";
import type { Atomically } from "../../src/platform/deletion.ts";
import { neonFeedback } from "../../src/platform/feedback.ts";
import { neonEventFeed } from "../../src/mcp/events.ts";
import { neonPlatform } from "../../src/platform/index.ts";
import { LEAVING_DAYS, copyGiven, copyOf } from "../../src/platform/leaving.ts";
import { PLATFORM_SCHEMAS } from "../../src/platform/schema.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { neonUsage, settledToUsage } from "../../src/platform/usage.ts";
import { CaseFile } from "../../src/ssor/case-file.ts";
import { createNeonCaseStore } from "../../src/ssor/neon-case-store.ts";
import { asAgent } from "../../src/tenant.ts";
import { formatsOnly, privacy } from "../../src/privacy/index.ts";
import { neonSearch } from "../../src/search/index.ts";
import { wordEmbedder } from "../support/embedder.ts";
import { preparedClient } from "../support/app.ts";
import { fakePhoto } from "../support/fake-photo.ts";

export const MONTH = "2026-12";
export const NOW = Date.parse("2027-01-02T10:00:00Z");
export const A = "shop-a";
export const B = "shop-b";
/** A customer label that only shop B uses, and the one shop A uses. */
export const WORD: Record<string, string> = { [A]: "Customer-of-A", [B]: "CANARY-of-B" };

async function authTables(sql: SqlClient): Promise<void> {
	const connection: DatabaseConnection = {
		executeQuery: async (q) => ({ rows: (await sql.query(q.sql, q.parameters)).rows as never[] }),
		async *streamQuery() {
			throw new Error("not used");
		},
	};
	const dialect: Dialect = {
		createDriver: () => ({ init: async () => {}, acquireConnection: async () => connection, beginTransaction: async () => {}, commitTransaction: async () => {}, rollbackTransaction: async () => {}, releaseConnection: async () => {}, destroy: async () => {} }),
		createQueryCompiler: () => new PostgresQueryCompiler(),
		createAdapter: () => new PostgresAdapter(),
		createIntrospector: (db: Kysely<unknown>) => new PostgresIntrospector(db),
	};
	const auth = createAuth({ database: { dialect, type: "postgres" } as never, secret: `s-${crypto.randomUUID()}${crypto.randomUUID()}`, baseURL: "https://ledger.test", mcpResource: "https://ledger.test/mcp", memberships: { set: async () => {}, remove: async () => {} } });
	const { runMigrations } = await getMigrations(auth.options);
	await runMigrations();
}

export async function fullShops() {
	const sql = await preparedClient("full", async (s) => {
		for (const ddl of [...Object.values(PLATFORM_SCHEMAS), phoneLinksSql]) await s.exec(ddl);
		await authTables(s);
	});
	const db = tenantDb(sql);
	const adapter = await createNativeNeonAdapter(sql);
	const usage = neonUsage(db);
	const clock = { now: NOW };
	const door = new Door({ settled: settledToUsage(usage, () => clock.now), adapters: { "native-neon": adapter }, settings: { adapterFor: async () => "native-neon" }, now: () => clock.now, linkSecret: crypto.randomUUID() + crypto.randomUUID() });
	const caseFile = new CaseFile(await createNeonCaseStore(sql), () => clock.now);
	const filter = privacy(formatsOnly, db, () => clock.now);
	const search = neonSearch(db, filter, wordEmbedder);
	const platform = neonPlatform(db, `root-${crypto.randomUUID()}`, { search });
	const phones = createNeonPhoneLinks(sql);
	const feed = neonEventFeed(db);

	const atomically: Atomically = async (work) => {
		await sql.exec("begin");
		try {
			const out = [];
			for (const w of work) out.push(await sql.query(w.sql, w.params ?? []));
			await sql.exec("commit");
			return out;
		} catch (error) {
			await sql.exec("rollback");
			throw error;
		}
	};

	for (const shop of [A, B]) {
		const user = `owner-of-${shop}`;
		const human = { companyId: shop, userId: user, sessionId: "s", principal: "human" as const };
		const agent = asAgent(human);
		const label = WORD[shop]!;
		await sql.query(`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, 'Owner', $2, false, now(), now())`, [user, `${shop}@example.com`]);
		await sql.query(`insert into "organization" (id, name, slug, "createdAt") values ($1, $1, $1, now())`, [shop]);
		await sql.query(`insert into "member" (id, "organizationId", "userId", role, "createdAt") values ($1, $2, $3, 'owner', now())`, [`m-${shop}`, shop, user]);
		await sql.query(`insert into "session" (id, "userId", token, "expiresAt", "createdAt", "updatedAt", "activeOrganizationId") values ($1, $2, $1, now(), now(), now(), $3)`, [`s-${shop}`, user, shop]);
		await adapter.admin.addMembership(shop, user, "shop_owner");

		const agree = async (operation: string, input: unknown) => {
			const asked = await door.run(agent, operation as never, input as never);
			if (asked.status !== "REQUIRE_APPROVAL") throw new Error(`${operation}: ${JSON.stringify(asked)}`);
			await door.decide(human, { proposalId: asked.proposalId, payloadHash: asked.payloadHash, decision: "approve" });
			const done = await door.execute(agent, asked.proposalId);
			if (done.status !== "COMMITTED") throw new Error(`${operation}: ${JSON.stringify(done)}`);
		};
		const ok = async (operation: string, input: unknown) => {
			const done = await door.run(agent, operation as never, input as never);
			if (done.status !== "COMMITTED") throw new Error(`${operation}: ${JSON.stringify(done)}`);
		};
		const day = `${MONTH}-01`;
		const photo = fakePhoto(`${label}-page`);
		await agree("import_opening_balances", { month: MONTH, balances: [{ label, amount: "900" }], sourceSha256: "a".repeat(64) });
		await ok("store_page_photo", { day, sha256: photo.sha256, contentType: photo.contentType, bytes: photo.base64 });
		await ok("save_day_check", buildDayCheck(day, `org:${shop}:pages/x`, { lines: [{ line: 1, customer: label, amount: "500", direction: "credit", confidence: "sure" }] }));
		await agree("post_confirmed_day", { day, entries: [{ account: "C01", label, amount: { amount: "500", currency: "PKR" }, direction: "credit", sourceLine: 1 }] });
		await adapter.saveStatementDraft({ companyId: shop }, { month: MONTH, account: "C01", label, opening: "900", credits: "500", payments: "0", closing: "1400", entryIds: [] });
		await adapter.closeMonth({ companyId: shop }, { month: MONTH, totals: { C01: "1400" } }, `close-${shop}`);
		await sql.query("insert into holds (company_id, hold_id, idem_key, kind, subject, reason, detail) values ($1, 'h', 'h', 'day', $2, $2, null)", [shop, label]);
		await sql.query("insert into assignments (company_id, idem_key, conversation, started_at) values ($1, 'a', 'c', 1)", [shop]);

		const matter = `company:${shop}:close:${MONTH}`;
		await caseFile.open(shop, matter, "monthly_close", MONTH);
		await caseFile.append(shop, matter, { kind: "episode", summary: `The owner said ${label} pays on Friday`, validAt: NOW, source: { kind: "person", userId: user, role: "shop_owner" }, data: { note: label } });
		await sql.query("insert into inbox (company_id, consumer, event_id, accepted_at) values ($1, 'c', 'e', 1)", [shop]);
		await sql.query("insert into outbox (company_id, event_id, type, payload, created_at) values ($1, 'e', 'close.waiting_for_you', $2::jsonb, 1)", [shop, JSON.stringify({ month: MONTH })]);
		await feed.append(shop, { eventId: `e-${shop}`, name: "close.waiting_for_you", at: NOW, data: { month: MONTH, waitingFor: "days" } });
		await neonFeedback(db).add(shop, { kind: "confusion", description: `${label} ka sawal` }, NOW);
		await usage.record(shop, { job: `page:${day}`, kind: "page_read", key: "read", at: NOW });
		await platform.crew.set(shop, "page-reader", "active", user, NOW);
		await platform.limits.take(shop, "pages", { max: 5, windowMs: 1 }, NOW);
		await platform.webhooks.add(shop, user, `https://${shop}.example.com/hook`, NOW);
		await platform.webhooks.enqueue(shop, { id: `e-${shop}`, type: "close.ready", at: NOW, data: { month: MONTH } });
		await search.add(shop, user, { name: "policy.md", text: `# Udhaar policy\n\n${label} pays on the 5th.` }, NOW);
		await filter.maskAndRestore(shop, "job", "chat_turn", "Call 0300-0000000", async (t) => t);
		await platform.activity.add(shop, { at: NOW, by: user, what: "export", subject: null });
		await platform.activity.startReview(shop, MONTH, NOW);
		await platform.billing.setPlan(shop, "active", null, NOW);
		await usage.record(shop, { job: `close:${MONTH}`, kind: "close_ended", key: `closed:${MONTH}`, at: NOW, outcome: "accepted" });
		await platform.billing.chargeClosedMonth(shop, MONTH, NOW);
		await platform.billing.dispute(shop, MONTH, user, `${label} says no`, NOW);
		await platform.skills.approve(shop, await platform.skills.draft(shop, user, { statementDay: 1, remindAfterDays: 30, language: "english", creditLimitPkr: null }, NOW), user, NOW);
		await platform.skills.setConnectRoles(shop, ["reviewer"]);
		// Pages with the same mistake: enough for a lesson, held-out pages included.
		for (let i = 0; i < 20; i++) await platform.learning.record(shop, { proposalId: `p${i}`, job: `page:x${i}`, correlationId: "c", at: NOW, readAt: NOW, costUsd: 0, lines: [{ field: "amount", read: "50", confirmed: "500" }] });
		await platform.learning.dream(shop, NOW);
		await platform.learning.decide(shop, (await platform.learning.candidates(shop))[0]!.id, true, user, NOW);
		// Both have had their copy for 90 days. leaving.test.ts tests the wait itself.
		await copyGiven(atomically, shop, (await copyOf(atomically, shop)).fingerprint, NOW - LEAVING_DAYS * 86_400_000);
		await phones.mayTry(`phone-of-${shop}`, NOW);
		await phones.consume(await phones.issueCode(shop, user, NOW), `phone-of-${shop}`, NOW);
	}
	const keys = { [A]: (await platform.keys.create(A, `owner-of-${A}`, { name: "Till", scopes: ["read"] }, NOW)).key, [B]: (await platform.keys.create(B, `owner-of-${B}`, { name: "Till", scopes: ["read"] }, NOW)).key };

	/** Every table of the schema that has a company column. */
	const companyTables = async () => (await sql.query("select table_name from information_schema.columns where table_schema = 'public' and column_name = 'company_id' order by 1")).rows.map((r) => String(r.table_name));
	/** Which tables hold this word anywhere in a row. */
	const holding = async (word: string) => {
		const found: string[] = [];
		for (const { table_name: t } of (await sql.query("select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1")).rows) {
			if (Number((await sql.query(`select count(*)::int as n from "${String(t)}" x where x::text like '%' || $1 || '%'`, [word])).rows[0]!.n) > 0) found.push(String(t));
		}
		return found;
	};
	return { sql, db, door, filter, search, adapter, usage, platform, phones, caseFile, feed, keys, atomically, companyTables, holding };
}
