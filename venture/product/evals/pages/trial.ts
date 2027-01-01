// The model trial (step 29): the same thirty made-up pages for each model, free endpoints only, so a run
// spends nothing. It keeps what it has, and carries on there the next time.
//   node --env-file=../toolkit/tiny-worker/.env --import tsx evals/pages/trial.ts <gemma|nemotron> [--try]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { liveExtractor, type ExtractionUsage } from "../../src/extraction.ts";
import { PAGES, asPng, makePage } from "./pages.ts";
import { scorePage } from "./score.ts";

const MODELS = { gemma: "google/gemma-4-31b-it:free", nemotron: "nvidia/nemotron-3.5-super-vl:free" } as const;
const name = process.argv[2] as keyof typeof MODELS;
if (!MODELS[name]) throw new Error("usage: trial.ts <gemma|nemotron> [--try]");
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set (pass the git-ignored env file with --env-file)");
const trying = process.argv.includes("--try");

interface Kept { readonly id: number; readonly raw: unknown; readonly use: ExtractionUsage }
const file = new URL(`../results/pages-${name}.json`, import.meta.url);
const answers: Kept[] = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { answers: Kept[] }).answers : [];
const until = Date.now() + 50_000;
let refused = 0;
for (const page of trying ? [makePage(0)] : PAGES) {
	if (answers.some((a) => a.id === page.id)) continue;
	if (Date.now() > until || refused >= 3) break;
	let use: ExtractionUsage | undefined;
	try {
		const reader = await liveExtractor({ apiKey, modelId: MODELS[name], timeoutMs: 60_000, onUsage: (u) => (use = u) });
		const raw = await reader.extract({ photoRef: "trial", contentType: "image/png", base64: (await asPng(page)).toString("base64") });
		if (trying) {
			console.log(JSON.stringify(use), JSON.stringify(scorePage(page, raw)));
			break;
		}
		answers.push({ id: page.id, raw, use: use! });
		writeFileSync(file, `${JSON.stringify({ model: MODELS[name], date: new Date().toISOString(), answers }, null, "\t")}\n`);
	} catch (error) {
		refused++;
		console.log(`page ${page.id}: no answer (${(error instanceof Error ? error.message : "unknown").slice(0, 160)})`);
	}
	await new Promise((r) => setTimeout(r, 3_200)); // the free tier allows 20 a minute
}
if (!trying) {
	const scored = PAGES.flatMap((p) => { const a = answers.find((x) => x.id === p.id); return a ? [{ p, a, s: scorePage(p, a.raw) }] : []; });
	const sum = (f: (x: (typeof scored)[number]) => number) => scored.reduce((n, x) => n + f(x), 0);
	const lines = sum((x) => x.p.rows.length);
	for (const kind of new Set(scored.map((x) => x.p.kind))) {
		const k = scored.filter((x) => x.p.kind === kind);
		console.log(`${kind}: ${k.filter((x) => x.s.safe).length} of ${k.length} pages safe, ${k.reduce((n, x) => n + x.s.wrongSure, 0)} lines wrong and sure`);
	}
	console.log(`${MODELS[name]}: ${scored.length} of ${PAGES.length} pages read, ${lines} lines: right ${sum((x) => x.s.right)}, asked ${sum((x) => x.s.asked)}, wrong and sure ${sum((x) => x.s.wrongSure)}, missed ${sum((x) => x.s.missed)}, invented ${sum((x) => x.s.invented)}; safe pages ${scored.filter((x) => x.s.safe).length}`);
	if (scored.length) console.log(`a page: ${Math.round(sum((x) => x.a.use.ms) / scored.length / 1000)} s, ${Math.round(sum((x) => x.a.use.input) / scored.length)} tokens in, ${Math.round(sum((x) => x.a.use.output) / scored.length)} out, $${(sum((x) => x.a.use.costUsd) / scored.length).toFixed(4)}`);
}
