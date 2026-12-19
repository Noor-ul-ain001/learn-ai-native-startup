// The agent loop: send the task, run the tool when the model asks, send back the result,
// and stop on the model's answer, the turn cap or the cost cap, whichever comes first.
import { lookupCategories, lookupCategoriesTool } from "./tool.js";

// The caps are my decisions (see venture/docs/decision-log.md). The loop's code enforces them, not the model,
// so a confused model can't run forever or spend without end.
export const MAX_TURNS = 5;
export const MAX_COST = 0.05; // OpenRouter reports cost in credits; free models report 0.

// The shapes we send and receive. Only the fields this worker uses (OpenAI-style chat format, as OpenRouter uses).
type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };
export type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type ModelResponse = {
  model?: string;
  choices?: { finish_reason: string | null; message: { content: string | null; tool_calls?: ToolCall[] } }[];
  usage?: { prompt_tokens: number; completion_tokens: number; cost?: number };
  error?: { message: string };
};

// How we call the model is passed in, not built in, so tests can replay recorded answers with no key and no network.
export type CallModel = (body: { model: string; messages: Message[]; tools: unknown[] }) => Promise<ModelResponse>;

// One line of trace.json per model call: what it cost and how long it took.
export type TraceEntry = {
  turn: number;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cost: number;
  ms: number;
  finish_reason: string | null;
  tool_called: string | null;
};
export type StopReason = "answered" | "turn_cap" | "cost_cap" | "model_stopped" | "api_error";
export type RunResult = { answer: string | null; stop: StopReason; detail: string; totalCost: number; trace: TraceEntry[] };

// Step 6 (2026-12-18): the first prompt said "suggest exactly one account", which left no allowed way to
// ask, so both models guessed on every "Needs evidence" line. The rules below are general on purpose:
// they name no golden-set line, so the held-out cases still test something.
// Eased the same day (founder decision): model C then asked on clear lines and read a CR line as a purchase,
// so the prompt says what DR and CR mean and to book any line that shows what the money was for.
const SYSTEM = [
  "You are a bookkeeping assistant for a small bakery. Use the lookupCategories tool to see the real accounts before you answer.",
  "On a bank line, DR means money left the bakery's account and CR means money came in. Money coming in is income or a customer's deposit, never a purchase.",
  "Book the line to one account when the line says what was bought, what was sold or what the payment was for, even if it doesn't list every item; the owner doesn't want to be asked about lines that are already clear.",
  "Ask instead only when the line itself can't decide it: it names a vendor but not what was bought (never guess from a vendor's name alone), or it depends on something the line doesn't show, such as whose account the money went to, whether an order was delivered, or whether it was for the bakery or the owner personally. Never assume those. Then start your answer with \"Needs evidence:\", name the accounts it could be and what would decide between them, and ask the owner one question or for the document that would settle it.",
  "Otherwise start with \"Account: <code> <name>\" and say why in two sentences.",
].join("\n");

export async function runWorker(task: string, model: string, callModel: CallModel): Promise<RunResult> {
  // The whole conversation is resent on every call: the model remembers nothing between calls.
  const messages: Message[] = [{ role: "system", content: SYSTEM }, { role: "user", content: task }];
  const trace: TraceEntry[] = [];
  let totalCost = 0;
  const end = (stop: StopReason, detail: string, answer: string | null = null): RunResult => ({ answer, stop, detail, totalCost, trace });

  for (let turn = 1; ; turn++) {
    // Turn cap: checked before each call, so we never make a sixth call.
    if (turn > MAX_TURNS) return end("turn_cap", `Stopped after ${MAX_TURNS} turns without an answer.`);

    // Call the model and time the call. A network or HTTP failure ends the run but still keeps the trace.
    const started = Date.now();
    let res: ModelResponse;
    try {
      res = await callModel({ model, messages, tools: [lookupCategoriesTool] }); // tools must be sent on every call
    } catch (err) {
      return end("api_error", String(err));
    }
    const choice = res.choices?.[0];
    if (!choice) return end("api_error", res.error?.message ?? "No answer in the response.");

    // Record this call in the trace. The cost is OpenRouter's own figure, not our estimate.
    const cost = res.usage?.cost ?? 0;
    totalCost += cost;
    const toolCalls = choice.message.tool_calls ?? [];
    trace.push({
      turn,
      model: res.model ?? model,
      input_tokens: res.usage?.prompt_tokens ?? 0,
      output_tokens: res.usage?.completion_tokens ?? 0,
      cost,
      ms: Date.now() - started,
      finish_reason: choice.finish_reason,
      tool_called: toolCalls.map((c) => c.function.name).join(", ") || null,
    });

    // The model answered: we're done. Checked before the cost cap so an answer we've already paid for is kept,
    // with a note if this last call took the run past the cap.
    if (choice.finish_reason === "stop") {
      const over = totalCost > MAX_COST ? ` The run passed the cost cap (${totalCost} > ${MAX_COST}).` : "";
      return end("answered", `The model gave its answer.${over}`, choice.message.content);
    }

    // Cost cap: checked after each call, because we only learn a call's cost once it is done. It stops any further calls.
    if (totalCost > MAX_COST) return end("cost_cap", `Run cost ${totalCost} passed the cap of ${MAX_COST}.`);

    // Anything other than a tool request (length, content_filter, error) ends the run with that reason.
    if (choice.finish_reason !== "tool_calls" || toolCalls.length === 0) {
      return end("model_stopped", `The model stopped with finish_reason "${choice.finish_reason}".`);
    }

    // The model asked for the tool. First keep its request in the conversation, then answer every call it made.
    messages.push({ role: "assistant", content: choice.message.content, tool_calls: toolCalls });
    for (const call of toolCalls) {
      const out = call.function.name === "lookupCategories"
        ? lookupCategories(call.function.arguments)
        : { ok: false, result: `Unknown tool "${call.function.name}".` };
      messages.push({ role: "tool", tool_call_id: call.id, content: out.ok ? out.result : `Error: ${out.result}` });
    }
  }
}
