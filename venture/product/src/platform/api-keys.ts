// A shop's own API keys (step 29): made by its owner, shown once, kept only as a hash, limited to the
// scopes chosen, and dead the moment they are revoked. A key acts for the member who made it, so it
// can never do more than they can, and it stops when they leave. No key can approve or close a month.
import { z } from "zod";
import { sha256Hex } from "../crypto.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export const SCOPES = ["read", "propose"] as const;
export type Scope = (typeof SCOPES)[number];
export const NewKey = z.object({ name: z.string().trim().min(1).max(60), scopes: z.array(z.enum(SCOPES)).min(1).max(SCOPES.length) });
export const KEY_PREFIX = "ldk_";

export interface KeyHolder { readonly keyId: string; readonly companyId: string; readonly userId: string; readonly scopes: readonly Scope[] }
export interface KeyInfo { readonly id: string; readonly name: string; readonly scopes: readonly Scope[]; readonly createdAt: number; readonly revokedAt: number | null }

export const apiKeysSql = tenantTablesSql(
	`create table if not exists api_keys (company_id text not null, key_id text not null, key_hash text not null unique, name text not null, scopes jsonb not null, created_by text not null, created_at bigint not null, revoked_at bigint, primary key (company_id, key_id));`,
	{ api_keys: "select, insert, update" },
);

export interface ApiKeys {
	/** The key itself is in this answer only. */
	create(companyId: string, userId: string, input: z.infer<typeof NewKey>, now: number): Promise<{ id: string; key: string }>;
	list(companyId: string): Promise<KeyInfo[]>;
	revoke(companyId: string, keyId: string, now: number): Promise<boolean>;
	/** Who holds this key. The company comes from the key's own row, never from the request. */
	holder(key: string): Promise<KeyHolder | null>;
}

export const neonApiKeys = (db: TenantDb): ApiKeys => ({
	async create(companyId, userId, input, now) {
		const id = crypto.randomUUID();
		const key = KEY_PREFIX + [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
		const hash = await sha256Hex(key);
		await db.in(companyId, (q) => q("insert into api_keys (company_id, key_id, key_hash, name, scopes, created_by, created_at) values ($1,$2,$3,$4,$5::jsonb,$6,$7)", [companyId, id, hash, input.name, JSON.stringify([...new Set(input.scopes)]), userId, now]));
		return { id, key };
	},
	list: (companyId) =>
		db.in(companyId, async (q) => (await q("select * from api_keys order by created_at")).rows.map((r) => ({ id: String(r.key_id), name: String(r.name), scopes: r.scopes as Scope[], createdAt: Number(r.created_at), revokedAt: r.revoked_at === null ? null : Number(r.revoked_at) }))),
	revoke: (companyId, keyId, now) => db.in(companyId, async (q) => (await q("update api_keys set revoked_at = $2 where key_id = $1 and revoked_at is null returning key_id", [keyId, now])).rows.length === 1),
	async holder(key) {
		if (!key.startsWith(KEY_PREFIX) || key.length !== KEY_PREFIX.length + 64) return null;
		const hash = await sha256Hex(key);
		return db.system(async (q) => {
			const r = (await q("select company_id, key_id, created_by, scopes from api_keys where key_hash = $1 and revoked_at is null", [hash])).rows[0];
			return r ? { keyId: String(r.key_id), companyId: String(r.company_id), userId: String(r.created_by), scopes: r.scopes as Scope[] } : null;
		});
	},
});
