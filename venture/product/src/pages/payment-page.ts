// Where an owner lands after Safepay's page (step 37). Anyone can open this address, so it never says
// that a month is paid: only Safepay's signed message, or its own answer to us, can say that.
export function paymentPage(cancelled: boolean): Response {
	const line = cancelled ? "Nothing was paid. You can open the payment link again whenever you like." : "Thank you. We are waiting for Safepay to confirm it. Your bill in Ledger Desk shows the month as paid once it does.";
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ledger Desk payment</title><style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:0 auto;padding:32px 16px}h1{font-size:1.3rem}</style></head><body><h1>Ledger Desk</h1><p role="status">${line}</p></body></html>`;
	return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-content-type-options": "nosniff" } });
}
