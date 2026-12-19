import { describe, expect, it } from "vitest";
import { endpointFor } from "../src/endpoints.js";

describe("endpointFor", () => {
  it("defaults to OpenRouter with OPENROUTER_API_KEY", () => {
    const e = endpointFor(undefined);
    expect(e.url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(e.keyVar).toBe("OPENROUTER_API_KEY");
  });

  it("routes api: groq to Groq with GROQ_API_KEY", () => {
    const e = endpointFor("groq");
    expect(e.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(e.keyVar).toBe("GROQ_API_KEY");
  });

  it("refuses an unknown api instead of guessing", () => {
    expect(() => endpointFor("somewhere")).toThrow(/unknown api/);
  });
});
