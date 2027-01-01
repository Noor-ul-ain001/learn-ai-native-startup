// Compares ways to make search better, on the same made-up questions (step 32): leaving out the checking notes,
// a second model that re-orders the first twenty, and the question put into plain English first.
// Made-up text only; inside the free allowance. Nothing here is in the product yet.
//   node --import tsx evals/retrieval-options.ts [--recorded]
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { scoreOf, unit, wordShare } from "../src/search/index.ts";
import { passages, questions, recordedEmbedder, right } from "./retrieval-parts.ts";

const TRANSLATOR = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const RERANKER = "@cf/baai/bge-reranker-base";
const cf = fileURLToPath(new URL("../node_modules/cf/bin/cf", import.meta.url));
const kept = new URL("./retrieval/options.json", import.meta.url);
const run = async (model: string, input: unknown): Promise<any> => {
	const { stdout } = await promisify(execFile)(process.execPath, [cf, "ai", "run", model, "--body", JSON.stringify(input)], { encoding: "utf8", maxBuffer: 50_000_000 });
	const body = JSON.parse(stdout.slice(stdout.indexOf("{")));
	return body.result ?? body;
};
/** Four at a time: each call starts a program of its own. */
async function each<T, R>(list: readonly T[], work: (x: T, i: number) => Promise<R>): Promise<R[]> {
	const out: R[] = [];
	let next = 0;
	await Promise.all([0, 1, 2, 3].map(async () => { while (next < list.length) { const i = next++; out[i] = await work(list[i]!, i); } }));
	return out;
}

const isNote = (t: string) => /\[!NOTE\]|^(?:.*\n)?\[\^/.test(t);
const clean = passages.map((p, n) => ({ ...p, n })).filter((p) => !isNote(p.text));
const all = passages.map((p, n) => ({ ...p, n }));
const places = await recordedEmbedder()(passages.map((p) => p.text));
const asked = await recordedEmbedder()(questions.map((q) => q.question));
const rank = (pool: typeof all, text: string, v: readonly number[]) => pool.map((p) => ({ ...p, score: scoreOf(places[p.n]!.reduce((s, x, k) => s + x * v[k]!, 0), wordShare(text, p.text)) })).sort((a, b) => b.score - a.score);

interface Kept { date: string; translator: string; reranker: string; english: string[]; vectors: number[][]; reorder: Record<"asked" | "english", [number, number][][]> }
let k: Kept;
if (process.argv.includes("--recorded")) k = JSON.parse(readFileSync(kept, "utf8")) as Kept;
else {
	const english = await each(questions, async (q) => String((await run(TRANSLATOR, { temperature: 0, max_tokens: 80, messages: [{ role: "system", content: "Translate the message into plain English. If it is already English, repeat it unchanged. Reply with the translation only; never answer it." }, { role: "user", content: q.question }] })).response).trim());
	const vectors: number[][] = ((await run("@cf/baai/bge-m3", { text: english })).data as number[][]).map((v) => unit(v).map((x) => Math.round(x * 1e5) / 1e5));
	// Work already done on the same text is used again, so a second run asks for less.
	const before = existsSync(kept) ? (JSON.parse(readFileSync(kept, "utf8")) as Kept).reorder.asked : [];
	const reorder = async (texts: readonly string[], vs: readonly (readonly number[])[], known: readonly (readonly [number, number][] | undefined)[]) => each(texts, async (t, i) => {
		if (known[i]) return [...known[i]];
		const first = rank(clean, t, vs[i]!).slice(0, 20);
		const said = (await run(RERANKER, { query: t, contexts: first.map((p) => ({ text: p.text })) })).response as { id: number; score: number }[];
		return said.map((s): [number, number] => [first[s.id]!.n, s.score]);
	});
	k = { date: new Date().toISOString().slice(0, 10), translator: TRANSLATOR, reranker: RERANKER, english, vectors, reorder: { asked: [], english: [] } };
	k.reorder.asked = await reorder(questions.map((q) => q.question), asked, before);
	k.reorder.english = await reorder(english, vectors, questions.map((q, i) => (q.question === english[i] ? k.reorder.asked[i] : undefined)));
	writeFileSync(kept, `${JSON.stringify(k)}\n`);
}

type Ranked = { document: string; text: string; score: number }[];
const byReranker = (r: [number, number][]): Ranked => r.map(([n, score]) => ({ ...passages[n]!, score })).sort((a, b) => b.score - a.score);
const ways: Record<string, { lists: Ranked[]; at: number[] }> = {
	"as it is": { lists: questions.map((q, i) => rank(all, q.question, asked[i]!)), at: [0.45, 0.5, 0.55, 0.6] },
	"without checking notes": { lists: questions.map((q, i) => rank(clean, q.question, asked[i]!)), at: [0.45, 0.5, 0.55, 0.6] },
	"re-ordered by a second model": { lists: k.reorder.asked.map(byReranker), at: [0.001, 0.01, 0.1, 0.3, 0.5] },
	"English first": { lists: questions.map((_, i) => rank(clean, k.english[i]!, k.vectors[i]!)), at: [0.45, 0.5, 0.55, 0.6, 0.65] },
	"English first, then re-ordered": { lists: k.reorder.english.map(byReranker), at: [0.001, 0.01, 0.1, 0.3, 0.5] },
};
const known = questions.flatMap((q, i) => (q.document ? [i] : []));
const silent = questions.flatMap((q, i) => (q.document ? [] : [i]));
console.log(`${clean.length} of ${passages.length} passages are left without the checking notes`);
for (const [name, { lists, at }] of Object.entries(ways)) {
	console.log(`\n${name}\nlowest score | right first of ${known.length} | in four | silent of ${silent.length}`);
	for (const t of at) {
		const over = lists.map((l) => l.filter((h) => h.score >= t).slice(0, 4));
		console.log(`${t} | ${known.filter((i) => right(questions[i]!, over[i]![0])).length} | ${known.filter((i) => over[i]!.some((h) => right(questions[i]!, h))).length} | ${silent.filter((i) => !over[i]!.length).length}`);
	}
}
if (process.argv.includes("--rows")) questions.forEach((q, i) => console.log(`${q.id} ${k.english[i]} | en ${right(q, ways["English first"]!.lists[i]![0]) ? "ok" : "-"} ${ways["English first"]!.lists[i]![0]!.score.toFixed(2)} | re ${right(q, ways["English first, then re-ordered"]!.lists[i]![0]) ? "ok" : "-"} ${ways["English first, then re-ordered"]!.lists[i]![0]!.score.toFixed(3)} ${ways["English first, then re-ordered"]!.lists[i]![0]!.document}`));
