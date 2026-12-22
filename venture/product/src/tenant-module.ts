// The tenant module (step 20): the one place that works out who is calling, for which company and
// in which role. Once per request: the Better Auth session gives the user and the active company;
// membership and role are then re-checked in the database (Better Auth's member table), so a member
// removed a second ago is refused. Nothing a caller sends (body, header, URL, document, message)
// can name the company. The governed door re-checks the role again in the books' own records, and
// the native-neon adapter sets the company on every transaction with set_config('app.company_id').
import type { LedgerAuth } from "./auth.ts";
import { roleFromAuth } from "./roles.ts";
import { TenantError, type Role, type TenantContext } from "./tenant.ts";

export interface ResolvedTenant extends TenantContext {
	readonly role: Role;
}

export class TenantRefusal extends TenantError {
	constructor(
		message: string,
		readonly status: 401 | 403,
	) {
		super(message);
	}
}

export async function resolveTenant(request: Request, auth: LedgerAuth): Promise<ResolvedTenant> {
	const headers = new Headers({ cookie: request.headers.get("cookie") ?? "" });
	const authorization = request.headers.get("authorization");
	if (authorization) headers.set("authorization", authorization);
	const session = await auth.api.getSession({ headers });
	if (!session) throw new TenantRefusal("sign in first", 401);
	const companyId = (session.session as { activeOrganizationId?: string | null }).activeOrganizationId;
	if (!companyId) throw new TenantRefusal("choose a company first", 403);
	// Re-checked in the database on every request, never taken from the session's cache.
	const member = await auth.api.getActiveMember({ headers }).catch(() => null);
	if (!member || member.organizationId !== companyId || member.userId !== session.user.id) throw new TenantRefusal("not a member of this company", 403);
	const role = roleFromAuth(String(member.role));
	if (!role) throw new TenantRefusal("no role in this company", 403);
	return { companyId, userId: session.user.id, sessionId: session.session.id, principal: "human", role };
}
