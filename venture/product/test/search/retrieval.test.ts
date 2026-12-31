// Step 32: search quality with the real model's recorded vectors. A change that makes it worse fails here.
// These are floors, today's scores, not the targets: the targets are the founder's (docs/search.md).
import { expect, it } from "vitest";
import { measure, passages, questions, recordedEmbedder } from "../../evals/retrieval-parts.ts";
import { THRESHOLD } from "../../src/search/index.ts";

it("the set covers cited answers, silence and the other shop", () => {
	const count = (a?: string) => questions.filter((q) => q.answer === a).length;
	expect([count(undefined), count("none"), count("other shop")]).toEqual([24, 6, 2]);
	for (const q of questions.filter((x) => x.document)) expect(passages.some((p) => p.document === q.document && p.text.includes(q.contains ?? ""))).toBe(true);
});
it("doesn't get worse", async () => {
	const m = await measure(recordedEmbedder(), THRESHOLD);
	expect(m.first).toBeGreaterThanOrEqual(10);
	expect(m.found).toBeGreaterThanOrEqual(11);
	expect(m.quiet).toBeGreaterThanOrEqual(3);
});
it("stops when a text has no recorded vector, instead of passing on old ones", async () => {
	await expect(recordedEmbedder()(["a text nobody embedded"])).rejects.toThrow("no recorded vector");
});
