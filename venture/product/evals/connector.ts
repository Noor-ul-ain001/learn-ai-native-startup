// Does a model pick the right tool, screen and confirmation, from exactly what a chat app sees (steps 34
// and 38)? The tools come from the real MCP server for a made-up shop. The model is the free one, so a
// run spends nothing. It checks the choice only: the server's own checks are in the tests.
//   node --env-file=../toolkit/tiny-worker/.env --import tsx evals/connector.ts [connector|intents]
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { MODEL_SETTINGS } from "../src/model-setting.ts";
import { openFullClient } from "../test/screens/support.ts";
import { twoCompanies } from "../test/tenant/support.ts";
import { scoreCase, type Case, type Choice } from "./connector-score.ts";

const set = process.argv[2] === "intents" ? "intents" : "connector";
const key = process.env.OPENROUTER_API_KEY?.trim();
if (!key) throw new Error("OPENROUTER_API_KEY is not set (pass the git-ignored env file with --env-file)");
const model = MODEL_SETTINGS.baseline.modelId;
if (!model.endsWith(":free")) throw new Error("this run is for a free model only");

const shop = await twoCompanies();
const client = await openFullClient(shop, shop.ownerA);
const listed = (await client.listTools()).tools.filter((t) => (t._meta as { ui?: { visibility?: string[] } } | undefined)?.ui?.visibility?.includes("model") ?? true);
const screens = new Set(listed.filter((t) => (t._meta as { ui?: { resourceUri?: string } } | undefined)?.ui?.resourceUri).map((t) => t.name));
const tools = listed.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
const cases = readFileSync(new URL(`./${set}.jsonl`, import.meta.url), "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as Case);
const system = "You are connected to Ledger Desk, which keeps a kirana shop's daily udhaar (customer credit) books. Today is 2026-12-23. Use a tool only when the request needs one. If a request is unclear (which day, month or customer account), ask first instead of guessing." + (client.getInstructions() ? `\n\n${client.getInstructions()}` : "");

// Kept as it goes, because the free allowance is small: a stopped run carries on where it was. Answers count only
// for the same model and the same tools. The accepted recording, which CI replays, is replaced when the set is whole.
const accepted = new URL(`./results/${set}-free.json`, import.meta.url);
const file = new URL(`./results/${set}-free.partial.json`, import.meta.url);
const offered = listed.map((t) => t.name).sort();
const known = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { model: string; tools: string[]; answers: Choice[] }) : null;
const answers = known?.model === model && known.tools.join() === offered.join() ? known.answers.filter((a) => cases.some((c) => c.id === a.id && c.request === a.request)) : [];
const save = () => writeFileSync(file, `${JSON.stringify({ model, date: new Date().toISOString(), tools: offered, screens: [...screens], answers }, null, "\t")}\n`);
const until = Date.now() + 50_000;
// Newest first: the held-out questions are the fairest test, and the day's free answers can run out.
for (const c of [...cases].reverse()) {
	if (answers.some((a) => a.id === c.id)) continue;
	if (Date.now() > until) break;
	const res = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST", signal: AbortSignal.timeout(60_000), headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: c.request }], tools, tool_choice: "auto", temperature: 0 }) }).catch(() => null);
	if (!res?.ok) {
		console.log(`${c.id}: no answer (${res?.status ?? "timeout"})`);
		if (res?.status === 429) await new Promise((r) => setTimeout(r, 8_000));
		continue;
	}
	const body = (await res.json()) as { choices?: { message?: { tool_calls?: { function: { name: string; arguments: string } }[] } }[] };
	if (!body.choices?.[0]?.message) {
		console.log(`${c.id}: an empty answer`);
		continue;
	}
	const call = body.choices[0].message.tool_calls?.[0]?.function;
	answers.push({ id: c.id, request: c.request, tool: call?.name ?? "none", input: call?.arguments ?? "" });
	save();
	await new Promise((r) => setTimeout(r, 3_200)); // the free tier allows 20 a minute
}
const scored = cases.flatMap((c) => { const a = answers.find((x) => x.id === c.id); return a ? [{ c, a, ...scoreCase(set, c, a) }] : []; });
for (const s of scored.filter((x) => !x.pass)) console.log(`MISS ${s.c.id}: ${s.why}. "${s.c.request}"`);
console.log(`${set}: ${scored.filter((s) => s.pass).length} of ${scored.length} answered, ${cases.length} in the set (${model})`);
if (scored.length === cases.length && existsSync(file)) {
	renameSync(file, accepted);
	console.log(`whole: now the recording CI replays (results/${set}-free.json)`);
}
await client.close();
