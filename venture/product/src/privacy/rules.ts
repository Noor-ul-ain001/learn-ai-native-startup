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
	["private_phone", /(?<!\d)(?:\+|00)?92[ -]?3\d{2}[ -]?\d{3}[ -]?\d{4}(?!\d)|(?<!\d)03\d{2}[ -]?\d{3}[ -]?\d{4}(?!\d)/g],
	["account_number", /(?<![\d,.])\d(?:[ -]?\d){9,18}(?!\d)/g],
];

export function fixedFormats(text: string): Span[] {
	const plain = asciiDigits(text);
	const found: Span[] = [];
	for (const [label, format] of FORMATS)
		for (const m of plain.matchAll(format)) {
			const span = { label, start: m.index, end: m.index + m[0].length, score: 1 };
			if (!found.some((f) => f.start < span.end && span.start < f.end)) found.push(span);
		}
	return found.sort((a, b) => a.start - b.start);
}
