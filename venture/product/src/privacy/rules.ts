// Fixed formats a pattern finds better than a model: emails, phones, CNICs, bank and card numbers.
export interface Span {
	readonly label: string;
	readonly start: number;
	readonly end: number;
	readonly score: number;
}

/** Urdu and Arabic digits as 0 to 9, one character for one, so positions stay right. */
const asciiDigits = (text: string) => text.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) & 0xf));

const FORMATS: readonly (readonly [string, RegExp])[] = [
	["private_email", /[^\s@<>()[\]]+@[^\s@<>()[\]]+\.[a-z]{2,}/gi],
	["account_number", /\bPK\d{2}[ -]?[A-Z]{4}(?:[ -]?\d{4}){4}\b/gi],
	["account_number", /(?<!\d)\d{5}-\d{7}-\d(?!\d)/g],
	// A bare 92 with spaces could be an amount, so it counts only unbroken or with hyphens.
	["private_phone", /(?<!\d)(?:\+|00)92[ -]?3\d{2}(?:[ -]?\d){7}(?!\d)|(?<!\d)923\d{9}(?!\d)|(?<!\d)92-3\d{2}-\d{3}-?\d{4}(?!\d)|(?<!\d)03\d{2}(?:[ -]?\d){7}(?!\d)|(?<!\d)0\d{2,3}[ -]?\d{7,8}(?!\d)/g],
	// Unbroken digits only: "500 450 1200" and "2026-12-01 500" are amounts and a date, not an account.
	["account_number", /(?<![\d,.])\d{10,19}(?!\d)/g],
	["account_number", /(?<![\d,.])\d{4}([ -])\d{4}\1\d{4}\1\d{4}(?!\d)/g],
];

/** Four groups of four digits are a card only when the last digit checks out; otherwise they may be four amounts. */
const isCard = (digits: string) => [...digits].reverse().reduce((sum, d, i) => sum + (i % 2 ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][Number(d)]! : Number(d)), 0) % 10 === 0;

export function fixedFormats(text: string): Span[] {
	const plain = asciiDigits(text);
	const found: Span[] = [];
	for (const [label, format] of FORMATS)
		for (const m of plain.matchAll(format)) {
			if (/^\d{4}[ -]\d{4}[ -]\d{4}[ -]\d{4}$/.test(m[0]) && !isCard(m[0].replace(/\D/g, ""))) continue;
			const span = { label, start: m.index, end: m.index + m[0].length, score: 1 };
			if (!found.some((f) => f.start < span.end && span.start < f.end)) found.push(span);
		}
	return found.sort((a, b) => a.start - b.start);
}
