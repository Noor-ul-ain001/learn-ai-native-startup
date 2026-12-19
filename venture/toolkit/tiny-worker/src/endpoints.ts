// Where the eval's model calls go. OpenRouter by default; Groq for step 6's model B.
// Both speak the OpenAI chat-completions format, so the worker loop is the same for either.
const ENDPOINTS = {
  openrouter: { name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", keyVar: "OPENROUTER_API_KEY" },
  groq: { name: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", keyVar: "GROQ_API_KEY" },
} as const;

export const endpointFor = (api: string | undefined) => {
  const e = ENDPOINTS[(api ?? "openrouter") as keyof typeof ENDPOINTS];
  if (!e) throw new Error(`unknown api "${api}": use openrouter or groq`);
  return e;
};
