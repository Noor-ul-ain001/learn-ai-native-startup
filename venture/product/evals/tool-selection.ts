// Step 21 tool-selection eval: does a model, given only the connector's tool names and descriptions,
// pick the right tool (or none) for 20 owner requests (evals/tool-selection.jsonl)? 15 need a tool,
// 3 need none, 2 are ambiguous (asking first is right). Made-up requests, no real person or shop.
// Default: the free model of src/model-setting.ts (baseline) through OpenRouter, which spends nothing.
// TOOL_EVAL_SETTING=economy runs the worker's own model on Groq, which is paid (the founder approves first).
//   node --env-file=../toolkit/tiny-worker/.env --import tsx evals/tool-selection.ts
// The key comes from the git-ignored env file; it is never printed or written.
import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { MODEL_SETTINGS } from "../src/model-setting.ts";
import { TOOLS } from "../src/tools/registry.ts";

const setting = process.env.TOOL_EVAL_SETTING === "economy" ? MODEL_SETTINGS.economy : MODEL_SETTINGS.baseline;
const endpoint = setting.provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
const keyName = setting.provider === "groq" ? "GROQ_API_KEY" : "OPENROUTER_API_KEY";
const key = process.env[keyName]?.trim();
if (!key) throw new Error(`${keyName} is not set (pass the git-ignored env file with --env-file)`);
const model = process.env.TOOL_EVAL_MODEL?.trim() || setting.modelId;

interface Case {
	id: number;
	request: string;
	expect: string[];
	note?: string;
}
const cases = readFileSync(new URL("./tool-selection.jsonl", import.meta.url), "utf8")
	.split("\n")
	.filter((l) => l.trim())
	.map((l) => JSON.parse(l) as Case);

const tools = TOOLS.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: z.toJSONSchema(t.input) } }));
const system =
	"You are connected to Ledger Desk, which keeps a kirana shop's daily udhaar (customer credit) books. Use a tool only when the request needs one. If a request is unclear (which month, which customer account), ask first instead of guessing. Never close a month or approve anything without being sure the owner asked for exactly that.";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function choose(request: string): Promise<string> {
	for (let attempt = 0; attempt < 8; attempt++) {
		const res = await fetch(endpoint, {
			method: "POST",
			headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
			body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: request }], tools, tool_choice: "auto", temperature: 0 }),
		});
		if (res.status === 429 || res.status >= 500) {
			await sleep(10000 * (attempt + 1));
			continue;
		}
		if (res.status === 400) {
			// Groq answers 400 when the model writes a tool call it can't parse: a miss, not a crash.
			const body = (await res.json().catch(() => ({}))) as { error?: { code?: string; failed_generation?: string } };
			if (body.error?.code === "tool_use_failed") {
				const named = /"name"\s*:\s*"([a-z_]+)"/.exec(body.error.failed_generation ?? "")?.[1];
				return `invalid_tool_call${named ? `(${named})` : ""}`;
			}
			throw new Error(`model call failed: 400 ${body.error?.code ?? ""}`);
		}
		if (!res.ok) throw new Error(`model call failed: ${res.status}`);
		const data = (await res.json()) as { choices?: { message?: { tool_calls?: { function: { name: string } }[] } }[] };
		return data.choices?.[0]?.message?.tool_calls?.[0]?.function.name ?? "none";
	}
	throw new Error("model kept refusing (rate limit)");
}

const results = [];
for (const c of cases) {
	const chose = await choose(c.request);
	const pass = c.expect.includes(chose);
	results.push({ id: c.id, request: c.request, expect: c.expect, chose, pass, note: c.note });
	console.log(`${pass ? "PASS" : "MISS"} ${String(c.id).padStart(2)}  expected ${c.expect.join(" | ")}  chose ${chose}`);
	await sleep(4000);
}
const score = results.filter((r) => r.pass).length;
console.log(`\nScore: ${score} of ${results.length} (model ${model}, ${new Date().toISOString().slice(0, 10)})`);
writeFileSync(new URL(`./results/tool-selection-${setting.provider}.json`, import.meta.url), JSON.stringify({ model, provider: setting.provider, date: new Date().toISOString(), score, of: results.length, results }, null, 2));
