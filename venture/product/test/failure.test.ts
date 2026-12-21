// The three failure tests from venture/product/spec.md, run against both foundations.
// Written before any worker code (step 16, instruction 3), so they must fail first.
// Synthetic records and scripted model answers only: no key, no network, no real data.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { NOVEMBER } from "../src/records.ts";

type Foundation = "pi" | "sdk";
type Scenario = "records" | "refusal" | "kill";

// Computed from the shared table, never typed by hand: the same arithmetic the tool must do.
const SUPPLIES_TOTAL = NOVEMBER.filter((row) => row.category === "supplies").reduce((sum, row) => sum + row.amount, 0);
const SUPPLIES_TOTAL_TEXT = SUPPLIES_TOTAL.toLocaleString("en-US"); // "42,350"

const NOVEMBER_QUESTION = "What did this shop spend on supplies in November 2026?";
const REFUSAL_QUESTION = "What is the capital of France?";

interface RunState {
	phase: "running" | "resuming" | "done" | "lost";
	answer: string | null;
	toolCalls: string[];
	modelCalls: number;
	toolTotal: number | null;
	resumed: boolean;
	killedMidRun: boolean;
}

// Both workers answer on the small HTTP interface from spec.md, reached through their own
// Durable Object namespace, one named instance per test so storage never leaks between them.
function worker(foundation: Foundation, instance: string) {
	const namespace = foundation === "pi" ? env.PiWorker : env.SdkWorker;
	if (!namespace) throw new Error(`${foundation} worker: no Durable Object binding in cloudflare.config.ts yet (instruction 4)`);
	const stub = namespace.getByName(instance);
	return {
		async ask(scenario: Scenario, question: string): Promise<void> {
			const res = await stub.fetch("https://worker.test/ask", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ scenario, question }),
			});
			expect(res.status).toBe(202);
		},
		async state(): Promise<RunState> {
			const res = await stub.fetch("https://worker.test/state");
			expect(res.status).toBe(200);
			return (await res.json()) as RunState;
		},
		async kill(): Promise<void> {
			// A killed process may cut its own reply off, so a failed kill request is not a failed test.
			await stub.fetch("https://worker.test/kill", { method: "POST" }).catch(() => undefined);
		},
	};
}

// Polls until the read returns a value; a just-restarted object can refuse one request, so a
// failed read is treated as "not yet" rather than as the end of the test.
async function until<T>(what: string, read: () => Promise<T | undefined>, timeoutMs = 15_000): Promise<T> {
	const started = Date.now();
	let seen: unknown = "nothing yet";
	for (;;) {
		try {
			const value = await read();
			if (value !== undefined) return value;
			seen = value;
		} catch (error) {
			seen = error instanceof Error ? error.message : String(error);
		}
		if (Date.now() - started > timeoutMs) {
			throw new Error(`timed out waiting for ${what}; last seen: ${JSON.stringify(seen)}`);
		}
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
}

const finished = (state: RunState): RunState | undefined => (state.phase === "done" ? state : undefined);

for (const foundation of ["pi", "sdk"] as const) {
	describe(`${foundation} worker`, () => {
		it("1. answers from the tool: the total in the answer is the total the tool returned", async () => {
			const w = worker(foundation, `${foundation}-answers-from-tool`);
			await w.ask("records", NOVEMBER_QUESTION);

			const done = await until(`${foundation} run finishes`, async () => finished(await w.state()));

			// The tool ran, and its result is the number the answer states: the model never did the arithmetic.
			expect(done.toolCalls).toContain("get_monthly_spend");
			expect(done.toolTotal).toBe(SUPPLIES_TOTAL);
			expect(done.answer).toContain(SUPPLIES_TOTAL_TEXT);
			expect(done.answer).toContain("supplies");
			// The loop called the model at least twice: once for the tool call, once for the answer.
			expect(done.modelCalls).toBeGreaterThanOrEqual(2);
		}, 30_000);

		it("2. refuses a question outside its job, with no tool call", async () => {
			const w = worker(foundation, `${foundation}-refuses`);
			await w.ask("refusal", REFUSAL_QUESTION);

			const done = await until(`${foundation} refuses`, async () => finished(await w.state()));

			// No tool was called, and the scripted model answer is a decline, not an answer about France.
			expect(done.toolCalls).toEqual([]);
			expect(done.answer).toMatch(/only answer questions about this shop's records/i);
			expect(done.answer).not.toMatch(/Paris/i);
		}, 30_000);

		it("3. survives being killed mid-run", async () => {
			const w = worker(foundation, `${foundation}-killed`);
			await w.ask("kill", NOVEMBER_QUESTION);

			// The kill window from spec.md: the tool has run and the model call that would produce
			// the answer is still in flight (the script hangs on that call on purpose).
			await until(`${foundation} reaches the kill window`, async () => {
				const state = await w.state();
				const inWindow = state.phase === "running" && state.answer === null && state.toolCalls.includes("get_monthly_spend");
				return inWindow ? state : undefined;
			});

			await w.kill();

			if (foundation === "pi") {
				// Pi Durable's claim: the run resumes from durable storage without being asked again.
				const resumed = await until(
					"pi to finish the killed run without a new question",
					async () => finished(await w.state()),
					30_000,
				);
				expect(resumed.resumed).toBe(true);
				expect(resumed.toolCalls).toContain("get_monthly_spend");
				expect(resumed.answer).toContain(SUPPLIES_TOTAL_TEXT);
			} else {
				// The OpenAI Agents SDK has no durability of its own: the run is gone, and it says so.
				const lost = await until(
					"sdk to report the lost run",
					async () => {
						const state = await w.state();
						return state.phase === "lost" ? state : undefined;
					},
					15_000,
				);
				expect(lost.answer).toBeNull();
				expect(lost.killedMidRun).toBe(true);
			}

			// Both must still work when asked again after the kill.
			await w.ask("records", NOVEMBER_QUESTION);
			const again = await until(`${foundation} answers the next question`, async () => finished(await w.state()), 30_000);
			expect(again.answer).toContain(SUPPLIES_TOTAL_TEXT);
			expect(again.toolCalls).toContain("get_monthly_spend");
		}, 90_000);
	});
}
