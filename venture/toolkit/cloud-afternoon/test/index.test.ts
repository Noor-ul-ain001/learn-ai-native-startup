import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

const call = (path: string) => exports.default.fetch(`https://example.com${path}`);

it("answers /hello", async () => {
	const response = await call("/hello");
	expect(response.status).toBe(200);
	expect(await response.text()).toBe("Hello from ledger-desk-toolkit");
});

it("keeps each company's counter apart", async () => {
	// Synthetic company ids, never real businesses.
	expect(await (await call("/count/shop-a")).json()).toEqual({ company: "shop-a", count: 1 });
	expect(await (await call("/count/shop-a")).json()).toEqual({ company: "shop-a", count: 2 });
	expect(await (await call("/count/shop-b")).json()).toEqual({ company: "shop-b", count: 1 });
	expect(await (await call("/count/shop-a")).json()).toEqual({ company: "shop-a", count: 3 });
});

it("refuses a company id it doesn't accept", async () => {
	const response = await call("/count/Shop%20A");
	expect(response.status).toBe(400);
});

it("returns 404 for an unknown route", async () => {
	const response = await call("/nothing-here");
	expect(response.status).toBe(404);
});
