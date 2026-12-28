// What a worker is given for one assignment (step 29): its instructions, then the case, then the shop's
// memory, inside a token budget. A part that belongs to another shop stops the work.
export interface ContextPart {
	readonly name: string;
	/** Null for instructions, which belong to no shop. */
	readonly companyId: string | null;
	readonly text: string;
	/** A required part is never dropped or cut. Others are dropped whole, last first. */
	readonly required: boolean;
}
/** A rough count on the high side: Urdu and Roman Urdu take more tokens for each letter than English. */
export const estimateTokens = (text: string) => Math.ceil(text.length / 2.5);

export function planContext(companyId: string, parts: readonly ContextPart[], budgetTokens: number): { text: string; tokens: number; dropped: string[] } {
	for (const p of parts) if (p.companyId !== null && p.companyId !== companyId) throw new Error(`${p.name} belongs to another shop`);
	let left = budgetTokens - parts.filter((p) => p.required).reduce((n, p) => n + estimateTokens(p.text), 0);
	if (left < 0) throw new Error("the required context is over the budget");
	const dropped: string[] = [];
	const kept = parts.filter((p) => {
		if (p.required) return true;
		const cost = estimateTokens(p.text);
		if (cost > left) {
			dropped.push(p.name);
			return false;
		}
		left -= cost;
		return true;
	});
	return { text: kept.map((p) => p.text).join("\n\n"), tokens: budgetTokens - left, dropped };
}
