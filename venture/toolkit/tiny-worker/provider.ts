import { runWorker } from "./src/worker.ts";
import { costUsd } from "./prices.ts";
import { endpointFor } from "./src/endpoints.ts";

// `api` picks the endpoint (see src/endpoints.ts): OpenRouter by default, or Groq (step 6, model B).
type ProviderOptions = { config?: { model?: string; api?: string } };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const makeCallModel = (api: string | undefined) => async (body: unknown) => {
  const e = endpointFor(api);
  const key = process.env[e.keyVar];
  if (!key) throw new Error(`${e.keyVar} is not set. Put it in .env (never commit).`);
  // A 429 on a per-minute limit clears quickly: wait as told (at most 60 s) and try again, up to 3 times.
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(e.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 429 && attempt < 3) {
      const wait = Math.min(Number(res.headers.get("retry-after")) || 10, 60);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new Error(`${e.name} ${res.status}: ${err?.error?.message ?? "no message"}`);
    }
    return res.json() as Promise<any>;
  }
};

export default class TinyWorkerProvider {
  private model: string;
  private api: string | undefined;

  constructor(options: ProviderOptions) {
    this.model = options?.config?.model || process.env.MODEL || "nvidia/nemotron-3-ultra-550b-a55b:free";
    this.api = options?.config?.api;
    endpointFor(this.api); // fail at load time on a typo, not mid-eval
  }

  id() {
    return `tiny-worker:${this.model}`;
  }

  async callApi(prompt: string) {
    const task = String(prompt);
    const result = await runWorker(task, this.model, makeCallModel(this.api));
    const inputTokens = result.trace.reduce((s: number, t: any) => s + (t.input_tokens || 0), 0);
    const outputTokens = result.trace.reduce((s: number, t: any) => s + (t.output_tokens || 0), 0);
    const computedCost = costUsd(this.model, inputTokens, outputTokens);
    // An API failure (for example a 429 rate limit) is an error, not an answer: returning it as output made
    // Promptfoo grade the error text as a wrong answer and left it out of `retry` (2026-12-18, model B).
    if (result.stop === "api_error") {
      return { error: `API error, no answer: ${result.detail}`, metadata: { model: this.model, api: this.api ?? "openrouter", stop: result.stop } };
    }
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
        api: this.api ?? "openrouter",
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
