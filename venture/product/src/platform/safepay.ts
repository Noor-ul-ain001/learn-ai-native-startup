// Safepay's test environment (step 37). The owner pays on Safepay's own page: no card number ever
// reaches this product or a chat. Safepay then tells us with a signed message, or we ask it.
// Only the sandbox's address is here, so no real money can move until a person changes this file.
import { z } from "zod";
import { hmacHex, sameText } from "../crypto.ts";
import type { Billing, PaidReport, PayPage } from "./billing.ts";

const HOST = "https://sandbox.api.getsafepay.com";
const TRACKER = /^track_[A-Za-z0-9-]{8,80}$/;
const MAX_BODY = 64_000;

const Amount = z.object({ currency: z.string(), amount: z.int() });
const Tracker = z.object({ token: z.string().regex(TRACKER), environment: z.literal("sandbox"), purchase_totals: z.object({ quote_amount: Amount }) });
const Started = z.object({ data: z.object({ tracker: Tracker }) });
const Passport = z.object({ data: z.string().min(1) });
const Status = z.object({ data: z.object({ tracker: z.object({ token: z.string(), state: z.string(), purchase_totals: z.object({ quote_amount: Amount }) }) }) });
const Message = z.object({ type: z.string(), merchant_api_key: z.string(), data: z.record(z.string(), z.unknown()) });
const Succeeded = z.object({ tracker: z.string(), state: z.literal("TRACKER_ENDED"), amount: z.int(), currency: z.string() });

export class SafepayError extends Error {
	constructor(readonly status: number) {
		super(`Safepay answered ${status}`);
		this.name = "SafepayError";
	}
}

export function safepay(keys: { publicKey: string; secretKey: string }, fetcher: typeof fetch = (...a) => fetch(...a)): PayPage {
	const call = async (method: "GET" | "POST", path: string, body?: unknown): Promise<unknown> => {
		const r = await fetcher(HOST + path, {
			method,
			headers: { "content-type": "application/json", "x-sfpy-merchant-secret": keys.secretKey },
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
			signal: AbortSignal.timeout(15_000),
		});
		// The answer's text is left out of the error: it could repeat what we sent.
		if (!r.ok) throw new SafepayError(r.status);
		return r.json();
	};
	return {
		async start({ reference, amountPkr }) {
			const amount = Number(BigInt(amountPkr) * 100n);
			const sent = { merchant_api_key: keys.publicKey, intent: "CYBERSOURCE", mode: "payment", entry_mode: "raw", currency: "PKR", amount, metadata: { source: "ledger-desk", order_id: reference }, include_fees: false };
			const { tracker } = Started.parse(await call("POST", "/order/payments/v3/", sent)).data;
			const asked = tracker.purchase_totals.quote_amount;
			if (asked.currency !== "PKR" || asked.amount !== amount) throw new Error("Safepay started a payment for another amount");
			return { ref: tracker.token };
		},
		async url(ref, back) {
			const { data: tbt } = Passport.parse(await call("POST", "/client/passport/v1/token"));
			return `${HOST}/embedded/?${new URLSearchParams({ environment: "sandbox", tracker: ref, tbt, source: "hosted", redirect_url: back.paid, cancel_url: back.cancelled })}`;
		},
		async paid(ref) {
			if (!TRACKER.test(ref)) return null;
			const { tracker } = Status.parse(await call("GET", `/reporter/api/v1/payments/${ref}`)).data;
			if (tracker.token !== ref || tracker.state !== "TRACKER_ENDED") return null;
			return { ref, currency: tracker.purchase_totals.quote_amount.currency, minorUnits: tracker.purchase_totals.quote_amount.amount };
		},
	};
}

/** HMAC-SHA512 over the JSON. Its docs hash the parsed body written again, so that form counts too. */
export async function signedBySafepay(secret: string, raw: string, header: string | null): Promise<boolean> {
	if (!secret || !header) return false;
	const given = header.trim().toLowerCase();
	if (sameText(await hmacHex(secret, raw, "SHA-512"), given)) return true;
	try {
		return sameText(await hmacHex(secret, JSON.stringify(JSON.parse(raw)), "SHA-512"), given);
	} catch {
		return false;
	}
}

/**
 * Safepay's message. It can come twice, and after a failed try on the same payment. The shop and the month
 * come from our own record of the payment, never from the message. A 200 means "don't send this again".
 */
export async function safepayMessage(request: Request, deps: { secret: string; publicKey: string; billing: Pick<Billing, "markPaid">; now: () => number }): Promise<Response> {
	const raw = await request.text();
	if (raw.length > MAX_BODY) return Response.json({ error: "too long" }, { status: 413 });
	if (!(await signedBySafepay(deps.secret, raw, request.headers.get("x-sfpy-signature")))) return Response.json({ error: "bad signature" }, { status: 401 });
	const message = Message.safeParse(JSON.parse(raw));
	if (!message.success || message.data.merchant_api_key !== deps.publicKey) return Response.json({ error: "invalid message" }, { status: 400 });
	const { type, data } = message.data;
	// A failed try changes nothing: the owner can try again. A refund is a person's work, in Safepay's dashboard.
	// Nothing is logged: a new log line needs the founder's yes (test/privacy/logs.test.ts).
	if (type !== "payment.succeeded") return Response.json({ result: "noted" });
	const payment = Succeeded.safeParse(data);
	if (!payment.success) return Response.json({ error: "invalid message" }, { status: 400 });
	const report: PaidReport = { ref: payment.data.tracker, currency: payment.data.currency, minorUnits: payment.data.amount };
	const result = await deps.billing.markPaid(report, deps.now());
	return Response.json({ result });
}
