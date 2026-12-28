// The step 29 part of /api/v1: the tools for a shop's own systems (by API key), and the owner's
// settings for keys, webhooks and workers (signed in). Every tool call goes through the same tool
// layer, role table and door as the worker and the connector: no rule is written a second time here.
import { approvePage } from "../mcp/screens.ts";
import type { Activity } from "../platform/activity-log.ts";
import { KEY_PREFIX, NewKey, type Scope } from "../platform/api-keys.ts";
import { toolParts, type Platform } from "../platform/index.ts";
import { LIMITS } from "../platform/limits.ts";
import type { UsageLog } from "../platform/usage.ts";
import { NewWebhook } from "../platform/webhooks.ts";
import { WORKERS } from "../platform/workers.ts";
import type { Door } from "../dsor/door.ts";
import type { Extractor } from "../extraction.ts";
import { can } from "../roles.ts";
import { asAgent, type Role } from "../tenant.ts";
import type { ResolvedTenant } from "../tenant-module.ts";
import { makeMemo, runTool } from "../tools/runner.ts";
import { API_TOOLS, openApi } from "./openapi.ts";

export interface PlatformApiDeps {
	readonly platform: Platform;
	readonly door: Door;
	readonly now: () => number;
	readonly extractor: Extractor;
	readonly usage?: UsageLog;
	/** A member's role now, in the books' own records. */
	readonly membership: (companyId: string, userId: string) => Promise<Role | null>;
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** `/openapi.json` and `/tools/*`: no signed-in person needed. Null for every other path. */
export async function handleToolApi(request: Request, path: string, deps: PlatformApiDeps): Promise<Response | null> {
	if (path === "/openapi.json" && request.method === "GET") return json(openApi());
	const name = /^\/tools\/([a-z_]{1,40})$/.exec(path)?.[1];
	if (!name) return null;
	if (request.method !== "POST") return json({ error: "use POST" }, 405);
	const key = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
	const holder = key.startsWith(KEY_PREFIX) ? await deps.platform.keys.holder(key) : null;
	if (!holder) return json({ error: "a valid API key is needed" }, 401);
	const { companyId, userId } = holder;
	if (!(await deps.platform.limits.take(companyId, `key:${holder.keyId}`, LIMITS.calls, deps.now()))) return json({ error: "too many calls: wait a minute" }, 429);
	const tool = API_TOOLS.find((t) => t.name === name);
	if (!tool) return json({ error: "no such tool" }, 404);
	if (!holder.scopes.includes(tool.action as Scope) || !can(await deps.membership(companyId, userId), tool.action)) return json({ code: "PERMISSION_DENIED" }, 403);

	const run = await runTool(tool, await request.json().catch(() => null), {
		tenant: asAgent({ companyId, userId, sessionId: `key:${holder.keyId}`, principal: "human" }),
		door: deps.door,
		now: deps.now,
		memo: makeMemo(),
		extractor: deps.extractor,
		approvals: { send: async () => undefined },
		...toolParts(deps.platform),
		...(deps.usage ? { usage: deps.usage } : {}),
	});
	if (run.kind === "parked") return json({ status: "waiting_for_approval", proposalId: run.checkpoint.proposalId, approveAt: approvePage(new URL(request.url).origin, run.checkpoint.proposalId) }, 202);
	return json(run.output, !run.isError ? 200 : run.output.code === "INVALID_INPUT" ? 400 : run.output.code === "TOO_MANY_PAGES" ? 429 : 409);
}

/** The owner's settings. Null for every other path. */
export async function handleSettings(request: Request, path: string, tenant: ResolvedTenant, deps: PlatformApiDeps): Promise<Response | null> {
	const [, area, id] = /^\/(keys|webhooks|workers)(?:\/([A-Za-z0-9-]{1,64}))?$/.exec(path) ?? [];
	if (!area) return null;
	if (!can(tenant.role, "settings")) return json({ error: "your role may not do this" }, 403);
	const { keys, webhooks, crew, activity } = deps.platform;
	const { companyId, userId } = tenant;
	const done = async (what: Activity, subject: string, answer: unknown, status = 200) => {
		await activity.add(companyId, { at: deps.now(), by: userId, what, subject });
		return json(answer, status);
	};
	const body = request.method === "POST" ? await request.json().catch(() => null) : null;
	if (request.method === "GET" && !id) return json({ [area]: await (area === "keys" ? keys : area === "webhooks" ? webhooks : crew).list(companyId) });
	if (area === "keys") {
		if (request.method === "DELETE" && id) return (await keys.revoke(companyId, id, deps.now())) ? done("key_revoked", id, { revoked: true }) : json({ error: "not found" }, 404);
		const input = NewKey.safeParse(body);
		if (request.method === "POST" && !id) {
			if (!input.success) return json({ error: "send a name and scopes: read, propose" }, 400);
			const made = await keys.create(companyId, userId, input.data, deps.now());
			return done("key_created", made.id, { ...made, note: "Copy it now. It is not shown again." }, 201);
		}
	}
	if (area === "webhooks") {
		if (request.method === "DELETE" && id) return (await webhooks.remove(companyId, id)) ? done("webhook_removed", id, { removed: true }) : json({ error: "not found" }, 404);
		const input = NewWebhook.safeParse(body);
		if (request.method === "POST" && !id) {
			if (!input.success) return json({ error: "send an https address on a public name" }, 400);
			const added = await webhooks.add(companyId, userId, input.data.url, deps.now());
			return added ? done("webhook_added", added.id, added, 201) : json({ error: "a shop can have five addresses" }, 409);
		}
	}
	if (area === "workers" && request.method === "POST" && id && WORKERS.some((w) => w.id === id)) {
		const status = (body as { status?: unknown } | null)?.status;
		if (status !== "active" && status !== "suspended" && status !== "retired") return json({ error: "status must be active, suspended or retired" }, 400);
		return (await crew.set(companyId, id, status, userId, deps.now())) ? done("worker_changed", `${id}:${status}`, { id, status }) : json({ error: "a retired worker stays retired" }, 409);
	}
	return json({ error: "not found" }, 404);
}
