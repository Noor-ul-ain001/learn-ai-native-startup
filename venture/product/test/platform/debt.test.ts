// Step 28, sprint 1: each of these failed before its fix.
import { describe, expect, it } from "vitest";
import { fetchPhoto, MAX_MEDIA_BYTES } from "../../src/channels/media.ts";
import { pageReader } from "../../src/extraction.ts";
import { pakistanDay, pakistanMonth } from "../../src/pakistan-time.ts";
import { eachAlone } from "../../src/process/each.ts";

describe("sprint 1", () => {
	it("D1: a page photographed after midnight in Pakistan belongs to that day and month", () => {
		const oneAm = Date.parse("2026-12-31T20:00:00Z"); // 1 a.m. on 1 January in Pakistan
		expect(pakistanDay(oneAm)).toBe("2027-01-01");
		expect(pakistanMonth(oneAm)).toBe("2027-01");
	});

	it("D2: without a reader, a page fails; it never comes back as an empty page", async () => {
		await expect(pageReader({ apiKey: "", madeUp: true }).extract({ photoRef: "p", contentType: "image/jpeg", base64: "AAAA" })).rejects.toThrow(/not set up/);
	});

	it("D3: one shop that can't start its close doesn't stop the shops after it", async () => {
		const done: string[] = [];
		const failed: string[] = [];
		const n = await eachAlone(["a", "b", "c"], async (s) => { if (s === "a") throw new Error("no"); done.push(s); }, (s) => failed.push(s));
		expect([done, failed, n]).toEqual([["b", "c"], ["a"], 1]);
	});

	it("D4: a photo that fails to download, or is too big, is refused, and a slow one is given up", async () => {
		const meta = () => Response.json({ url: "https://media.example/1", mime_type: "image/jpeg" });
		const serve = (file: Response): typeof fetch => (async (url: string | URL | Request, init?: RequestInit) => {
			expect(init?.signal).toBeInstanceOf(AbortSignal);
			return String(url).startsWith("https://media.example") ? file : meta();
		}) as typeof fetch;
		await expect(fetchPhoto("https://graph.example", "m", "t", serve(new Response("gone", { status: 404 })))).rejects.toThrow(/404/);
		await expect(fetchPhoto("https://graph.example", "m", "t", serve(new Response(new Uint8Array(MAX_MEDIA_BYTES + 1))))).rejects.toThrow(/too big/);
		expect(await fetchPhoto("https://graph.example", "m", "t", serve(new Response("abc")))).toEqual({ contentType: "image/jpeg", base64: btoa("abc") });
	});
});
