// The pieces that the live measurement and the CI check share (step 32).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import texts from "../src/ksor/admitted-texts.json" with { type: "json" };
import { passagesOf, rulePassages, scoreOf, wordShare, type Embedder } from "../src/search/index.ts";

/** `sent` is what a chat model really sent to the tool for this question (evals/retrieval-sent.ts). */
export interface Question { readonly id: number; readonly question: string; readonly sent?: string | null; readonly document?: string; readonly contains?: string; readonly answer?: "none" | "other shop" }
export const questions = readFileSync(join(import.meta.dirname, "retrieval.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Question);
export const documents = JSON.parse(readFileSync(join(import.meta.dirname, "retrieval/documents.json"), "utf8")) as Record<"a" | "b", { name: string; text: string }[]>;
export const rules = texts;
const vectorsFile = join(import.meta.dirname, "retrieval/vectors.json");

/** Everything shop A's search could answer from, as search stores it. */
export const passages = [
	...documents.a.flatMap((d) => passagesOf(d.text).map((p) => ({ document: d.name, text: p.text }))),
	...rules.flatMap((d) => rulePassages(d.text).map((p) => ({ document: d.path, text: `${d.title}\n${p.text}` }))),
];
export const others = documents.b.flatMap((d) => passagesOf(d.text).map((p) => p.text));

/** One byte for each value: small enough to keep in Git, and far finer than the scores need. */
export const pack = (v: readonly number[]) => Buffer.from(Int8Array.from(v, (x) => Math.round(Math.max(-1, Math.min(1, x * 4)) * 127)).buffer).toString("base64");
const unpack = (s: string) => {
	const v = [...new Int8Array(new Uint8Array(Buffer.from(s, "base64")).buffer)];
	const length = Math.hypot(...v) || 1;
	return v.map((x) => x / length);
};
export function recordedEmbedder(): Embedder {
	const kept = JSON.parse(readFileSync(vectorsFile, "utf8")) as { vectors: Record<string, string> };
	return async (list) =>
		list.map((t) => {
			const v = kept.vectors[t];
			if (!v) throw new Error(`no recorded vector: a text changed, so run evals/retrieval.ts again (${t.slice(0, 40)})`);
			return unpack(v);
		});
}

export const right = (q: Question, hit: { document: string; text: string } | undefined) => hit !== undefined && hit.document === q.document && hit.text.includes(q.contains ?? "");

/** "sent": the question as the app puts it, in English. "typed": the person's own words, if an app ignores the instruction. */
export async function measure(embed: Embedder, threshold: number, as: "sent" | "typed" = "sent") {
	const text = (q: Question) => (as === "sent" ? q.sent : undefined) ?? q.question;
	const places = await embed(passages.map((p) => p.text));
	const asked = await embed(questions.map(text));
	const rows = questions.map((q, i) => {
		const hits = passages
			.map((p, n) => ({ ...p, score: scoreOf(places[n]!.reduce((s, x, k) => s + x * asked[i]![k]!, 0), wordShare(text(q), p.text)) }))
			.filter((h) => h.score >= threshold)
			.sort((a, b) => b.score - a.score)
			.slice(0, 4);
		return { q, hits, first: right(q, hits[0]), found: hits.some((h) => right(q, h)) };
	});
	const known = rows.filter((r) => r.q.document);
	const silent = rows.filter((r) => !r.q.document);
	return { rows, first: known.filter((r) => r.first).length, found: known.filter((r) => r.found).length, of: known.length, quiet: silent.filter((r) => !r.hits.length).length, ofQuiet: silent.length };
}
