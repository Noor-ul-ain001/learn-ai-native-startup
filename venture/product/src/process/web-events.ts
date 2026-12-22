// Web events (book lesson 34.3): a payments provider tells us a customer paid (simulated in this
// slice). The signature is checked before anything is read, each shop has its own signing secret
// (derived from one root secret and the company), and an event is accepted once by its ID. The
// company comes from the shop whose secret signed the event, never from the event's body.
// A reported payment is recorded in the case file for the owner; it is never posted to the books
// (KSoR rule 18: the worker records only what the owner reported and confirmed).
import { z } from "zod";
import { hmacHex, sameText } from "../crypto.ts";
import { pkr } from "../money.ts";
import type { CaseFile } from "../ssor/case-file.ts";
import { closeId } from "./close-process.ts";

const MAX_AGE_MS = 5 * 60_000;

/** Each shop's own webhook secret, derived so one leaked shop secret signs for no other shop. */
export function companyWebhookSecret(rootSecret: string, companyId: string): Promise<string> {
	return hmacHex(rootSecret, `webhook:${companyId}`);
}

/** What a provider sends in the `x-ledger-signature` header: `t=<ms>,v1=<hex hmac of "t.body">`. */
export async function signWebEvent(rootSecret: string, companyId: string, body: string, t: number): Promise<string> {
	const secret = await companyWebhookSecret(rootSecret, companyId);
	return `t=${t},v1=${await hmacHex(secret, `${t}.${body}`)}`;
}

export type Verified = { ok: true } | { ok: false; reason: "missing_signature" | "bad_signature" | "too_old" };

export async function verifyWebEvent(rootSecret: string, companyId: string, body: string, header: string | null, now: number): Promise<Verified> {
	const parts = Object.fromEntries((header ?? "").split(",").map((p) => p.split("=", 2) as [string, string]));
	const t = Number(parts.t);
	if (!header || !parts.v1 || !Number.isFinite(t)) return { ok: false, reason: "missing_signature" };
	const secret = await companyWebhookSecret(rootSecret, companyId);
	if (!sameText(await hmacHex(secret, `${t}.${body}`), parts.v1)) return { ok: false, reason: "bad_signature" };
	if (Math.abs(now - t) > MAX_AGE_MS) return { ok: false, reason: "too_old" };
	return { ok: true };
}

export const PaymentEvent = z.object({
	eventId: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
	type: z.literal("payment.received"),
	amount: z.string().max(20),
	currency: z.literal("PKR"),
	reference: z.string().max(120),
	occurredAt: z.iso.datetime(),
});

/** Records a reported payment once, with its outbox event, in one transaction. */
export async function acceptPaymentEvent(deps: { caseFile: CaseFile }, companyId: string, raw: unknown): Promise<{ accepted: boolean; duplicate: boolean }> {
	const event = PaymentEvent.parse(raw);
	const amount = pkr(event.amount); // exact rupees or a refusal (rule 12)
	const at = Date.parse(event.occurredAt);
	const month = event.occurredAt.slice(0, 7);
	const matterId = closeId(companyId, month);
	await deps.caseFile.open(companyId, matterId, "monthly_close", month);
	const { duplicate } = await deps.caseFile.appendOnce(
		companyId,
		matterId,
		{ eventId: event.eventId, consumer: "payments-webhook" },
		{
			kind: "episode",
			summary: `The payments provider reported Rs ${amount.amount} received (${event.reference}). Not posted: the owner confirms it first (rule 18).`,
			validAt: at,
			source: { kind: "system", system: "payments-provider" },
			data: { event: "payment_reported", eventId: event.eventId, amount: { amount: amount.amount, currency: "PKR" }, reference: event.reference },
		},
		[{ eventId: `payment-reported:${event.eventId}`, type: "payment_reported", payload: { matterId, eventId: event.eventId } }],
	);
	return { accepted: !duplicate, duplicate };
}
