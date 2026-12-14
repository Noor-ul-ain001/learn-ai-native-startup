// Runs the worker once, for real, on the task given on the command line, and writes trace.json.
// Usage: npm start -- "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why"
import { writeFileSync } from "node:fs";
import { runWorker, type CallModel, type ModelResponse } from "./worker.js";

// The key comes from the git-ignored .env, never from code. The model is set there too, so switching is a one-line change.
const key = process.env.OPENROUTER_API_KEY;
const model = process.env.MODEL ?? "nvidia/nemotron-3-ultra-550b-a55b:free";
const task = process.argv.slice(2).join(" ");
if (!key) throw new Error("OPENROUTER_API_KEY is not set. Put it in .env (see .env.example).");
if (!task) throw new Error('Give the task in quotes, e.g. npm start -- "Suggest a category for ..."');

// The real model call: one HTTPS request to OpenRouter's chat completions endpoint, using Node's built-in fetch.
const callModel: CallModel = async (body) => {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  // e.g. 429 when the free daily limit is used up. Keep only the status and message: the raw body can carry account IDs.
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; metadata?: { raw?: string } } };
    throw new Error(`OpenRouter returned ${res.status}: ${body.error?.message ?? "no message"} ${body.error?.metadata?.raw ?? ""}`.trim());
  }
  return res.json();
};

// With RECORD=<file>, save each model answer so tests can replay this run with no key and no network.
// Only the fields the loop reads are kept, so no response IDs or account details end up in the file.
const recorded: ModelResponse[] = [];
const recordingCall: CallModel = async (body) => {
  const res = await callModel(body);
  recorded.push({ model: res.model, choices: res.choices, usage: res.usage });
  return res;
};

const result = await runWorker(task, model, recordingCall);
if (process.env.RECORD) writeFileSync(process.env.RECORD, JSON.stringify(recorded, null, 2) + "\n");

// Save the trace (never the key) so the run can be read, checked and committed.
writeFileSync("trace.json", JSON.stringify({ task, model, stop: result.stop, detail: result.detail, totalCost: result.totalCost, calls: result.trace }, null, 2) + "\n");

console.log(`Stopped: ${result.stop} (${result.detail})`);
console.log(`Calls: ${result.trace.length}, total cost: ${result.totalCost} credits. Trace written to trace.json.`);
if (result.answer) console.log(`\nAnswer:\n${result.answer}`);
