// What does a chat model really send to search_documents when a shopkeeper asks in their own words (step 32)?
// It sees the tool exactly as an app does. Made-up questions, Workers AI's free allowance. It writes each sent
// question into retrieval.jsonl; then run evals/retrieval.ts. Claude and ChatGPT themselves are tried by hand.
//   node --import tsx evals/retrieval-sent.ts
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";
import { getTool } from "../src/tools/registry.ts";
import { questions } from "./retrieval-parts.ts";

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const cf = fileURLToPath(new URL("../node_modules/cf/bin/cf", import.meta.url));
const tool = getTool("search_documents");
const { $schema: _, ...parameters } = z.toJSONSchema(tool.input) as Record<string, unknown>;
const sent: (string | undefined)[] = [];
let next = 0;
// Four at a time: each call starts a program of its own.
await Promise.all([0, 1, 2, 3].map(async () => {
	while (next < questions.length) {
		const i = next++;
		const body = { temperature: 0, max_tokens: 200, messages: [{ role: "system", content: "You help a shopkeeper. Look things up with the tools you have." }, { role: "user", content: questions[i]!.question }], tools: [{ type: "function", function: { name: tool.name, description: tool.description, parameters } }] };
		const { stdout } = await promisify(execFile)(process.execPath, [cf, "ai", "run", MODEL, "--body", JSON.stringify(body)], { encoding: "utf8", maxBuffer: 50_000_000 });
		const said = JSON.parse(stdout.slice(stdout.indexOf("{")));
		const call = (said.result ?? said).tool_calls?.[0];
		const args = call?.arguments ?? call?.function?.arguments;
		sent[i] = (typeof args === "string" ? JSON.parse(args) : args)?.question;
	}
}));
for (const [i, q] of questions.entries()) console.log(`${q.id} ${q.question}\n   -> ${sent[i] ?? "(no search)"}`);
writeFileSync(new URL("./retrieval.jsonl", import.meta.url), questions.map((q, i) => `${JSON.stringify({ ...q, sent: sent[i] ?? null })}\n`).join(""));
