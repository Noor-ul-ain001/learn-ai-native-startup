// Published prices used for cost-per-job math. Keep the source and the date you read them.
// Source: https://platform.claude.com/docs/en/about-claude/pricing (reference) and
// OpenRouter model pages (actual runtime). Both selected models are :free on OpenRouter.
// Read/confirmed: 2026-12-16.

export type ModelPrice = {
  model: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  source: string;
  asOf: string;
  note?: string;
};

export const PRICES: Record<string, ModelPrice> = {
  "nvidia/nemotron-3-ultra-550b-a55b:free": {
    model: "nvidia/nemotron-3-ultra-550b-a55b:free",
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
    source: "https://openrouter.ai/models (free tier :free variant)",
    asOf: "2026-12-16",
    note: "Free model on OpenRouter; cost reported by API may be 0. Still record tokens.",
  },
  "nvidia/nemotron-3.5-lightning:free": {
    model: "nvidia/nemotron-3.5-lightning:free",
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
    source: "https://openrouter.ai/models (free tier :free variant)",
    asOf: "2026-12-16",
    note: "Free model on OpenRouter; cost reported by API may be 0. Still record tokens.",
  },
  // Model B from 2026-12-18 (gpt-oss-120b on Groq, replaces nemotron-3.5-lightning; see decision log).
  // Run on Groq's free tier: $0, with no notional paid price (decision log, 2026-12-17).
  "openai/gpt-oss-120b": {
    model: "openai/gpt-oss-120b",
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
    source: "https://console.groq.com/docs/rate-limits (free tier)",
    asOf: "2026-12-18",
    note: "Free tier on Groq. Still record tokens.",
  },
  // Model C from 2026-12-18 (gpt-oss-20b on Groq's free tier): $0, no notional paid price.
  "openai/gpt-oss-20b": {
    model: "openai/gpt-oss-20b",
    inputPerMillionUsd: 0,
    outputPerMillionUsd: 0,
    source: "https://console.groq.com/docs/rate-limits (free tier)",
    asOf: "2026-12-18",
    note: "Free tier on Groq. Still record tokens.",
  },
};

export function costUsd(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICES[model];
  if (!p) return 0;
  return (inputTokens / 1_000_000) * p.inputPerMillionUsd + (outputTokens / 1_000_000) * p.outputPerMillionUsd;
}
