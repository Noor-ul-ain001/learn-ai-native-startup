// `/approve` (step 22): the shell around the shared review component. The script and styles are the
// product's own bundle, inline with a fresh nonce; nothing else may load, and no site may frame it.
import { PAGE_SCRIPT, PAGE_STYLE } from "../screens/generated/review.ts";

export function approvePage(): Response {
	const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Approve · Ledger Desk</title><style nonce="${nonce}">${PAGE_STYLE}</style></head><body><div id="root"></div><noscript>Turn on JavaScript to read and approve this.</noscript><script type="module" nonce="${nonce}">${PAGE_SCRIPT}</script></body></html>`;
	return new Response(html, {
		headers: {
			"content-type": "text/html; charset=utf-8",
			"content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'`,
			"cache-control": "no-store",
			"x-content-type-options": "nosniff",
			"referrer-policy": "no-referrer",
		},
	});
}
