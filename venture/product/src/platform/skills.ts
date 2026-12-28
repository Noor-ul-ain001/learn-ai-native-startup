// Skills the connector serves (step 39). Shared ones are code, approved with a release. A shop's own
// skill is made from its settings, is a draft until its owner approves it, and only that shop sees it.
import { skillEntry, SkillsExtension, type Skill } from "@modelcontextprotocol/server/ext/skills";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { servedSkills } from "../skills/shared.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export const ShopSettings = z.object({
	/** Free text here would be instructions for the model, so every setting is a choice or a number. */
	statementDay: z.int().min(1).max(28),
	remindAfterDays: z.int().min(7).max(180),
	language: z.enum(["roman-urdu", "urdu", "english"]),
	creditLimitPkr: z.string().regex(/^\d{1,9}$/).nullable(),
});
export type ShopSettings = z.infer<typeof ShopSettings>;

export const skillsSql = tenantTablesSql(
	`create table if not exists company_skills (company_id text not null, version int not null, settings jsonb not null, status text not null check (status in ('draft','approved','replaced')), made_by text not null, made_at bigint not null, approved_by text, approved_at bigint, primary key (company_id, version));
create table if not exists connect_rules (company_id text not null, role text not null, primary key (company_id, role));`,
	{ company_skills: "select, insert, update", connect_rules: "select, insert, delete" },
);

const LANGUAGE = { "roman-urdu": "Roman Urdu", urdu: "Urdu script", english: "English" } as const;
export const SHOP_SKILL = "this-shops-ways";
export const shopSkill = (s: ShopSettings, version: number) => `---
name: ${SHOP_SKILL}
description: This shop's own settings for udhaar, version ${version}. Use it whenever you talk to this shop's people about statements, reminders or credit.
---

# This shop's ways (version ${version})

- Write to the owner in ${LANGUAGE[s.language]}.
- Statements are prepared on day ${s.statementDay} of the month.
- Tell the owner about udhaar with no payment for ${s.remindAfterDays} days. Only the owner decides whether to remind a customer.
- ${s.creditLimitPkr ? `Tell the owner when a customer owes more than Rs ${s.creditLimitPkr}. Don't refuse the entry: the owner decides.` : "The shop has set no credit limit."}
`;

export interface CompanySkills {
	draft(companyId: string, by: string, settings: ShopSettings, at: number): Promise<number>;
	/** The owner's approval of exactly one version. */
	approve(companyId: string, version: number, by: string, at: number): Promise<boolean>;
	/** The approved version, never a draft. */
	current(companyId: string): Promise<{ version: number; settings: ShopSettings } | null>;
	list(companyId: string): Promise<{ version: number; status: string }[]>;
	/** Which roles may connect an AI app. No rule: every member. The owner always may. */
	connectRoles(companyId: string): Promise<string[]>;
	setConnectRoles(companyId: string, roles: readonly string[]): Promise<void>;
}

export const neonSkills = (db: TenantDb): CompanySkills => ({
	draft: (companyId, by, settings, at) => db.in(companyId, async (q) => Number((await q("insert into company_skills (company_id, version, settings, status, made_by, made_at) select $1, coalesce(max(version), 0) + 1, $2::jsonb, 'draft', $3, $4 from company_skills returning version", [companyId, JSON.stringify(settings), by, at])).rows[0]!.version)),
	approve: (companyId, version, by, at) =>
		db.in(companyId, async (q) => {
			if (!(await q("select 1 from company_skills where version = $1 and status = 'draft' for update", [version])).rows.length) return false;
			await q("update company_skills set status = 'replaced' where status = 'approved'");
			await q("update company_skills set status = 'approved', approved_by = $2, approved_at = $3 where version = $1", [version, by, at]);
			return true;
		}),
	current: (companyId) =>
		db.in(companyId, async (q) => {
			const r = (await q("select version, settings from company_skills where status = 'approved'")).rows[0];
			return r ? { version: Number(r.version), settings: ShopSettings.parse(r.settings) } : null;
		}),
	list: (companyId) => db.in(companyId, async (q) => (await q("select version, status from company_skills order by version desc")).rows.map((r) => ({ version: Number(r.version), status: String(r.status) }))),
	connectRoles: (companyId) => db.in(companyId, async (q) => (await q("select role from connect_rules order by role")).rows.map((r) => String(r.role))),
	setConnectRoles: (companyId, roles) =>
		db.in(companyId, async (q) => {
			await q("delete from connect_rules");
			for (const role of roles) await q("insert into connect_rules (company_id, role) values ($1,$2)", [companyId, role]);
		}),
});

/** Serves the shared skills and this shop's approved one. Built for one signed-in member, one request. */
export function serveSkills(server: McpServer, companyId: string, skills: CompanySkills | undefined, shared: readonly (readonly [string, string])[] = servedSkills()): void {
	const files = async (): Promise<Map<string, { entry: Skill; text: string }>> => {
		const mine = await skills?.current(companyId);
		const all: [string, string][] = [...shared.map(([n, t]) => [n, t] as [string, string]), ...(mine ? [[SHOP_SKILL, shopSkill(mine.settings, mine.version)] as [string, string]] : [])];
		return new Map(await Promise.all(all.map(async ([name, text]) => [`skill://ledger-desk/${name}/SKILL.md`, { entry: await skillEntry(name, { "SKILL.md": text }, { baseUri: "skill://ledger-desk/" }), text }] as const)));
	};
	new SkillsExtension({
		baseUri: "skill://ledger-desk/",
		// Private, and never kept: the list depends on who asks, and an approval takes effect at once.
		cacheHint: { ttlMs: 0, cacheScope: "private" },
		source: {
			list: async () => ({ skills: [...(await files()).values()].map((f) => f.entry) }),
			get: async (uri) => (await files()).get(uri)?.entry,
			read: async (uri) => {
				const f = (await files()).get(uri);
				return f ? { text: f.text, mimeType: "text/markdown" } : undefined;
			},
		},
	}).attach(server);
}
