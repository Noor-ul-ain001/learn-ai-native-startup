// Company sign-in (step 47): a larger customer's staff sign in with their own company's identity provider.
// The rule: a person from one company's provider can only ever join that company. Better Auth's plugin adds
// members straight to its table, past the hook that copies the role into the books, so its own adding is
// off and it happens here, through the organization API, on every sign-in.
import { sso } from "@better-auth/sso";
import { APIError } from "better-auth/api";

/** The parts of Better Auth this file uses. */
export interface MemberAdmin {
	readonly $context: Promise<{ adapter: { findMany(q: { model: string; where: { field: string; value: string }[] }): Promise<unknown[]> } }>;
	readonly api: { addMember(o: { body: { userId: string; role: "viewer"; organizationId: string } }): Promise<unknown> };
}

const refuse = (code: string, message: string) => new APIError("FORBIDDEN", { code, message });
const within = (email: string, domain: string) => {
	const at = email.toLowerCase().split("@").at(-1) ?? "";
	return domain.toLowerCase().split(",").map((d) => d.trim()).some((d) => d !== "" && (at === d || at.endsWith(`.${d}`)));
};

export function companySignIn(auth: () => MemberAdmin) {
	return sso({
		// The company proves it owns its email domain (a DNS record) before anyone can sign in through it.
		domainVerification: { enabled: true, tokenPrefix: "ledger-desk" },
		organizationProvisioning: { disabled: true },
		provisionUserOnEveryLogin: true,
		// Throwing here ends the sign-in: the browser gets no session.
		provisionUser: async ({ user, provider }) => {
			const companyId = provider.organizationId;
			if (!companyId) throw refuse("SSO_NO_COMPANY", "This sign-in belongs to no company.");
			if (!within(user.email, provider.domain)) throw refuse("SSO_WRONG_DOMAIN", "This sign-in is for the company's own addresses only.");
			const { adapter } = await auth().$context;
			const member = (await adapter.findMany({ model: "member", where: [{ field: "userId", value: user.id }] })) as { organizationId: string }[];
			// Otherwise one company's provider could open an account that also reaches another company's books.
			if (member.some((m) => m.organizationId !== companyId)) throw refuse("SSO_OTHER_COMPANY", "This person already works in another company here.");
			// The least role. The owner raises it.
			if (!member.length) await auth().api.addMember({ body: { userId: user.id, role: "viewer", organizationId: companyId } });
		},
	});
}
