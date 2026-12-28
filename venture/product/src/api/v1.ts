// The slice's small API (step 20). Every route resolves the tenant once through the tenant module,
// checks the role in code from the one role table, and goes through the governed door. No route
// takes a company ID: a `companyId` in the query, body or a header is ignored.
import { z } from "zod";
import type { LedgerAuth } from "../auth.ts";
import type { Door, DoorResult } from "../dsor/door.ts";
import { handleCompany } from "./company.ts";
import { handleSettings, handleToolApi, type PlatformApiDeps } from "./platform.ts";
import { WorkerRefusal } from "../platform/workers.ts";
import { openProposal } from "../approvals-http.ts";
import { sha256Hex } from "../crypto.ts";
import { parseOpeningCsv } from "../opening-balances.ts";
import { FeedbackInput, holdsContactDetails, type FeedbackStore } from "../platform/feedback.ts";
import { can, type Action } from "../roles.ts";
import { resolveTenant, TenantRefusal, type ResolvedTenant } from "../tenant-module.ts";

export interface ApiDeps {
	auth: LedgerAuth;
	door: Door;
	now: () => number;
	feedback?: FeedbackStore;
	/** Step 29: API keys, webhooks, workers, and the tools for a shop's own systems. */
	platform?: PlatformApiDeps;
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
	const byKey = deps.platform ? await handleToolApi(request, path, deps.platform) : null;
	if (byKey) return byKey;
	let tenant: ResolvedTenant;
	try {
		tenant = await resolveTenant(request, deps.auth);
	} catch (error) {
		if (error instanceof TenantRefusal) return json({ error: error.message }, error.status);
		throw error;
	}
	const allow = (action: Action) => (can(tenant.role, action) ? null : json({ error: "your role may not do this" }, 403));

	if (path === "/me" && request.method === "GET") return json({ userId: tenant.userId, role: tenant.role });

	const settings = deps.platform ? await handleSettings(request, path, tenant, deps.platform) : null;
	if (settings) return settings;
	const company = deps.platform ? await handleCompany(request, path, tenant, deps.platform) : null;
	if (company) return company;

	const month = /^\/months\/([^/]+)(\/statements)?$/.exec(path);
	if (month && request.method === "GET") {
		if (!MONTH.test(month[1]!)) return json({ error: "month must be yyyy-mm" }, 400);
		const refused = allow("read");
		if (refused) return refused;
		return doorResponse(await deps.door.run(tenant, month[2] ? "list_statements" : "read_month", { month: month[1] }));
	}

	// The approval page opened by address: this member's own company's proposal, or 404.
	if (path === "/approvals/open" && request.method === "POST") {
		const body = (await request.json().catch(() => null)) as { proposalId?: unknown } | null;
		return openProposal(deps.door, tenant, body?.proposalId);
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

	// A new shop's existing udhaar: the owner's list, checked whole, then waiting for their approval.
	if (path === "/opening-balances" && request.method === "POST") {
		const refused = allow("approve");
		if (refused) return refused;
		const body = (await request.json().catch(() => null)) as { month?: unknown; csv?: unknown } | null;
		if (typeof body?.month !== "string" || !MONTH.test(body.month) || typeof body.csv !== "string" || body.csv.length > 400_000) return json({ error: "send month (yyyy-mm) and csv" }, 400);
		const list = parseOpeningCsv(body.csv);
		if (!list.ok) return json({ error: "nothing was brought in: correct the list and send all of it again", problems: list.problems.slice(0, 100) }, 422);
		const asked = await deps.door.run(tenant, "import_opening_balances", { month: body.month, balances: list.balances, sourceSha256: await sha256Hex(body.csv) });
		if (asked.status !== "REQUIRE_APPROVAL") return doorResponse(asked);
		return json({ status: "waiting_for_approval", customers: list.balances.length, approveAt: `${url.origin}/approve?p=${encodeURIComponent(asked.proposalId)}` }, 202);
	}

	// Any member may say something is wrong or unclear (step 26).
	if (path === "/feedback" && request.method === "POST" && deps.feedback) {
		const parsed = FeedbackInput.safeParse(await request.json().catch(() => null));
		if (!parsed.success) return json({ error: "send kind (bug, request, praise or confusion) and a short description" }, 400);
		if (holdsContactDetails(parsed.data.description)) return json({ error: "please leave out phone numbers and email addresses, and customers' names" }, 422);
		await deps.feedback.add(tenant.companyId, parsed.data, deps.now());
		return json({ received: true }, 201);
	}

	const close = /^\/close\/([^/]+)$/.exec(path);
	if (close && request.method === "POST") {
		const refused = allow("start_close");
		if (refused) return refused;
		if (!MONTH.test(close[1]!)) return json({ error: "month must be yyyy-mm" }, 400);
		if (!deps.startClose) return json({ error: "the close is not available here" }, 501);
		try {
			return await deps.startClose(tenant, close[1]!);
		} catch (error) {
			if (error instanceof WorkerRefusal) return json({ code: error.code }, 409);
			throw error;
		}
	}

	return json({ error: "not found" }, 404);
}
