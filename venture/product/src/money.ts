// Exact PKR (KSoR rule 12; spec F9). An amount the owner reports is a positive whole number of
// rupees with its currency, kept as a decimal string and added as bigint: never a float, never
// rounded, never converted. Balances computed from entries may be zero or negative; amounts may not.
export type Pkr = { readonly amount: string; readonly currency: "PKR" };

export type MoneyErrorCode = "NOT_A_NUMBER" | "NOT_POSITIVE" | "NOT_WHOLE_RUPEES" | "NOT_PKR";

export class MoneyError extends Error {
	constructor(
		readonly code: MoneyErrorCode,
		message: string,
	) {
		super(message);
		this.name = "MoneyError";
	}
}

export function pkr(input: string | { amount: string; currency: string }): Pkr {
	const amount = typeof input === "string" ? input : input.amount;
	const currency = typeof input === "string" ? "PKR" : input.currency;
	if (currency !== "PKR") throw new MoneyError("NOT_PKR", `amounts are recorded in PKR only, not ${currency}; nothing is converted`);
	if (typeof amount !== "string") throw new MoneyError("NOT_A_NUMBER", "an amount is a decimal string");
	const text = amount.trim();
	if (/^-\d+(\.\d+)?$/.test(text)) throw new MoneyError("NOT_POSITIVE", `${text} is not a positive amount`);
	if (/^\d+\.\d+$/.test(text)) {
		if (/^\d+\.0+$/.test(text)) return pkr(text.split(".")[0] ?? "");
		throw new MoneyError("NOT_WHOLE_RUPEES", `${text} is not a whole number of rupees; ask the owner`);
	}
	if (!/^\d+$/.test(text)) throw new MoneyError("NOT_A_NUMBER", `${JSON.stringify(text)} is not an amount; ask the owner`);
	const value = BigInt(text);
	if (value <= 0n) throw new MoneyError("NOT_POSITIVE", `${text} is not a positive amount`);
	return { amount: value.toString(), currency: "PKR" };
}

/** Whole rupees as bigint, from a decimal string written by this module or the database. */
export function rupees(amount: string): bigint {
	if (!/^-?\d+$/.test(amount)) throw new MoneyError("NOT_A_NUMBER", `${amount} is not a stored whole-rupee amount`);
	return BigInt(amount);
}

export function sumRupees(amounts: readonly string[]): bigint {
	return amounts.reduce((total, a) => total + rupees(a), 0n);
}

export function formatPkr(value: bigint): string {
	return value.toString();
}

/** For people: 1250 -> "1,250". Grouping only; the value is unchanged. */
export function displayPkr(value: bigint | string): string {
	const text = typeof value === "bigint" ? value.toString() : value;
	const negative = text.startsWith("-");
	const digits = negative ? text.slice(1) : text;
	return `${negative ? "-" : ""}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}
