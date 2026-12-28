// /mcp (step 21): Better Auth checks the access token (signature, issuer, audience = this resource,
// expiry); a missing or bad token gets 401 with a WWW-Authenticate header naming the resource
// metadata, so Claude and ChatGPT start sign-in. Then a stateless MCP handler serves one request for
// the member the token names (createMcpHandler from agents, never the deprecated McpAgent).
import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "agents/mcp/server";
import type { LedgerAuth } from "../auth.ts";
import { LIMITS } from "../platform/limits.ts";
import { TenantRefusal } from "../tenant-module.ts";
import { resolveMcpTenant } from "./caller.ts";
import type { ResolvedTenant } from "../tenant-module.ts";
import type { LongWork } from "./long-work.ts";
import { buildMcpServer, type McpDeps } from "./server.ts";

export interface McpRouteDeps extends Omit<McpDeps, "work"> {
	/** This member's long work (step 23), bound to their company. */
	readonly workFor?: (tenant: ResolvedTenant) => LongWork;
	readonly auth: LedgerAuth;
	/** This server's URL, e.g. https://<worker>/mcp: the audience every token must carry. */
	readonly resource: string;
}

export function handleMcp(request: Request, deps: McpRouteDeps): Promise<Response> {
	const guarded = requireMcpAuth(
		deps.auth,
		async (req, claims) => {
			let tenant;
			try {
				tenant = await resolveMcpTenant(deps.auth, claims);
			} catch (e) {
				if (e instanceof TenantRefusal) return Response.json({ error: e.message }, { status: e.status });
				throw e;
			}
			// The shop's owner decides who may connect an AI app (step 39). The owner is never locked out.
			const allowed = deps.platform ? await deps.platform.skills.connectRoles(tenant.companyId) : [];
			if (allowed.length && tenant.role !== "shop_owner" && !allowed.includes(tenant.role)) return Response.json({ error: "the shop's owner has not allowed your role to connect an AI app" }, { status: 403 });
			if (deps.platform && !(await deps.platform.limits.take(tenant.companyId, `member:${tenant.userId}`, LIMITS.calls, deps.now()))) return Response.json({ error: "too many calls: wait a minute" }, { status: 429, headers: { "retry-after": "60" } });
			const handler = createMcpHandler(() => buildMcpServer(tenant, { ...deps, ...(deps.workFor ? { work: deps.workFor(tenant) } : {}) }), { route: new URL(deps.resource).pathname, corsOptions: false });
			return handler.fetch(req);
		},
		{ resource: deps.resource },
	);
	return guarded(request);
}
