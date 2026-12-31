// Proves the shop walls on a deployed copy (step 26), from outside, with two shops it makes up itself.
// It never opens a real shop: it knows only the two it has just created. The founder runs it.
//   node --import tsx scripts/check-walls-live.ts https://<worker>.workers.dev
// Passwords are made at run time and never shown or stored. Nothing is approved, so nothing enters any books.
import { pathToFileURL } from "node:url";

export type Send = (request: Request) => Promise<Response>;
export interface Check { readonly name: string; readonly ok: boolean; readonly got: string }
export interface WallReport { readonly checks: Check[]; readonly shops: string[] }

const MONTH = "2026-12";
interface Owner { readonly cookie: string; readonly shop: string; readonly word: string; proposal: string }

export async function checkWalls(origin: string, send: Send): Promise<WallReport> {
	const run = crypto.randomUUID().slice(0, 8);
	const call = async (path: string, cookie: string, body?: unknown, extra: Record<string, string> = {}) => {
		const res = await send(new Request(`${origin}${path}`, { method: body === undefined ? "GET" : "POST", headers: { origin, ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
		return { status: res.status, text: await res.text(), cookies: (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ") };
	};
	const must = <T extends { status: number }>(what: string, answer: T): T => {
		if (answer.status < 200 || answer.status > 299) throw new Error(`could not prepare the check: ${what} answered ${answer.status}`);
		return answer;
	};
	const shops: string[] = [];
	const open = async (letter: string): Promise<Owner> => {
		const up = must("sign-up", await call("/api/auth/sign-up/email", "", { email: `wall-${letter}-${run}@example.com`, password: `pw-${crypto.randomUUID()}`, name: `Wall Check ${letter}` }));
		const org = must("creating a shop", await call("/api/auth/organization/create", up.cookies, { name: `Wall Check ${letter} ${run}`, slug: `wall-${letter}-${run}` }));
		const shop = (JSON.parse(org.text) as { id: string }).id;
		shops.push(shop);
		must("choosing the shop", await call("/api/auth/organization/set-active", up.cookies, { organizationId: shop }));
		const word = `Canary-${letter}-${run}`;
		// A list that waits for approval: it is stored, readable by its own shop, and in nobody's books.
		const asked = must("sending balances", await call("/api/v1/opening-balances", up.cookies, { month: MONTH, csv: `label,amount\n${word},500` }));
		const proposal = new URL((JSON.parse(asked.text) as { approveAt: string }).approveAt).searchParams.get("p") ?? "";
		return { cookie: up.cookies, shop, word, proposal };
	};
	const a = await open("a");
	const b = await open("b");
	const checks: Check[] = [];
	const check = (name: string, answer: { status: number }, ok: boolean) => checks.push({ name, ok, got: String(answer.status) });

	const none = await call(`/api/v1/months/${MONTH}`, "");
	check("nobody signed in reads nothing", none, none.status === 401);
	for (const [me, other, who] of [[a, b, "A"], [b, a, "B"]] as const) {
		// Without this, a broken page would look like a perfect wall.
		const own = await call("/api/v1/approvals/open", me.cookie, { proposalId: me.proposal });
		check(`shop ${who} opens its own list`, own, own.status === 200 && own.text.includes(me.word));
		const theirs = await call("/api/v1/approvals/open", me.cookie, { proposalId: other.proposal });
		check(`shop ${who} can't open the other's list`, theirs, theirs.status === 404 && !theirs.text.includes(other.word));
		const named = await call(`/api/v1/months/${MONTH}?companyId=${other.shop}`, me.cookie, undefined, { "x-company-id": other.shop, "x-ledger-company": other.shop });
		check(`shop ${who} naming the other shop still gets its own`, named, named.status === 200 && !named.text.includes(other.word) && !named.text.includes(other.shop));
		const members = await call(`/api/auth/organization/get-full-organization?organizationId=${other.shop}`, me.cookie);
		check(`shop ${who} can't list the other's people`, members, members.status >= 400 && members.status < 500);
		const enter = await call("/api/auth/organization/set-active", me.cookie, { organizationId: other.shop });
		check(`shop ${who} can't switch into the other shop`, enter, enter.status >= 400 && enter.status < 500);
	}
	return { checks, shops };
}

async function main(): Promise<void> {
	const origin = (process.argv[2] ?? "").replace(/\/$/, "");
	if (!/^https:\/\/[a-z0-9.-]+$/i.test(origin)) throw new Error("Give the Worker's https address.");
	const { checks, shops } = await checkWalls(origin, (r) => fetch(r, { signal: AbortSignal.timeout(30_000) }));
	for (const c of checks) console.log(`${c.ok ? "ok  " : "FAIL"}  ${c.name} (${c.got})`);
	const failed = checks.filter((c) => !c.ok).length;
	console.log(`\n${checks.length - failed} of ${checks.length} passed on ${origin}.${failed ? " Stop: no real shop until this is fixed." : ""}`);
	console.log(`Two made-up shops to delete with scripts/delete-company.ts: ${shops.join(" ")}`);
	process.exitCode = failed ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
