// Who is calling, and for which company: only ever from a verified token, never from tool input,
// a document, a message or the model (academy rail; KSoR rule 19). Until step 20 adds Better Auth,
// the token is an HMAC-signed session for a fixed test company. The role is NOT in the token: the
// door re-checks it in the company's own records on every command.
import { hmacHex, sameText } from "./crypto.ts";

/** Ledger Desk roles in the books. Better Auth's organization roles map onto them (src/auth.ts). */
export type Role = "shop_owner" | "reviewer" | "viewer";

export interface TenantContext {
	readonly companyId: string;
	readonly userId: string;
	readonly sessionId: string;
	/** `human`: the person themselves (a session or a signed link). `agent`: the worker acting for them. */
	readonly principal: "human" | "agent";
}

export class TenantError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "TenantError";
	}
}

interface SessionClaims {
	companyId: string;
	userId: string;
	sessionId: string;
	exp: number;
}

const SAFE = /^[A-Za-z0-9_-]+$/;

export async function signSession(secret: string, claims: SessionClaims): Promise<string> {
	for (const part of [claims.companyId, claims.userId, claims.sessionId]) {
		if (!SAFE.test(part)) throw new TenantError("session claims must be plain identifiers");
	}
	const body = ["ls1", claims.companyId, claims.userId, claims.sessionId, String(claims.exp)].join(".");
	return `${body}.${await hmacHex(secret, body)}`;
}

export async function verifySession(secret: string, token: string, now: number): Promise<TenantContext> {
	const parts = token.split(".");
	if (parts.length !== 6 || parts[0] !== "ls1") throw new TenantError("not a session");
	const [, companyId, userId, sessionId, exp, signature] = parts as [string, string, string, string, string, string];
	const expected = await hmacHex(secret, parts.slice(0, 5).join("."));
	if (!sameText(signature, expected)) throw new TenantError("not a session");
	if (!(Number(exp) > now)) throw new TenantError("session expired");
	return { companyId, userId, sessionId, principal: "human" };
}

/** The worker acting for a verified person: same company and user, but it can never approve. */
export function asAgent(ctx: TenantContext): TenantContext {
	return { ...ctx, principal: "agent" };
}
