import { SELF } from "cloudflare:test";
import { expect, it } from "vitest";

// Proves the setup only: tests run inside the Workers runtime.
// The founder's three failure tests for the worker go in their own file (instruction 3).
it("answers /health inside the Workers runtime", async () => {
	const res = await SELF.fetch("https://example.com/health");
	expect(res.status).toBe(200);
	expect(await res.json()).toEqual({ ok: true });
});
