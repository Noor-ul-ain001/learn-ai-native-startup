// The two pages of the connector's sign-in (step 21): /sign-in and /consent, where Better Auth's OAuth
// provider sends a person when Claude, ChatGPT or another MCP client asks to connect. Plain HTML and
// one small script with a fresh nonce: no framework, no third-party script, never inside a frame.
// The script only forwards the signed query Better Auth put in the address (`oauth_query`); Better
// Auth checks its signature, so a changed redirect address or client is refused.

const STYLE = `
:root{color-scheme:light dark;--fg:#1b1b1b;--muted:#5c5c5c;--bg:#faf8f4;--card:#fff;--line:#ddd6ca;--accent:#1f5f4a;--bad:#a12a2a}
@media (prefers-color-scheme:dark){:root{--fg:#ece9e3;--muted:#a8a39a;--bg:#161513;--card:#201f1c;--line:#3a3732;--accent:#6cc4a1;--bad:#f08a8a}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:min(26rem,92vw);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:1.75rem}
h1{font-size:1.35rem;margin:0 0 .25rem}p{margin:.5rem 0}.muted{color:var(--muted);font-size:.92rem}
label{display:block;margin:1rem 0 .3rem;font-weight:600}input{width:100%;padding:.65rem .75rem;font:inherit;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit}
button{font:inherit;font-weight:600;padding:.7rem 1rem;border-radius:8px;border:1px solid var(--accent);cursor:pointer}
.primary{background:var(--accent);color:var(--card);width:100%;margin-top:1.25rem}.row{display:flex;gap:.75rem;margin-top:1.25rem}.row button{flex:1}
.secondary{background:transparent;color:var(--fg);border-color:var(--line)}ul{padding-left:1.2rem}#error{color:var(--bad);min-height:1.5em}
button:disabled{opacity:.6;cursor:default}:focus-visible{outline:3px solid var(--accent);outline-offset:2px}`;

function page(title: string, body: string, script: string): Response {
	const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${title} · Ledger Desk</title><style nonce="${nonce}">${STYLE}</style></head><body><main>${body}<p id="error" role="alert" aria-live="polite"></p></main><script nonce="${nonce}">${script}</script></body></html>`;
	return new Response(html, {
		headers: {
			"content-type": "text/html; charset=utf-8",
			"content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
			"cache-control": "no-store",
			"x-content-type-options": "nosniff",
			"referrer-policy": "no-referrer",
		},
	});
}

/** Shared by both scripts: the signed query, a JSON post to Better Auth, and following its redirect. */
const COMMON = `
const oauthQuery = location.search.slice(1);
const error = document.getElementById("error");
async function post(path, body) {
  const res = await fetch("/api/auth" + path, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ ...body, oauth_query: oauthQuery }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || data.error_description || "That did not work. Please try again.");
  // Only Better Auth's own answer decides where to go next.
  if (data.url) { location.assign(data.url); return true; }
  throw new Error("Signed in, but the app did not answer. Go back to the app and connect again.");
}
if (!new URLSearchParams(oauthQuery).has("sig")) { error.textContent = "Open this page from the app you are connecting (Claude, ChatGPT or another)."; }`;

/** Only the approval page may be named as the place to go next, so sign-in can't send anyone elsewhere. */
const safeNext = (next: string | null) => (next && /^\/approve\?p=[A-Za-z0-9-]{1,64}$/.test(next) ? next : null);

export function signInPage(nextParam: string | null = null): Response {
	const next = safeNext(nextParam);
	if (next) return plainSignIn(next);
	return page(
		"Sign in",
		`<h1>Sign in to Ledger Desk</h1><p class="muted">An app wants to connect to your shop's books. Sign in first; you will see what it asks for before anything is shared.</p>
<form id="f" novalidate><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required minlength="12">
<button class="primary" type="submit">Sign in</button></form>`,
		`${COMMON}
document.getElementById("f").addEventListener("submit", async (e) => {
  e.preventDefault(); error.textContent = "";
  const button = e.target.querySelector("button"); button.disabled = true;
  try { await post("/sign-in/email", { email: e.target.email.value.trim(), password: e.target.password.value }); }
  catch (err) { error.textContent = err.message; button.disabled = false; }
});`,
	);
}

/** Signing in to the product's own page (step 22), with no app in between. */
function plainSignIn(next: string): Response {
	return page(
		"Sign in",
		`<h1>Sign in to Ledger Desk</h1><p class="muted">Sign in to see what is waiting for your approval.</p>
<form id="f" novalidate><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required minlength="12">
<button class="primary" type="submit">Sign in</button></form>`,
		`const error = document.getElementById("error");
async function auth(method, path, body) {
  const res = await fetch("/api/auth" + path, { method, credentials: "same-origin", headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && data.message) || "That did not work. Please try again.");
  return data;
}
document.getElementById("f").addEventListener("submit", async (e) => {
  e.preventDefault(); error.textContent = "";
  const button = e.target.querySelector("button"); button.disabled = true;
  try {
    await auth("POST", "/sign-in/email", { email: e.target.email.value.trim(), password: e.target.password.value });
    const shops = await auth("GET", "/organization/list");
    if (!shops || shops.length !== 1) throw new Error("This account has no single shop to open.");
    await auth("POST", "/organization/set-active", { organizationId: shops[0].id });
    location.assign(${JSON.stringify(next)});
  } catch (err) { error.textContent = err.message; button.disabled = false; }
});`,
	);
}

export function consentPage(): Response {
	return page(
		"Allow access",
		`<h1>Allow <span id="app">this app</span>?</h1>
<p>It will be able to use Ledger Desk for your shop, with your role: read the books, and propose changes that you approve by your signed link.</p>
<p><strong>Its answers will include your customers' names and what they owe.</strong> That goes to the company that runs this app, under your own agreement with them.</p>
<ul class="muted"><li>It can never approve a statement or close a month for you.</li><li>It sees only your shop, never another one.</li><li>You can disconnect it at any time.</li></ul>
<p class="muted">Asked for: <span id="scopes">-</span></p>
<div class="row"><button class="secondary" id="deny" type="button">No, don't allow</button><button class="primary" id="allow" type="button">Allow</button></div>`,
		`${COMMON}
const params = new URLSearchParams(oauthQuery);
document.getElementById("scopes").textContent = (params.get("scope") || "").split(" ").filter(Boolean).join(", ") || "-";
const clientId = params.get("client_id");
if (clientId) fetch("/api/auth/oauth2/public-client?client_id=" + encodeURIComponent(clientId), { credentials: "same-origin" })
  .then((r) => (r.ok ? r.json() : null)).then((c) => { if (c && c.client_name) document.getElementById("app").textContent = String(c.client_name).slice(0, 80); }).catch(() => {});
for (const [id, accept] of [["allow", true], ["deny", false]]) {
  document.getElementById(id).addEventListener("click", async (e) => {
    error.textContent = ""; document.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try { await post("/oauth2/consent", { accept }); }
    catch (err) { error.textContent = err.message; document.querySelectorAll("button").forEach((b) => (b.disabled = false)); }
  });
}`,
	);
}
