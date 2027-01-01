// Embeds the made-up documents, the approved rules and the questions with bge-m3 on Workers AI, keeps the
// vectors for CI, and shows what each threshold would do (step 32). Made-up text only; inside the free allowance.
//   node --import tsx evals/retrieval.ts [--recorded]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { unit, workersAiEmbedder } from "../src/search/index.ts";
import { measure, others, pack, passages, questions, recordedEmbedder } from "./retrieval-parts.ts";

const cf = fileURLToPath(new URL("../node_modules/cf/bin/cf", import.meta.url));
if (!process.argv.includes("--recorded")) {
	const live = workersAiEmbedder({
		async run(model, input) {
			const said = execFileSync(process.execPath, [cf, "ai", "run", model, "--body", JSON.stringify(input)], { encoding: "utf8", maxBuffer: 50_000_000, stdio: ["ignore", "pipe", "ignore"] });
			const body = JSON.parse(said.slice(said.indexOf("{"))) as { data?: number[][]; result?: { data?: number[][] } };
			return body.result ?? body;
		},
	});
	const all = [...new Set([...passages.map((p) => p.text), ...others, ...questions.flatMap((q) => [q.question, ...(q.sent ? [q.sent] : [])])])];
	const made = await live(all);
	writeFileSync(new URL("./retrieval/vectors.json", import.meta.url), `${JSON.stringify({ model: "@cf/baai/bge-m3", date: new Date().toISOString().slice(0, 10), vectors: Object.fromEntries(all.map((t, i) => [t, pack(unit(made[i]!))])) }, null, "\t")}\n`);
}
const embed = recordedEmbedder();
for (const as of ["sent", "typed"] as const) {
	console.log(`${as}: threshold | right one first | right one in four | silent when it should be`);
	for (const t of [0.45, 0.5, 0.55, 0.58, 0.6, 0.62, 0.65]) {
		const m = await measure(embed, t, as);
		console.log(`${t} | ${m.first}/${m.of} | ${m.found}/${m.of} | ${m.quiet}/${m.ofQuiet}`);
	}
}
for (const r of (await measure(embed, 0)).rows) console.log(`${r.q.id} ${r.first ? "ok  " : r.found ? "low " : r.q.document ? "MISS" : "none"} ${r.hits[0]!.score.toFixed(3)} ${r.hits[0]!.document} | right: ${r.hits.find((h) => r.q.document && h.document === r.q.document && h.text.includes(r.q.contains ?? ""))?.score.toFixed(3) ?? "-"} | ${r.q.sent ?? r.q.question}`);
