// A live extraction run (step 18): the founder's chosen free model reads the made-up udhaar page
// from step 14's prototype (`../prototype/assets/day-page.svg`, synthetic customers only), and we
// measure what it really costs and how well it reads. No real shop, page or person is involved.
//
//   node --env-file=<git-ignored env file with OPENROUTER_API_KEY> --import tsx scripts/extract-live.ts [runs]
//
// The key is read from the environment and never printed. Results go to docs/extraction-live-results.json.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { LIVE_EXTRACTION_MODEL, buildDayCheck, liveExtractor, parseExtraction, type ExtractionUsage } from "../src/extraction.ts";

const apiKey = process.env.OPENROUTER_API_KEY;
if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set (pass a git-ignored --env-file)");
const runs = Number(process.argv[2] ?? 3);

// What the synthetic page holds, from its own description: 14 rows; line 4 overwritten, line 8 a
// smudged customer number, line 12 repeats an earlier customer and amount.
const PLANTED = { rows: 14, unclear: [4, 8], repeatOf12: true };

const svg = readFileSync(new URL("../../prototype/assets/day-page.svg", import.meta.url));
const png = await sharp(svg, { density: 144 }).png().toBuffer();
const meta = await sharp(png).metadata();
const photo = { photoRef: "org:company-synthetic:page:2026-12-20", contentType: "image/png", base64: png.toString("base64") };

const results = [];
for (let i = 0; i < runs; i++) {
	let usage: ExtractionUsage | undefined;
	const extractor = await liveExtractor({ apiKey, onUsage: (u) => (usage = u) });
	try {
		const raw = await extractor.extract(photo);
		const parsed = parseExtraction(raw);
		if (!parsed.ok) {
			results.push({ run: i + 1, ok: false, reason: parsed.reason, usage });
			continue;
		}
		const check = buildDayCheck("2026-12-20", photo.photoRef, parsed.value);
		results.push({
			run: i + 1,
			ok: true,
			usage,
			linesRead: check.lines.length,
			sureLines: check.lines.filter((l) => l.sure).length,
			flaggedLines: check.flags.map((f) => f.line),
			plantedUnclearFlagged: PLANTED.unclear.filter((n) => check.flags.some((f) => f.line === n)),
			duplicateQuestions: check.duplicates.map((d) => d.lines),
		});
	} catch (error) {
		results.push({ run: i + 1, ok: false, reason: error instanceof Error ? error.message : String(error), usage });
	}
	console.log(JSON.stringify(results.at(-1)));
}

const okRuns = results.filter((r) => r.ok && r.usage) as { usage: ExtractionUsage }[];
const avg = (f: (u: ExtractionUsage) => number) => (okRuns.length ? okRuns.reduce((s, r) => s + f(r.usage), 0) / okRuns.length : null);
const summary = {
	ranAt: new Date().toISOString(),
	model: LIVE_EXTRACTION_MODEL,
	page: { source: "prototype/assets/day-page.svg (synthetic)", width: meta.width, height: meta.height, bytes: png.length, planted: PLANTED },
	runs: results,
	measured: { okRuns: okRuns.length, avgInputTokens: avg((u) => u.input), avgOutputTokens: avg((u) => u.output), avgCostUsd: avg((u) => u.costUsd), avgMs: avg((u) => u.ms) },
};
writeFileSync(new URL("../docs/extraction-live-results.json", import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary.measured));
