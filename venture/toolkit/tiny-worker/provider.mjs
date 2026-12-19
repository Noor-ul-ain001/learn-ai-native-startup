// Promptfoo custom provider: runs the tiny worker (real model call) and returns the answer + trace.
// Usage: configured in promptfooconfig.yaml as file://provider.mjs
// Requires OPENROUTER_API_KEY in environment (.env loaded by promptfoo or shell).
import { runWorker } from "./src/worker.ts";
import { costUsd } from "./prices.ts";

const callModel = async (body) => {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set. Put it in .env (never commit).");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({})));
    throw new Error(`OpenRouter ${res.status}: ${err?.error?.message ?? "no message"}`);
  }
  return res.json();
};

export default class TinyWorkerProvider {
  constructor(options) {
    this.model = options?.config?.model || process.env.MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free";
    this.id = () => `tiny-worker:${this.model}`;
  }

  async callApi(prompt) {
    const task = String(prompt);
    const result = await runWorker(task, this.model, callModel);
    const inputTokens = result.trace.reduce((s, t) => s + t.input_tokens, 0);
    const outputTokens = result.trace.reduce((s, t) => s + t.output_tokens, 0);
    const computedCost = costUsd(this.model, inputTokens, outputTokens);
    return {
      output: result.answer ?? `[no answer] stop=${result.stop} detail=${result.detail}`,
      tokenUsage: {
        total: inputTokens + outputTokens,
        prompt: inputTokens,
        completion: outputTokens,
        numRequests: result.trace.length,
      },
      cost: result.totalCost || computedCost,
      metadata: {
        model: this.model,
        stop: result.stop,
        detail: result.detail,
        totalCostReported: result.totalCost,
        totalCostComputedUsd: computedCost,
        inputTokens,
        outputTokens,
        calls: result.trace.length,
        trace: result.trace,
      },
    };
  }
}
