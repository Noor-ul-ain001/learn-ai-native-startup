// Embeddings for tests: each word is hashed to a place in the vector, so texts that share words are
// near each other. No model, no network. It says nothing about how well the real model searches.
import { DIMENSIONS, unit, type Embedder } from "../../src/search/index.ts";

const place = (word: string) => {
	let h = 2166136261;
	for (const c of word) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
	return h % DIMENSIONS;
};
export const wordEmbedder: Embedder = async (texts) =>
	texts.map((t) => {
		const v = Array.from({ length: DIMENSIONS }, () => 0);
		for (const w of t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []) v[place(w)]! += 1;
		return unit(v);
	});
