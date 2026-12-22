// The state both workers report on /state, and the shape the failure tests read.
// The worker keeps the tool's whole result; the tests read `toolTotal`, so an answer's
// number can be checked against the number the tool returned.
import type { MonthlySpend } from "./spend.ts";

export type Phase = "running" | "resuming" | "done" | "lost";

export interface RunState {
	phase: Phase;
	answer: string | null;
	toolCalls: string[];
	modelCalls: number;
	toolResult: MonthlySpend | null;
	resumed: boolean;
	killedMidRun: boolean;
}

export function freshState(): RunState {
	return {
		phase: "running",
		answer: null,
		toolCalls: [],
		modelCalls: 0,
		toolResult: null,
		resumed: false,
		killedMidRun: false,
	};
}

/** What /state returns: the run's state plus the tool's total as a plain number. */
export function report(state: RunState): RunState & { toolTotal: number | null } {
	return { ...state, toolTotal: state.toolResult?.total ?? null };
}
