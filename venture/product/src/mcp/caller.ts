// Who is calling /mcp (step 21). The access token names only the user (`sub`); the company and the
// role come from Better Auth's member table, never from the token's other claims, a tool's input or
// the model. The governed door re-checks the role again in the books' own records.
import type { LedgerAuth } from "../auth.ts";
import { roleFromAuth } from "../roles.ts";
import { TenantRefusal, type ResolvedTenant } from "../tenant-module.ts";

export async function resolveMcpTenant(auth: LedgerAuth, claims: { sub?: string; jti?: string }): Promise<ResolvedTenant> {
	if (!claims.sub) throw new TenantRefusal("the token names no user", 401);
	const ctx = await auth.$context;
	const members = await ctx.adapter.findMany<{ organizationId: string; role: string }>({ model: "member", where: [{ field: "userId", value: claims.sub }] });
	if (members.length === 0) throw new TenantRefusal("this user belongs to no company", 403);
	// One company per connector sign-in for now. A member of several shops is refused rather than
	// guessed (choosing a shop at consent is a later decision, see the decision log).
	if (members.length > 1) throw new TenantRefusal("this user belongs to more than one company; the connector serves one", 403);
	const member = members[0]!;
	const role = roleFromAuth(member.role);
	if (!role) throw new TenantRefusal("no role in this company", 403);
	return { companyId: member.organizationId, userId: claims.sub, sessionId: `mcp:${claims.jti ?? crypto.randomUUID()}`, principal: "human", role };
}
