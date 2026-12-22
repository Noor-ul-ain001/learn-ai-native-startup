// Phone links and the channel inbox in Neon (step 20). These are system tables: a webhook knows only
// the sender's number, so the lookup by number comes before any company is known. They hold no number
// in clear (only an HMAC of it), no message text, and only the company and member a number is linked
// to; every read of the shop's books still goes through the governed door under row-level security.
import type { SqlClient } from "../dsor/adapters/native-neon.ts";
import { sha256Hex } from "../crypto.ts";
import { CODE_TTL_MS, type PhoneLinkStore } from "./whatsapp.ts";

export const phoneLinksSql = `
create table if not exists phone_links (phone_hash text primary key, company_id text not null, user_id text not null, linked_at timestamptz not null default now());
create unique index if not exists phone_links_member on phone_links (company_id, user_id);
create table if not exists phone_link_codes (code_hash text primary key, company_id text not null, user_id text not null, expires_at bigint not null, used boolean not null default false);
create table if not exists channel_inbox (message_id text primary key, received_at timestamptz not null default now());
`;

export function createNeonPhoneLinks(sql: SqlClient): PhoneLinkStore & { migrate(): Promise<void>; claim(messageId: string): Promise<boolean> } {
	return {
		async migrate() {
			await sql.exec(phoneLinksSql);
		},
		async issueCode(companyId, userId, now) {
			const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, "0");
			await sql.query("delete from phone_link_codes where company_id = $1 and user_id = $2", [companyId, userId]);
			await sql.query("insert into phone_link_codes (code_hash, company_id, user_id, expires_at) values ($1, $2, $3, $4) on conflict (code_hash) do nothing", [await sha256Hex(code), companyId, userId, now + CODE_TTL_MS]);
			return code;
		},
		async consume(code, phoneHash, now) {
			// Used once: the update succeeds for one caller only.
			const { rows } = await sql.query("update phone_link_codes set used = true where code_hash = $1 and not used and expires_at > $2 returning company_id, user_id", [await sha256Hex(code), now]);
			const row = rows[0];
			if (!row) return null;
			const member = { companyId: String(row.company_id), userId: String(row.user_id) };
			// One number per member and one member per number: an older link of either is replaced.
			await sql.query("delete from phone_links where (company_id = $1 and user_id = $2) or phone_hash = $3", [member.companyId, member.userId, phoneHash]);
			await sql.query("insert into phone_links (phone_hash, company_id, user_id) values ($1, $2, $3)", [phoneHash, member.companyId, member.userId]);
			return member;
		},
		async lookup(phoneHash) {
			const { rows } = await sql.query("select company_id, user_id from phone_links where phone_hash = $1", [phoneHash]);
			return rows[0] ? { companyId: String(rows[0].company_id), userId: String(rows[0].user_id) } : null;
		},
		async unlink(phoneHash) {
			await sql.query("delete from phone_links where phone_hash = $1", [phoneHash]);
		},
		async claim(messageId) {
			const { rows } = await sql.query("insert into channel_inbox (message_id) values ($1) on conflict do nothing returning message_id", [messageId]);
			return rows.length === 1;
		},
	};
}
