// The first typed tool (step 44, docs/typed-tools/written-amount.md): the way shops write an amount, as
// digits. Code, not a model. It changes how an amount is written and never how much it is.
const WESTERN = /[\u06F0-\u06F9\u0660-\u0669]/g;
const GROUPED = /^\d{1,3}(?:,\d{2,3})*,\d{3}$/;

/** The same amount in plain digits, or null when the writing could mean more than one amount. */
export function writtenAmount(text: string): string | null {
	const plain = text
		.replace(WESTERN, (c) => String(c.charCodeAt(0) & 0xf))
		.trim()
		.replace(/^(?:rs\.?|pkr|روپے)\s*/i, "")
		.replace(/\s*(?:\/[-=]|rs\.?|pkr|rupees?|روپے)$/i, "")
		.trim();
	if (/^\d+$/.test(plain)) return plain;
	return GROUPED.test(plain) ? plain.replaceAll(",", "") : null;
}
