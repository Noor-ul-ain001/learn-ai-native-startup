// Recorded model answers for the worker's hard tests (book lesson 33.6): what the model would say
// at each turn, played back by Pi's faux provider so the tests need no key and no network. The
// final turn of each script writes its answer from the tool's result, as the instructions require:
// the numbers come from the tool, never from the model.
import { fauxAssistantMessage, fauxToolCall, type FauxResponseStep } from "@earendil-works/pi-ai/providers/faux";
import { displayPkr } from "../money.ts";

export type Scenario = "ask-balance" | "ask-balance-twice" | "confirm-day" | "confirm-day-rejected" | "confirm-day-expired";

export const SCENARIOS: readonly Scenario[] = ["ask-balance", "ask-balance-twice", "confirm-day", "confirm-day-rejected", "confirm-day-expired"];

type Message = { role?: string; content?: unknown };

/** The text of the newest message with this role in the model's context. */
export function lastText(context: { messages?: readonly unknown[] }, role: string): string {
	const messages = (context.messages ?? []) as Message[];
	for (let i = messages.length - 1; i >= 0; i--) {
		const m = messages[i]!;
		if (m.role !== role) continue;
		if (typeof m.content === "string") return m.content;
		if (Array.isArray(m.content)) {
			return (m.content as { type?: string; text?: string }[])
				.filter((b) => b.type === "text" && typeof b.text === "string")
				.map((b) => b.text)
				.join("");
		}
	}
	return "";
}

function toolOutput(context: { messages?: readonly unknown[] }): Record<string, unknown> {
	try {
		return JSON.parse(lastText(context, "toolResult")) as Record<string, unknown>;
	} catch {
		return {};
	}
}

/** The model's final words, written from the tool's result. */
const answer: FauxResponseStep = (context) => {
	const out = toolOutput(context);
	if (out.balance && typeof out.balance === "object") {
		const b = out.balance as { amount: string };
		return fauxAssistantMessage(`${String(out.account)} owes Rs ${displayPkr(b.amount)} for ${String(out.month)}, from the confirmed entries as of ${String(out.asOf)}.`);
	}
	if (out.dayStatus === "confirmed") return fauxAssistantMessage(`Done: ${String(out.day)} is confirmed with ${String(out.entries)} entries.`);
	if (out.rejected) return fauxAssistantMessage(`${String(out.day)} was not confirmed: you rejected it${out.reason ? ` (${String(out.reason)})` : ""}. Nothing was recorded.`);
	if (out.expired) return fauxAssistantMessage(`The approval link for ${String(out.day)} expired, so the day is not confirmed and nothing was recorded. I can send you a new link.`);
	return fauxAssistantMessage(`I could not finish that: ${String(out.code ?? "unknown")}.`);
};

const call = (name: string, args: Parameters<typeof fauxToolCall>[1]): FauxResponseStep => fauxAssistantMessage([fauxToolCall(name, args)], { stopReason: "toolUse" });
const balance = (month: string, account: string) => call("ask_books", { month, query: { kind: "customer_balance", account } });

export function script(scenario: Scenario, day: string): FauxResponseStep[] {
	const month = day.slice(0, 7);
	switch (scenario) {
		case "ask-balance":
			return [balance(month, "C01"), answer];
		case "ask-balance-twice":
			return [balance(month, "C01"), answer, balance(month, "C02"), answer];
		default:
			return [call("confirm_day", { day, corrections: [], duplicateAnswers: [] }), answer];
	}
}
