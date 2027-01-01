// Step 32: search quality with the real model's recorded vectors. A change that makes it worse fails here.
// The three numbers are the targets that came with the founder's choice of 0.58 (docs/search.md, 2027-01-01).
import { expect, it } from "vitest";
import { measure, passages, questions, recordedEmbedder } from "../../evals/retrieval-parts.ts";
import { THRESHOLD } from "../../src/search/index.ts";

it("the set covers cited answers, silence and the other shop", () => {
	const count = (a?: string) => questions.filter((q) => q.answer === a).length;
	expect([count(undefined), count("none"), count("other shop")]).toEqual([27, 8, 2]);
	for (const q of questions.filter((x) => x.document)) expect(passages.some((p) => p.document === q.document && p.text.includes(q.contains ?? ""))).toBe(true);
});
it("meets the founder's targets, on the English that a chat model really sent", async () => {
	const m = await measure(recordedEmbedder(), THRESHOLD);
	expect(m.first).toBeGreaterThanOrEqual(21);
	expect(m.found).toBeGreaterThanOrEqual(21);
	expect(m.quiet).toBeGreaterThanOrEqual(7);
});
it("stays silent, rather than guessing, when an app sends the question untranslated", async () => {
	expect((await measure(recordedEmbedder(), THRESHOLD, "typed")).quiet).toBeGreaterThanOrEqual(9);
});
it("stops when a text has no recorded vector, instead of passing on old ones", async () => {
	await expect(recordedEmbedder()(["a text nobody embedded"])).rejects.toThrow("no recorded vector");
});
