// Tests that run the loop from recorded model answers: no key, no network, no cost.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_COST, MAX_TURNS, runWorker, type CallModel, type Message, type ModelResponse } from "../src/worker.js";

const TASK = "Suggest a category for the bank line 'METRO FLOUR SUPPLY 4,250.00 DR' and say why";
const MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

// The real run, recorded on 2026-12-14: call 1 asks for the tool, call 2 answers.
const realRun: ModelResponse[] = JSON.parse(readFileSync(new URL("./fixtures/real-run.json", import.meta.url), "utf8"));

// A fake model that replays answers in order and keeps a copy of every request, so tests can see what the loop sent.
// It fails loudly if the loop asks for more answers than the fixture has.
function replay(answers: ModelResponse[]) {
  const requests: Message[][] = [];
  const callModel: CallModel = async (body) => {
    requests.push(structuredClone(body.messages)); // a copy: the loop keeps adding to the same array
    const next = answers[requests.length - 1];
    if (!next) throw new Error(`Fixture has no answer for call ${requests.length}`);
    return next;
  };
  return { callModel, requests };
}

// Made-up responses for cases a free model won't show us on demand. Labelled synthetic: not from a real run.
const askForTool = (cost = 0): ModelResponse => ({
  choices: [{ finish_reason: "tool_calls", message: { content: null, tool_calls: [{ id: "call-synthetic", type: "function", function: { name: "lookupCategories", arguments: '{"type":"expense"}' } }] } }],
  usage: { prompt_tokens: 400, completion_tokens: 100, cost },
});
const answer = (cost = 0): ModelResponse => ({
  choices: [{ finish_reason: "stop", message: { content: "5000 Flour and Ingredients" } }],
  usage: { prompt_tokens: 600, completion_tokens: 100, cost },
});

describe("the recorded real run", () => {
  it("calls the tool once, with the right input, and sends its result back", async () => {
    const { callModel, requests } = replay(realRun);
    await runWorker(TASK, MODEL, callModel);

    // The second request carries the model's tool call and our tool's result.
    const sent = requests[1] ?? [];
    const toolCalls = sent.flatMap((m) => (m.role === "assistant" ? (m.tool_calls ?? []) : []));
    expect(toolCalls).toHaveLength(1);
    expect(toolCalls[0]?.function.name).toBe("lookupCategories");
    expect(JSON.parse(toolCalls[0]?.function.arguments ?? "{}")).toEqual({ type: "expense" });

    const toolResults = sent.filter((m) => m.role === "tool");
    expect(toolResults).toHaveLength(1);
    expect(toolResults[0]?.content).toContain("Flour and Ingredients"); // the real chart came back, not an error
  });

  it("stops on the model's answer, after two calls", async () => {
    const { callModel } = replay(realRun);
    const result = await runWorker(TASK, MODEL, callModel);

    expect(result.stop).toBe("answered");
    expect(result.answer).toContain("5000");
    expect(result.trace.map((t) => t.finish_reason)).toEqual(["tool_calls", "stop"]);
    expect(result.trace.map((t) => t.tool_called)).toEqual(["lookupCategories", null]);
  });
});

describe("the caps", () => {
  it("stops a model that keeps asking for the tool at the turn cap, with a clear reason", async () => {
    const { callModel, requests } = replay(Array.from({ length: 10 }, () => askForTool()));
    const result = await runWorker(TASK, MODEL, callModel);

    expect(result.stop).toBe("turn_cap");
    expect(result.detail).toBe(`Stopped after ${MAX_TURNS} turns without an answer.`);
    expect(requests).toHaveLength(MAX_TURNS); // exactly five calls, never a sixth
    expect(result.answer).toBeNull();
  });

  it("stops further calls once the run's cost passes the cost cap", async () => {
    const { callModel, requests } = replay([askForTool(0.03), askForTool(0.03), answer(0.03)]);
    const result = await runWorker(TASK, MODEL, callModel);

    expect(result.stop).toBe("cost_cap");
    expect(requests).toHaveLength(2); // 3 + 3 = 6 cents after call 2, so no third call
    expect(result.totalCost).toBeGreaterThan(MAX_COST);
  });

  it("keeps an answer even when the answering call takes the run past the cost cap", async () => {
    const { callModel } = replay([askForTool(0.03), answer(0.03)]);
    const result = await runWorker(TASK, MODEL, callModel);

    expect(result.stop).toBe("answered");
    expect(result.answer).toBe("5000 Flour and Ingredients");
    expect(result.detail).toContain("passed the cost cap");
  });
});
