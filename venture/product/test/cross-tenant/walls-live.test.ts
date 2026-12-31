// Step 26: the check the founder runs on a deployed copy, run here on the same routes with real Better
// Auth. The second test breaks the wall on purpose: a check that can't fail proves nothing.
import { expect, it } from "vitest";
import { checkWalls, type Send } from "../../scripts/check-walls-live.ts";
import { handleApiV1 } from "../../src/api/v1.ts";
import { BASE, twoCompanies } from "../tenant/support.ts";

async function copy(): Promise<Send> {
	const t = await twoCompanies();
	return (r) => (new URL(r.url).pathname.startsWith("/api/auth/") ? t.auth.handler(r) : handleApiV1(r, { auth: t.auth, door: t.door, now: () => t.clock.now }));
}

it("passes where the walls stand", async () => {
	const { checks, shops } = await checkWalls(BASE, await copy());
	expect(checks.filter((c) => !c.ok)).toEqual([]);
	expect(checks).toHaveLength(11);
	expect(new Set(shops).size).toBe(2);
});

it("fails when one shop is answered as the other", async () => {
	const send = await copy();
	let first = "";
	const { checks } = await checkWalls(BASE, async (r) => {
		const mine = r.headers.get("cookie");
		first ||= mine ?? "";
		if (!mine || !new URL(r.url).pathname.endsWith("/approvals/open")) return send(r);
		const headers = new Headers(r.headers);
		headers.set("cookie", first);
		return send(new Request(r.url, { method: r.method, headers, body: await r.text() }));
	});
	expect(checks.filter((c) => !c.ok).map((c) => c.name)).toContain("shop B can't open the other's list");
});
