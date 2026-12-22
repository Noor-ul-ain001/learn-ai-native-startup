// Better Auth for Ledger Desk (step 20): email sign-in, and the organization plugin for companies,
// members, the roles owner / reviewer / viewer, and invitations. Its tables live in Neon. Each change
// of membership is copied into the books' `memberships` table, where the governed door re-checks the
// role on every command; a removed member is refused from the next request.
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { organization } from "better-auth/plugins/organization";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";
import { roleFromAuth } from "./roles.ts";
import type { Role } from "./tenant.ts";

const ac = createAccessControl(defaultStatements);
export const authRoles = {
	owner: ac.newRole({ organization: ["update", "delete"], member: ["create", "update", "delete"], invitation: ["create", "cancel"] }),
	reviewer: ac.newRole({}),
	viewer: ac.newRole({}),
};

export interface MembershipSync {
	set(companyId: string, userId: string, role: Role): Promise<void>;
	remove(companyId: string, userId: string): Promise<void>;
}

export interface AuthConfig {
	database: BetterAuthOptions["database"];
	secret: string;
	baseURL: string;
	memberships: MembershipSync;
	/** Sends an invitation link. Until there is a mail channel, it only logs that one was made. */
	sendInvitation?: (data: { id: string; organizationId: string; role: string }) => Promise<void>;
}

export function createAuth(config: AuthConfig) {
	const sync = async (companyId: string, userId: string, authRole: string) => {
		const role = roleFromAuth(authRole);
		if (role) await config.memberships.set(companyId, userId, role);
		else await config.memberships.remove(companyId, userId);
	};
	return betterAuth({
		database: config.database,
		secret: config.secret,
		baseURL: config.baseURL,
		emailAndPassword: { enabled: true, minPasswordLength: 12 },
		plugins: [
			organization({
				ac,
				roles: authRoles,
				creatorRole: "owner",
				sendInvitationEmail: async (data) => {
					await (config.sendInvitation ?? (async (d) => console.log(JSON.stringify({ event: "invitation_created", id: d.id }))))({
						id: data.id,
						organizationId: data.organization.id,
						role: String(data.role),
					});
				},
				organizationHooks: {
					afterCreateOrganization: async ({ organization: org, member }) => sync(org.id, member.userId, String(member.role)),
					afterAddMember: async ({ organization: org, member }) => sync(org.id, member.userId, String(member.role)),
					afterAcceptInvitation: async ({ organization: org, member }) => sync(org.id, member.userId, String(member.role)),
					afterUpdateMemberRole: async ({ organization: org, member }) => sync(org.id, member.userId, String(member.role)),
					afterRemoveMember: async ({ organization: org, member }) => config.memberships.remove(org.id, member.userId),
				},
			}),
		],
	});
}

export type LedgerAuth = ReturnType<typeof createAuth>;
