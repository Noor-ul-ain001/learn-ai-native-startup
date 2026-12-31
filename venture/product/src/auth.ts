// Better Auth for Ledger Desk (step 20): email sign-in, and the organization plugin for companies,
// members, the roles owner / reviewer / viewer, and invitations. Its tables live in Neon. Each change
// of membership is copied into the books' `memberships` table, where the governed door re-checks the
// role on every command; a removed member is refused from the next request.
import { mcp } from "@better-auth/mcp";
import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from "better-auth";
import { createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { organization } from "better-auth/plugins/organization";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";
import { roleFromAuth } from "./roles.ts";
import type { MemberAdmin } from "./sso.ts";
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

export interface AuthActivity {
	readonly companyId: string | null;
	/** The person who did it, from their session. */
	readonly by: string;
	readonly what: "sign_in" | "member_added" | "role_changed" | "member_removed";
	readonly subject: string | null;
}
const WATCHED: Record<string, AuthActivity["what"]> = {
	"/sign-in/email": "sign_in",
	"/organization/accept-invitation": "member_added",
	"/organization/update-member-role": "role_changed",
	"/organization/remove-member": "member_removed",
};

export interface AuthConfig {
	/** Company sign-in (src/sso.ts), off unless given. */
	sso?: (auth: () => MemberAdmin) => BetterAuthPlugin;
	database: BetterAuthOptions["database"];
	secret: string;
	baseURL: string;
	memberships: MembershipSync;
	/**
	 * The MCP server's URL (step 21), e.g. https://<worker>/mcp. With it, Better Auth is also the OAuth
	 * provider for MCP clients (Claude, ChatGPT): tokens are signed by the JWT plugin and bound to it.
	 */
	mcpResource?: string;
	/** Writes sign-ins and role changes to the shop's activity log (step 33). `companyId` null: every shop of the person. */
	activity?: (e: AuthActivity) => Promise<void>;
	/** Sends an invitation link. Until there is a mail channel, it only logs that one was made. */
	sendInvitation?: (data: { id: string; organizationId: string; role: string }) => Promise<void>;
}

/** Every table Better Auth and its plugins use, empty: for the in-memory database of the test runtime. */
export function authMemoryTables(): Record<string, Record<string, unknown>[]> {
	const names = ["user", "session", "account", "verification", "organization", "member", "invitation", "jwks", "oauthClient", "oauthClientAssertion", "oauthClientResource", "oauthAccessToken", "oauthRefreshToken", "oauthConsent", "oauthResource", "dpopReplay", "rateLimit"];
	return Object.fromEntries(names.map((n) => [n, []]));
}

export function createAuth(config: AuthConfig) {
	const sync = async (companyId: string, userId: string, authRole: string) => {
		const role = roleFromAuth(authRole);
		if (role) await config.memberships.set(companyId, userId, role);
		else await config.memberships.remove(companyId, userId);
	};
	// Company sign-in adds members through the finished auth object.
	let admin: MemberAdmin | undefined;
	const auth = betterAuth({
		database: config.database,
		secret: config.secret,
		baseURL: config.baseURL,
		emailAndPassword: { enabled: true, minPasswordLength: 12 },
		// Always on (Better Auth turns it on only when NODE_ENV says production, which a Worker doesn't set),
		// counted in the database (a Worker's memory is per isolate), by the address Cloudflare itself sets.
		rateLimit: { enabled: true, storage: "database" },
		advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
		// The JWT plugin's own /token route is off, so a browser session never gets a token signed with
		// the access-token key (Better Auth's oauth-provider docs).
		...(config.mcpResource ? { disabledPaths: ["/token"] } : {}),
		...(config.activity
			? {
					hooks: {
						after: createAuthMiddleware(async (ctx) => {
							const what = WATCHED[ctx.path];
							if (!what || ctx.context.returned instanceof Error) return;
							const session = ctx.context.newSession ?? (await getSessionFromCtx(ctx));
							if (!session) return;
							// Accepting and changing give the member at the top or under `member`.
							const out = (ctx.context.returned ?? {}) as { member?: { userId?: string; organizationId?: string }; userId?: string; organizationId?: string };
							const member = out.member ?? out;
							await config.activity!({ companyId: what === "sign_in" ? null : (member.organizationId ?? null), by: session.user.id, what, subject: what === "sign_in" ? null : (member.userId ?? null) });
						}),
					},
				}
			: {}),
		plugins: [
			...(config.mcpResource
				? [
						jwt({ disableSettingJwtHeader: true }),
						mcp({
							resource: config.mcpResource,
							loginPage: "/sign-in",
							consentPage: "/consent",
							// Claude and ChatGPT register themselves (dynamic client registration). Anyone can
							// register a client, but a client gets no access until a member signs in and consents.
							allowDynamicClientRegistration: true,
							allowUnauthenticatedClientRegistration: true,
							clientRegistrationDefaultApplicationType: "infer",
							// No overlap window for rotated refresh tokens (a stolen one can't be reused).
							refreshTokenReuseInterval: 0,
						}),
					]
				: []),
			...((config.sso ? [config.sso(() => admin!)] : []) as []),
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
	admin = auth as unknown as MemberAdmin;
	return auth;
}

export type LedgerAuth = ReturnType<typeof createAuth>;
