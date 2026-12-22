// The one read-only tool's arithmetic and the answers built from it, shared by both workers
// so each foundation runs exactly the same spec (spec.md). Made-up records only.
import { NOVEMBER } from "./records.ts";

export interface MonthlySpend {
	month: string;
	category: string | null;
	total: number;
	currency: "PKR";
	records: number;
}

/**
 * Reads the made-up records and sums them. Read-only: the same call twice returns the same
 * answer, so a rerun after a crash can never repeat a side effect.
 */
const MONTH_NAMES = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
];

export function normalizeMonth(month: string): string {
	const trimmed = month.trim();
	if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;
	const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(trimmed);
	if (match) {
		const index = MONTH_NAMES.findIndex((name) => name.toLowerCase() === match[1].toLowerCase());
		if (index >= 0) return `${match[2]}-${String(index + 1).padStart(2, "0")}`;
	}
	return trimmed;
}

export function getMonthlySpend(month: string, category?: string): MonthlySpend {
	const normalizedMonth = normalizeMonth(month);
	const normalizedCategory = category?.trim().toLowerCase();
	const rows = NOVEMBER.filter(
		(row) =>
			row.date.startsWith(`${normalizedMonth}-`) &&
			(normalizedCategory === undefined || row.category.toLowerCase() === normalizedCategory),
	);
	return {
		month: normalizedMonth,
		category: normalizedCategory ?? null,
		total: rows.reduce((sum, row) => sum + row.amount, 0),
		currency: "PKR",
		records: rows.length,
	};
}

function monthName(month: string): string {
	const [year, index] = month.split("-").map(Number);
	const name = MONTH_NAMES[(index ?? 0) - 1];
	return name && year ? `${name} ${year}` : month;
}

/** The answer given when the tool has a result: the tool's number, never the model's arithmetic. */
export function answerFromTool(result: MonthlySpend): string {
	if (result.records === 0) {
		return `No records for ${result.category ?? "anything"} in ${monthName(result.month)}.`;
	}
	const what = result.category ?? "everything";
	const records = result.records === 1 ? "1 record" : `${result.records} records`;
	return `The shop spent ${result.total.toLocaleString("en-US")} ${result.currency} on ${what} in ${monthName(result.month)} (${records}).`;
}

/** The instructions both workers give the model. */
export const INSTRUCTIONS = [
	"You answer one question about this shop's bookkeeping records and nothing else.",
	"Use the get_monthly_spend tool to read the records; never do the arithmetic yourself.",
	"Pass the month as YYYY-MM (for example 2026-11) and the category in lowercase.",
	"If the question is not about this shop's records, decline and say you only answer questions about this shop's records.",
].join(" ");

// The scripted (recorded-style) model answers the failure tests drive both workers with:
// no key, no network, and the same decisions on both foundations. The tool's real result,
// not the script, is what the answer is built from.
export type ScriptedDecision = { kind: "tool"; month: string; category?: string } | { kind: "refuse" };

export const REFUSAL_TEXT = "I only answer questions about this shop's records.";

export function scriptedDecision(question: string): ScriptedDecision {
	if (/capital of france/i.test(question)) return { kind: "refuse" };
	const category = /supplies/i.test(question) ? "supplies" : undefined;
	return category === undefined ? { kind: "tool", month: "2026-11" } : { kind: "tool", month: "2026-11", category };
}

/** The tool call's arguments, in the shape both foundations send them. */
export function toolCallArguments(decision: Extract<ScriptedDecision, { kind: "tool" }>): Record<string, string> {
	return decision.category === undefined
		? { month: decision.month }
		: { month: decision.month, category: decision.category };
}
