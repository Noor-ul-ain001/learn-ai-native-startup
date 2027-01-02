// Paddle's sandbox, for trying a payment from start to end (step 37). It is a test only: Paddle has no
// Pakistani rupees, so one US cent stands for one rupee here. That is not an exchange rate, and no shop is
// ever billed this way. Nothing in the running product uses this file (see scripts/payment-trial.ts).
import { z } from "zod";
import type { PayPage } from "./billing.ts";

const HOST = "https://sandbox-api.paddle.com";
const ID = /^txn_[a-z\d]{26}$/;

const Transaction = z.object({
	data: z.object({
		id: z.string().regex(ID),
		status: z.string(),
		details: z.object({ totals: z.object({ total: z.string().regex(/^\d{1,9}$/), currency_code: z.string() }) }),
	}),
});

export class PaddleError extends Error {
	/** Only Paddle's own short code is kept: the rest of its answer could repeat what we sent. */
	constructor(readonly status: number, code: string) {
		super(`Paddle answered ${status} ${code}`.trim());
		this.name = "PaddleError";
	}
}

/** `checkoutPage` is the page that loads Paddle's own checkout for the payment named in its address. */
export function paddleSandbox(apiKey: string, checkoutPage: string, fetcher: typeof fetch = (...a) => fetch(...a)): PayPage {
	if (!apiKey.includes("_sdbx")) throw new Error("This isn't a key of Paddle's sandbox");
	const call = async (method: "GET" | "POST", path: string, body?: unknown) => {
		const r = await fetcher(HOST + path, {
			method,
			headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
			...(body === undefined ? {} : { body: JSON.stringify(body) }),
			signal: AbortSignal.timeout(15_000),
		});
		if (!r.ok) {
			const code = z.object({ error: z.object({ code: z.string().regex(/^[a-z_]{1,80}$/) }) }).safeParse(await r.json().catch(() => null));
			throw new PaddleError(r.status, code.success ? code.data.error.code : "");
		}
		return Transaction.parse(await r.json()).data;
	};
	return {
		async start({ reference, amountPkr }) {
			const price = {
				name: "One closed month (test)",
				description: "Ledger Desk test",
				unit_price: { amount: amountPkr, currency_code: "USD" },
				tax_mode: "internal",
				quantity: { minimum: 1, maximum: 1 },
				product: { name: "Ledger Desk test", tax_category: "standard" },
			};
			const t = await call("POST", "/transactions", { items: [{ quantity: 1, price }], currency_code: "USD", collection_mode: "automatic", custom_data: { reference } });
			if (t.details.totals.currency_code !== "USD" || t.details.totals.total !== amountPkr) throw new Error("Paddle started a payment for another amount");
			return { ref: t.id };
		},
		async url(ref) {
			const page = new URL(checkoutPage);
			page.searchParams.set("_ptxn", ref);
			return page.href;
		},
		async paid(ref) {
			if (!ID.test(ref)) return null;
			const t = await call("GET", `/transactions/${ref}`);
			if (t.id !== ref || (t.status !== "completed" && t.status !== "paid") || t.details.totals.currency_code !== "USD") return null;
			return { ref, currency: "PKR", minorUnits: Number(t.details.totals.total) * 100 };
		},
	};
}
