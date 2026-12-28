// Webhooks (step 29): tells a shop's own system that a close is ready for approval. The message holds
// the month and an event ID: no customer, no amount. It is signed, tried again until it is accepted or
// has failed six times, and always carries the same event ID, so the receiver can act on it once.
import { z } from "zod";
import { hmacHex } from "../crypto.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export const WEBHOOK_EVENTS = ["close.ready"] as const;
const MAX_ATTEMPTS = 6;
const MAX_ENDPOINTS = 5;
/** 1 minute, then 5, 30, 2 hours, 12 hours. */
const WAITS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000, 12 * 60 * 60_000];

/** An https address on a public name: no address by number, no login in it, no other port. */
export function safeAddress(text: string): boolean {
	let url: URL;
	try {
		url = new URL(text);
	} catch {
		return false;
	}
	const host = url.hostname.toLowerCase().replace(/\.$/, "");
	return url.protocol === "https:" && !url.username && !url.password && !url.port && /\.[a-z][a-z0-9-]*$/.test(host) && !/(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/.test(host);
}
export const NewWebhook = z.object({ url: z.string().max(500).refine(safeAddress, "an https address on a public name") });

export const webhooksSql = tenantTablesSql(
	`create table if not exists webhooks (company_id text not null, webhook_id text not null, url text not null, created_by text not null, created_at bigint not null, primary key (company_id, webhook_id));
create table if not exists webhook_deliveries (company_id text not null, webhook_id text not null, event_id text not null, body text not null, attempts int not null default 0, next_at bigint, delivered_at bigint, last_status text, at bigint not null default 0, primary key (company_id, webhook_id, event_id));
alter table webhook_deliveries add column if not exists at bigint not null default 0;
create index if not exists webhook_due on webhook_deliveries (next_at) where next_at is not null;`,
	{ webhooks: "select, insert, delete", webhook_deliveries: "select, insert, update, delete" },
);

export interface Webhooks {
	/** The signing secret is worked out from the root secret, never stored. Null once the shop has five. */
	add(companyId: string, userId: string, url: string, now: number): Promise<{ id: string; secret: string } | null>;
	list(companyId: string): Promise<{ id: string; url: string }[]>;
	remove(companyId: string, id: string): Promise<boolean>;
	/** Puts one event in line for each of the shop's addresses, once. */
	enqueue(companyId: string, event: { id: string; type: (typeof WEBHOOK_EVENTS)[number]; at: number; data: { month: string } }): Promise<void>;
	/** Sends what is due. Returns how many were accepted. */
	deliverDue(now: number, send?: typeof fetch): Promise<number>;
}

export const signingSecret = (root: string, companyId: string, id: string) => hmacHex(root, `outgoing-webhook:${companyId}:${id}`);
export const signatureOf = async (secret: string, at: number, body: string) => `t=${at},v1=${await hmacHex(secret, `${at}.${body}`)}`;

export const neonWebhooks = (db: TenantDb, rootSecret: string): Webhooks => ({
	async add(companyId, userId, url, now) {
		if (!safeAddress(url)) throw new Error("not a safe address");
		const id = crypto.randomUUID();
		const added = await db.in(companyId, async (q) => (await q("insert into webhooks (company_id, webhook_id, url, created_by, created_at) select $1,$2,$3,$4,$5 where (select count(*) from webhooks) < $6 returning webhook_id", [companyId, id, url, userId, now, MAX_ENDPOINTS])).rows.length === 1);
		return added ? { id, secret: await signingSecret(rootSecret, companyId, id) } : null;
	},
	list: (companyId) => db.in(companyId, async (q) => (await q("select webhook_id, url from webhooks order by created_at")).rows.map((r) => ({ id: String(r.webhook_id), url: String(r.url) }))),
	remove: (companyId, id) =>
		db.in(companyId, async (q) => {
			await q("delete from webhook_deliveries where webhook_id = $1", [id]);
			return (await q("delete from webhooks where webhook_id = $1 returning webhook_id", [id])).rows.length === 1;
		}),
	enqueue: (companyId, event) =>
		db.in(companyId, async (q) => void (await q("insert into webhook_deliveries (company_id, webhook_id, event_id, body, next_at, at) select company_id, webhook_id, $1, $2, $3, $3 from webhooks on conflict do nothing", [event.id, JSON.stringify(event), event.at]))),
	async deliverDue(now, send = fetch) {
		// Taken for two minutes first, so two sweeps at once don't both send it.
		const due = await db.system(async (q) => (await q(
			`update webhook_deliveries d set next_at = $1::bigint + 120000 from webhooks w
			 where w.company_id = d.company_id and w.webhook_id = d.webhook_id and (d.company_id, d.webhook_id, d.event_id) in
			   (select company_id, webhook_id, event_id from webhook_deliveries where next_at <= $1 order by next_at limit 25 for update skip locked)
			 returning d.company_id, d.webhook_id, d.event_id, d.body, d.attempts, w.url`, [now])).rows);
		let accepted = 0;
		for (const r of due) {
			const companyId = String(r.company_id);
			const body = String(r.body);
			let status = "no_answer";
			try {
				const res = await send(String(r.url), {
					method: "POST",
					redirect: "manual",
					signal: AbortSignal.timeout(10_000),
					headers: { "content-type": "application/json", "ledger-event-id": String(r.event_id), "ledger-signature": await signatureOf(await signingSecret(rootSecret, companyId, String(r.webhook_id)), now, body) },
					body,
				});
				status = String(res.status);
			} catch {
				// Tried again below.
			}
			const ok = /^2\d\d$/.test(status);
			if (ok) accepted++;
			const attempts = Number(r.attempts) + 1;
			const next = ok || attempts >= MAX_ATTEMPTS ? null : now + WAITS_MS[attempts - 1]!;
			await db.in(companyId, (q) => q("update webhook_deliveries set attempts = $3, next_at = $4, delivered_at = $5, last_status = $6 where webhook_id = $1 and event_id = $2", [r.webhook_id, r.event_id, attempts, next, ok ? now : null, status]));
		}
		return accepted;
	},
});
