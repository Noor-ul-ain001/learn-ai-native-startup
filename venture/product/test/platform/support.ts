// The control plane over a fresh local Postgres, beside two made-up companies.
import type { PlatformApiDeps } from "../../src/api/platform.ts";
import { handleApiV1 } from "../../src/api/v1.ts";
import { scriptedExtractor, type Extractor } from "../../src/extraction.ts";
import type { AuthActivity } from "../../src/auth.ts";
import { formatsOnly, privacy } from "../../src/privacy/index.ts";
import { neonSearch } from "../../src/search/index.ts";
import { wordEmbedder } from "../support/embedder.ts";
import { neonPlatform, type PlatformOptions } from "../../src/platform/index.ts";
import { PLATFORM_SCHEMAS } from "../../src/platform/schema.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { preparedClient } from "../support/app.ts";
import { phoneLinksSql } from "../../src/channels/phone-links-neon.ts";
import { twoCompanies, type Person } from "../tenant/support.ts";

export async function controlPlane(extractor: Extractor = scriptedExtractor({ lines: [] }), options: PlatformOptions = {}) {
	const signs: AuthActivity[] = [];
	const t = await twoCompanies(async (e) => void signs.push(e));
	const sql = await preparedClient("platform", async (s) => {
		for (const ddl of [...Object.values(PLATFORM_SCHEMAS), phoneLinksSql]) await s.exec(ddl);
	});
	const db = tenantDb(sql);
	const search = neonSearch(db, privacy(formatsOnly, db, () => t.clock.now), wordEmbedder);
	const platform = neonPlatform(db, `root-${crypto.randomUUID()}`, { search, ...options });
	const deps: PlatformApiDeps = { platform, door: t.door, now: () => t.clock.now, extractor, usage: t.usage, membership: (c, u) => t.adapter.membership({ companyId: c }, u) };
	const call = (path: string, init: RequestInit & { as?: Person } = {}) => handleApiV1(t.request(`/api/v1${path}`, init), { auth: t.auth, door: t.door, now: () => t.clock.now, platform: deps });
	const newKey = async (as: Person, scopes: string[]) => (await (await call("/keys", { method: "POST", as, body: JSON.stringify({ name: "Till", scopes }) })).json()) as { id: string; key: string };
	const withKey = (key: string, tool: string, input: unknown) => call(`/tools/${tool}`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(input) });
	return { t, signs, search, sql, db, platform, call, newKey, withKey };
}
