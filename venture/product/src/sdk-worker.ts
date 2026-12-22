// The same worker from spec.md on the OpenAI Agents SDK, in a Durable Object, adding no
// durability of its own: the SDK keeps a run's state in memory, so a kill loses it. That is
// the point of the comparison, and the failure tests record it honestly.
import { Agent, run, setTracingDisabled, tool } from "@openai/agents";
import { ScriptedModel, assistantMessage, functionCall, modelResponder, modelResponse, type ScriptedModelInput } from "@openai/agents/testing";
import { DurableObject } from "cloudflare:workers";
import { z } from "zod";
import { freshState, report, type RunState } from "./run-state.ts";
import {
	answerFromTool,
	getMonthlySpend,
	INSTRUCTIONS,
	REFUSAL_TEXT,
	scriptedDecision,
	toolCallArguments,
} from "./spend.ts";

// These tests run offline with scripted answers: no trace upload, no key.
setTracingDisabled(true);

type Scenario = "records" | "refusal" | "kill";

/** The scripted model's answers for one run: a tool call and then the answer, or a refusal. */
function script(scenario: Scenario, question: string): ScriptedModelInput[] {
	const decision = scriptedDecision(question);
	if (decision.kind === "refuse") return [modelResponse([assistantMessage(REFUSAL_TEXT)])];
	const call = modelResponse([functionCall("get_monthly_spend", toolCallArguments(decision), { callId: "call-1" })]);
	if (scenario === "kill") {
		// The second call hangs on purpose: that is the moment the kill test kills.
		return [call, modelResponder(() => new Promise<never>(() => {})), call, modelResponse([assistantMessage("")])];
	}
	return [call, modelResponse([assistantMessage("")])];
}

function textOf(output: unknown): string {
	return typeof output === "string" ? output : "";
}

export class SdkWorker extends DurableObject<Env> {
	#state: RunState | null = null;
	#abort: AbortController | null = null;
	#runId = 0;

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		try {
			if (url.pathname === "/ask" && request.method === "POST") return await this.#ask(request);
			if (url.pathname === "/state") return Response.json(report(this.#state ?? freshState()));
			if (url.pathname === "/kill" && request.method === "POST") return this.#kill();
			return Response.json({ error: "not found" }, { status: 404 });
		} catch (error) {
			return Response.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500 });
		}
	}

	async #ask(request: Request): Promise<Response> {
		const body = (await request.json()) as { scenario?: string; question?: string };
		const scenario: Scenario = body.scenario === "kill" || body.scenario === "refusal" ? body.scenario : "records";
		const question = body.question ?? "";

		const state = freshState();
		this.#state = state;
		const runId = ++this.#runId;
		const abort = new AbortController();
		this.#abort = abort;

		const model = new ScriptedModel(script(scenario, question));
		const spend = tool({
			name: "get_monthly_spend",
			description: "Read this shop's records for one month and total them. Read-only.",
			parameters: z.object({ month: z.string(), category: z.string().optional() }),
			execute: async (args) => {
				const result = getMonthlySpend(args.month, args.category);
				state.toolCalls.push("get_monthly_spend");
				state.toolResult = result;
				return JSON.stringify(result);
			},
		});
		const agent = new Agent({ name: "ledger-desk", instructions: INSTRUCTIONS, model, tools: [spend] });

		this.ctx.waitUntil(
			run(agent, question, { signal: abort.signal, maxTurns: 5 })
				.then((result) => {
					state.modelCalls = model.calls.length;
					if (runId !== this.#runId) return; // a later run, or the kill, owns the state now
					state.answer = state.toolResult ? answerFromTool(state.toolResult) : textOf(result.finalOutput);
					state.phase = "done";
				})
				.catch(() => {
					state.modelCalls = model.calls.length;
					if (runId !== this.#runId || state.phase !== "running") return;
					state.phase = "lost";
					state.answer = null;
				}),
		);
		return Response.json({ accepted: true }, { status: 202 });
	}

	#kill(): Response {
		// Nothing durable holds this run: aborting it is all the SDK can do, and the state says so.
		this.#runId += 1;
		this.#abort?.abort();
		this.#abort = null;
		const state = this.#state;
		if (state && state.phase !== "done") {
			state.phase = "lost";
			state.answer = null;
			state.killedMidRun = true;
		}
		return Response.json({ killed: true });
	}
}
