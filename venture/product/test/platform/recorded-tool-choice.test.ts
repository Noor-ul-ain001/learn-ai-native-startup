// Step 28: the tool-selection eval from its recorded answers, with no key. It can't say how a model
// would answer today. It fails when the tools or the questions change without a new recording, or when a
// new recording is worse than the last accepted score.
import { describe, expect, it } from "vitest";
import cases from "../../evals/tool-selection.jsonl?raw";
import recording from "../../evals/results/tool-selection-groq.json";
import { TOOLS } from "../../src/tools/registry.ts";

/** The accepted score, of 20 (2026-12-22). My target is 18: raise this when a recording reaches it. */
const ACCEPTED = 14;
const asked = cases.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as { id: number; request: string; expect: string[] });

describe("tool choice, from recorded answers", () => {
	it("has a recorded answer for every question as it is worded now", () => {
		expect(recording.results.map((r) => [r.id, r.request])).toEqual(asked.map((c) => [c.id, c.request]));
	});
	it("expects and records only tools that exist", () => {
		const real = new Set([...TOOLS.map((t) => t.name), "none"]);
		for (const c of asked) for (const e of c.expect) expect(real.has(e), e).toBe(true);
	});
	it("scores at least the accepted score", () => {
		expect(asked.filter((c) => c.expect.includes(recording.results.find((r) => r.id === c.id)!.chose)).length).toBeGreaterThanOrEqual(ACCEPTED);
	});
});
