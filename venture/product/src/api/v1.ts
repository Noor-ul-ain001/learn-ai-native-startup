// The slice's small API (step 20). Every route resolves the tenant once through the tenant module,
// checks the role in code from the one role table, and goes through the governed door. No route
// takes a company ID: a `companyId` in the query, body or a header is ignored.
import { z } from "zod";
import type { LedgerAuth } from "../auth.ts";
import type { Door, DoorResult } from "../dsor/door.ts";
import { can, type Action } from "../roles.ts";
import { resolveTenant, TenantRefusal, type ResolvedTenant } from "../tenant-module.ts";

export interface ApiDeps {
	auth: LedgerAuth;
	door: Door;
	now: () => number;
	/** Starts the month's close Workflow for the signed-in owner (the Worker wires it; tests may leave it out). */
	startClose?: (tenant: ResolvedTenant, month: string) => Promise<Response>;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const Approval = z.object({ link: z.string().min(1).max(4096), decision: z.enum(["approve", "reject"]), reason: z.string().max(500).optional() });

const json = (body: unknown, status = 200) => Response.json(body, { status });
const doorResponse = (r: DoorResult) => json(r, r.status === "DENIED" ? (r.code === "PERMISSION_DENIED" ? 403 : 409) : 200);

export async function handleApiV1(request: Request, deps: ApiDeps): Promise<Response> {
	const url = new URL(request.url);
	const path = url.pathname.replace(/^\/api\/v1/, "") || "/";
	let tenant: ResolvedTenant;
	try {
		tenant = await resolveTenant(request, deps.auth);
	} catch (error) {
		if (error instanceof TenantRefusal) return json({ error: error.message }, error.status);
		throw error;
	}
	const allow = (action: Action) => (can(tenant.role, action) ? null : json({ error: "your role may not do this" }, 403));

	if (path === "/me" && request.method === "GET") return json({ userId: tenant.userId, role: tenant.role });

	const month = /^\/months\/([^/]+)(\/statements)?$/.exec(path);
	if (month && request.method === "GET") {
		if (!MONTH.test(month[1]!)) return json({ error: "month must be yyyy-mm" }, 400);
		const refused = allow("read");
		if (refused) return refused;
		return doorResponse(await deps.door.run(tenant, month[2] ? "list_statements" : "read_month", { month: month[1] }));
	}

	if (path === "/approvals" && request.method === "POST") {
		const refused = allow("approve");
		if (refused) return refused;
		const parsed = Approval.safeParse(await request.json().catch(() => null));
		if (!parsed.success) return json({ error: "send link and decision" }, 400);
		// The link names one reviewer of one company; the signed-in person must be exactly that.
		const decided = await deps.door.decideByLink(parsed.data.link, { decision: parsed.data.decision, reason: parsed.data.reason }, tenant);
		if (decided.status === "DENIED" && (decided.code === "INVALID_LINK" || decided.code === "PERMISSION_DENIED")) return json({ error: "this link is not yours to decide" }, 403);
		return doorResponse(decided);
	}

	const close = /^\/close\/([^/]+)$/.exec(path);
	if (close && request.method === "POST") {
		const refused = allow("start_close");
		if (refused) return refused;
		if (!MONTH.test(close[1]!)) return json({ error: "month must be yyyy-mm" }, 400);
		if (!deps.startClose) return json({ error: "the close is not available here" }, 501);
		return deps.startClose(tenant, close[1]!);
	}

	return json({ error: "not found" }, 404);
}
