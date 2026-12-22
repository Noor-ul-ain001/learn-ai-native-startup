// Signed, expiring, single-use approval links (spec "Approvals in both faces"). The link names one
// company, one proposal and the one person who may decide it; its HMAC proves it came from us; it
// expires with the proposal (48 hours, the founder's choice to confirm in NOTES.md). Single use is
// enforced by the door: a decided proposal cannot be decided again.
import { hmacHex, sameText } from "./crypto.ts";

export const APPROVAL_TTL_MS = 48 * 60 * 60 * 1000;

export interface ApprovalLinkClaims {
	readonly companyId: string;
	readonly proposalId: string;
	readonly reviewer: string;
	readonly exp: number;
	/** The Durable Object waiting for the answer, so the link reaches the right conversation. */
	readonly conversation?: string;
}

/** What a decision delivers to the parked tool. */
export interface ApprovalSignalValue {
	readonly proposalId: string;
	readonly decision: "approved" | "rejected";
	readonly reason?: string;
	readonly decisionId: string;
}

const SAFE = /^[A-Za-z0-9_:-]+$/;

export async function signApprovalLink(secret: string, claims: ApprovalLinkClaims): Promise<string> {
	const conversation = claims.conversation ?? "-";
	for (const part of [claims.companyId, claims.proposalId, claims.reviewer, conversation]) {
		if (!SAFE.test(part)) throw new Error("approval link claims must be plain identifiers");
	}
	const body = ["la1", claims.companyId, claims.proposalId, claims.reviewer, String(claims.exp), conversation].join(".");
	return `${body}.${await hmacHex(secret, body)}`;
}

/** An expired link still carries its (verified) claims, so the door can record the expiry. */
export type LinkCheck = { ok: true; claims: ApprovalLinkClaims } | { ok: false; reason: "invalid"; claims?: undefined } | { ok: false; reason: "expired"; claims: ApprovalLinkClaims };

export async function verifyApprovalLink(secret: string, link: string, now: number): Promise<LinkCheck> {
	const parts = link.split(".");
	if (parts.length !== 7 || parts[0] !== "la1") return { ok: false, reason: "invalid" };
	const [, companyId, proposalId, reviewer, exp, conversation, signature] = parts as [string, string, string, string, string, string, string];
	const expected = await hmacHex(secret, parts.slice(0, 6).join("."));
	if (!sameText(signature, expected)) return { ok: false, reason: "invalid" };
	const claims = { companyId, proposalId, reviewer, exp: Number(exp), ...(conversation === "-" ? {} : { conversation }) };
	if (!(claims.exp > now)) return { ok: false, reason: "expired", claims };
	return { ok: true, claims };
}

/** Reads where a link points without trusting it: routing only. The door verifies it. */
export function linkConversation(link: string): string | undefined {
	const conversation = link.split(".")[5];
	return conversation && conversation !== "-" ? conversation : undefined;
}
