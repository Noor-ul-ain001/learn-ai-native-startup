// The status page (step 35). It checks the database when it is opened and shows the last notes by hand.
// It runs on the same Worker, so it can't tell anyone when the whole Worker is down.
export interface Incident { readonly day: string; readonly what: string; readonly state: "open" | "fixed" }
/** Written by a person during an incident (docs/runbook.md), newest first. No shop is ever named. */
export const INCIDENTS: readonly Incident[] = [];

const safe = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export async function statusPage(books: () => Promise<unknown>, incidents = INCIDENTS): Promise<Response> {
	const up = await books().then(() => true, () => false);
	const open = incidents.some((i) => i.state === "open");
	const line = !up ? "Your books can't be reached just now. Nothing is lost: please keep your paper page and try again later." : open ? "Working, with a known problem below." : "Working.";
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="60"><title>Ledger Desk status</title><style>:root{color-scheme:light dark}body{font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:0 auto;padding:32px 16px}h1{font-size:1.3rem}li{margin:8px 0}</style></head><body><h1>Ledger Desk status</h1><p role="status"><strong>${line}</strong></p>${incidents.length ? `<h2>Recent problems</h2><ul>${incidents.map((i) => `<li>${safe(i.day)}: ${safe(i.what)} (${i.state})</li>`).join("")}</ul>` : "<p>No problems reported.</p>"}</body></html>`;
	return new Response(html, { status: up ? 200 : 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "x-content-type-options": "nosniff" } });
}
