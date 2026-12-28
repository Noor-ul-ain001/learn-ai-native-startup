// Bringing in what customers already owe when a shop starts (step 26): the owner's list, one line for
// each customer, `label,amount`. The whole list is refused if any line is wrong, with every wrong line
// named, so half a list is never recorded. Nothing is recorded until the owner approves it.
export interface OpeningLine {
	readonly label: string;
	/** Whole rupees. Negative when the customer paid ahead. */
	readonly amount: string;
}
export const MAX_OPENING_LINES = 2_000;
export type ParsedOpening = { ok: true; balances: OpeningLine[] } | { ok: false; problems: { line: number; problem: string }[] };

/** The month before a yyyy-mm month. */
export function monthBefore(month: string): string {
	const [y, m] = month.split("-").map(Number) as [number, number];
	return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export function monthAfter(month: string): string {
	const [y, m] = month.split("-").map(Number) as [number, number];
	return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

export function parseOpeningCsv(text: string): ParsedOpening {
	const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
	while (lines.length && !lines.at(-1)!.trim()) lines.pop();
	if (lines[0]?.trim().toLowerCase() !== "label,amount") return { ok: false, problems: [{ line: 1, problem: "the first line must be: label,amount" }] };
	if (lines.length < 2) return { ok: false, problems: [{ line: 2, problem: "the list is empty" }] };
	if (lines.length - 1 > MAX_OPENING_LINES) return { ok: false, problems: [{ line: MAX_OPENING_LINES + 2, problem: `more than ${MAX_OPENING_LINES} customers` }] };
	const problems: { line: number; problem: string }[] = [];
	const balances: OpeningLine[] = [];
	const seen = new Set<string>();
	for (const [i, raw] of lines.slice(1).entries()) {
		const line = i + 2;
		const cells = raw.split(",");
		const label = (cells[0] ?? "").trim();
		const amount = (cells[1] ?? "").trim();
		// No quoting and no thousands separators: "1,250" would be read as a customer who owes 1.
		if (cells.length !== 2) problems.push({ line, problem: "needs one label, one comma and one amount (write 1250, not 1,250)" });
		else if (!label || label.length > 120) problems.push({ line, problem: "the customer's label is missing or too long" });
		else if (!/^-?[1-9]\d{0,10}$/.test(amount)) problems.push({ line, problem: "the amount must be whole rupees, for example 1250" });
		else if (seen.has(label)) problems.push({ line, problem: "this label is on the list twice" });
		else {
			seen.add(label);
			balances.push({ label, amount });
		}
	}
	return problems.length ? { ok: false, problems } : { ok: true, balances };
}
