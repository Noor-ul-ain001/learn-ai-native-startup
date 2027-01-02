// What a shop's owner sees and sets for the shop (steps 32, 33, 37, 39, 43 and 44): documents, the
// activity log, access reviews, the bill, the shop's own skill, who may connect, and lessons. Owners only.
import { z } from "zod";
import type { Activity } from "../platform/activity-log.ts";
import type { Platform } from "../platform/index.ts";
import { ShopSettings } from "../platform/skills.ts";
import { PrivacyRefusal } from "../privacy/index.ts";
import { can, ROLE_TABLE } from "../roles.ts";
import { MAX_DOCUMENT_CHARS } from "../search/index.ts";
import type { ResolvedTenant } from "../tenant-module.ts";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const notFound = () => json({ error: "not found" }, 404);
const Document = z.object({ name: z.string().trim().min(1).max(120), text: z.string().trim().min(1).max(MAX_DOCUMENT_CHARS) });
const Dispute = z.object({ reason: z.string().trim().min(3).max(500) });
const Connect = z.object({ roles: z.array(z.enum(["shop_owner", "reviewer", "viewer"])).max(3) });
const Version = z.object({ version: z.int().positive() });
const Decision = z.object({ decision: z.enum(["approve", "reject"]) });
const MONTH = "(\\d{4}-(?:0[1-9]|1[0-2]))";

/** Null for every other path. */
export async function handleCompany(request: Request, path: string, tenant: ResolvedTenant, deps: { platform: Platform; now: () => number }): Promise<Response | null> {
	if (!/^\/(documents|audit|access-reviews|billing|skill|connect|lessons)(\/|$)/.test(path)) return null;
	if (!can(tenant.role, "settings")) return json({ error: "your role may not do this" }, 403);
	const p = deps.platform;
	const { companyId, userId } = tenant;
	const now = deps.now();
	const body: unknown = request.method === "POST" ? await request.json().catch(() => null) : null;
	const on = (method: string, pattern: string) => (request.method === method ? new RegExp(`^${pattern}$`).exec(path) : null);
	const done = async (what: Activity, subject: string | null, answer: unknown, status = 200) => {
		await p.activity.add(companyId, { at: now, by: userId, what, subject });
		return json(answer, status);
	};
	let m: RegExpExecArray | null;

	if (path.startsWith("/documents")) {
		if (!p.search) return json({ code: "SEARCH_NOT_SET_UP", error: "searching documents is not set up here yet" }, 501);
		if (on("GET", "/documents")) return json({ documents: await p.search.list(companyId) });
		if (on("POST", "/documents")) {
			const input = Document.safeParse(body);
			if (!input.success) return json({ error: `send a name and up to ${MAX_DOCUMENT_CHARS} characters of text` }, 400);
			try {
				const added = await p.search.add(companyId, userId, input.data, now);
				return added.added ? await done("document_added", added.documentId, added, 201) : json(added);
			} catch (error) {
				if (error instanceof PrivacyRefusal) return json({ code: error.code, error: "the document could not be checked for personal details, so nothing was stored" }, 503);
				throw error;
			}
		}
		if ((m = on("DELETE", "/documents/([0-9a-f]{24})"))) return (await p.search.remove(companyId, m[1]!)) ? done("document_removed", m[1]!, { removed: true }) : notFound();
	}
	if (on("GET", "/audit")) return json({ activity: await p.activity.list(companyId) });
	if (on("GET", "/access-reviews")) return json({ reviews: await p.activity.reviews(companyId) });
	if ((m = on("POST", `/access-reviews/${MONTH}`))) return (await p.activity.confirmReview(companyId, m[1]!, userId, now)) ? done("access_review_confirmed", m[1]!, { confirmed: true }) : notFound();

	if (on("GET", "/billing")) return json(await p.billing.invoice(companyId));
	if ((m = on("POST", `/billing/${MONTH}/pay`))) {
		if (!p.payPage) return json({ code: "PAYING_NOT_SET_UP", error: "paying online is not set up here yet" }, 501);
		const origin = new URL(request.url).origin;
		const link = await p.billing.payLink(companyId, m[1]!, p.payPage, { paid: `${origin}/payment`, cancelled: `${origin}/payment?cancelled=1` }, now);
		return "url" in link ? json(link) : link.refused === "NO_CHARGE" ? notFound() : json({ code: link.refused }, 409);
	}
	if ((m = on("POST", `/billing/${MONTH}/check`))) {
		if (!p.payPage) return json({ code: "PAYING_NOT_SET_UP", error: "paying online is not set up here yet" }, 501);
		return json({ paid: await p.billing.checkPaid(companyId, m[1]!, p.payPage, now) });
	}
	if ((m = on("POST", `/billing/${MONTH}/dispute`))) {
		const input = Dispute.safeParse(body);
		if (!input.success) return json({ error: "send a reason" }, 400);
		return (await p.billing.dispute(companyId, m[1]!, userId, input.data.reason, now)) ? json({ status: "held", note: "We don't send this charge while we look at it." }, 201) : notFound();
	}

	if (on("GET", "/skill")) return json({ versions: await p.skills.list(companyId), current: await p.skills.current(companyId) });
	if (on("POST", "/skill")) {
		const input = ShopSettings.safeParse(body);
		return input.success ? done("skill_changed", "draft", { version: await p.skills.draft(companyId, userId, input.data, now), status: "draft" }, 201) : json({ error: "send statementDay, remindAfterDays, language and creditLimitPkr" }, 400);
	}
	if (on("POST", "/skill/approve")) {
		const input = Version.safeParse(body);
		if (!input.success) return json({ error: "send the version you read" }, 400);
		return (await p.skills.approve(companyId, input.data.version, userId, now)) ? done("skill_changed", `approved:${input.data.version}`, { approved: input.data.version }) : notFound();
	}
	if (on("GET", "/connect")) return json({ roles: await p.skills.connectRoles(companyId), note: "An empty list means every member may connect an AI app. The owner always may." });
	if (on("POST", "/connect")) {
		const input = Connect.safeParse(body);
		if (!input.success) return json({ error: `send roles from: ${ROLE_TABLE.read.join(", ")}` }, 400);
		await p.skills.setConnectRoles(companyId, [...new Set(input.data.roles)]);
		return done("role_changed", `connect:${input.data.roles.join("+") || "everyone"}`, { roles: input.data.roles });
	}

	if (on("GET", "/lessons")) return json({ lessons: await p.learning.candidates(companyId), results: await p.learning.report(companyId) });
	if ((m = on("POST", "/lessons/([0-9a-f-]{36})"))) {
		const input = Decision.safeParse(body);
		if (!input.success) return json({ error: "decision must be approve or reject" }, 400);
		const waiting = (await p.learning.candidates(companyId)).some((c) => c.id === m![1] && c.state === "gated");
		if (!waiting) return notFound();
		const made = await p.learning.decide(companyId, m[1]!, input.data.decision === "approve", userId, now);
		return done("administrator_action", `lesson:${input.data.decision}`, { decision: input.data.decision, ...made });
	}
	if (on("POST", "/lessons/roll-back")) return done("administrator_action", "lesson:roll-back", { release: await p.learning.rollBack(companyId, now) });
	return notFound();
}
