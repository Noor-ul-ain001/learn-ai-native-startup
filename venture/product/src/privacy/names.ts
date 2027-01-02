// Names, the way shopkeepers write them (step 31). Two layers that the open-weight filter lacks: the
// shop's own customer list, and the words around a name. Measured in docs/privacy-filter-eval.md. Like the
// filter they miss some names, so they are never called anonymization. No flow uses them yet: the founder decides.
import type { Span } from "./rules.ts";

const LETTER = "\\p{L}\\p{M}";
const escaped = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const person = (start: number, end: number): Span => ({ label: "private_person", start, end, score: 1 });
/** Overlapping marks, and marks with only a space or a dot between them, become one. */
function joined(text: string, spans: readonly Span[]): Span[] {
	const out: Span[] = [];
	for (const s of [...spans].sort((a, b) => a.start - b.start || b.end - a.end)) {
		const last = out.at(-1);
		if (last && /^[ .]*$/.test(text.slice(last.end, s.start))) out[out.length - 1] = person(last.start, Math.max(last.end, s.end));
		else out.push(s);
	}
	return out;
}

/** Every word of a customer's name, and their initials, wherever they stand as a whole word. */
export function knownNames(text: string, customers: readonly string[]): Span[] {
	const words = new Set<string>();
	const initials = new Set<string>();
	for (const name of customers) {
		const parts = name.trim().split(/\s+/).filter((w) => [...w].length >= 2);
		for (const w of parts) if ([...w].length >= 3) words.add(escaped(w));
		if (parts.length > 1 && /^[A-Za-z]/.test(name)) initials.add(parts.map((w) => escaped(w[0]!.toUpperCase())).join("\\. ?") + "\\.?");
	}
	const found: Span[] = [];
	const look = (list: Set<string>, flags: string) => {
		if (list.size) for (const m of text.matchAll(new RegExp(`(?<![${LETTER}\\d])(?:${[...list].sort((a, b) => b.length - a.length).join("|")})(?![${LETTER}\\d])`, flags))) found.push(person(m.index, m.index + m[0].length));
	};
	look(words, "giu");
	look(initials, "gu");
	return joined(text, found);
}

// Words that stand where a name could, and are not one.
const NOT_A_NAME = new Set("aaj kal yeh woh is us in un jo sab koi kisi har hisaab udhaar baqi maal saman dukaan dukaandar gaahak customer customers supplier entry order page statement invoice bill total rate rupay paise paison eid ramzan ramadan subah shaam raat din mahina mahine ghar bijli gas pani atta cheeni chawal daal ghee oil doodh chai karachi lahore islamabad multan faisalabad peshawar quetta monthly close call send please received deposit bank transfer cnic the a an and aur ya phir pehle baad abhi number".split(" "));
const NOT_A_NAME_URDU = new Set("آج کل یہ وہ اس جو سب کوئی حساب ادھار باقی مال سامان دکان گاہک نمبر دن مہینے گھر آٹا چینی چاول دال گھی تیل دودھ چائے بجلی گیس روپے پیسے ریٹ بل کل".split(" "));
const isName = (word: string) => !NOT_A_NAME.has(word.toLowerCase()) && !NOT_A_NAME_URDU.has(word);

const CLUES: readonly RegExp[] = [
	// "Tariq bhai", "nadia baji": the word of respect follows the name, in any case of letters.
	/(?<![\p{L}\p{M}])(?<name>[A-Za-z]{3,}(?: [A-Z][a-z]{2,})?)(?= (?:bhai|baji|chacha|chachi|khala|mamu|apa|sahab|sahib|saab|uncle|aunty)\b)/gu,
	// "Mr. Tariq Khan", "Haji Saleem"
	/(?<![\p{L}\p{M}])(?:Mr|Mrs|Ms|Miss|Haji|Hafiz)\.? (?<name>[A-Z][a-z]{2,}(?: [A-Z][a-z]{2,})?)/gu,
	// "Tariq Khan ne", "Sana ko", "Bilal aur": a capital, then a small word that follows people.
	/(?<![\p{L}\p{M}])(?<name>[A-Z][a-z]{2,}(?: [A-Z][a-z]{2,})?)(?= (?:ne|ka|ki|ke|ko|aur)\b)/gu,
	/(?<= aur )(?<name>[A-Z][a-z]{2,}(?: [A-Z][a-z]{2,})?)/gu,
	// "Entry for Tariq Khan", "gawah: Tariq Khan", "ask Tariq Khan"
	/\b(?:for|from|by|ask|gawah:|witness:) (?<name>[A-Z][a-z]{2,} [A-Z][a-z]{2,})/gu,
	// "R.B."
	/(?<![\p{L}\p{M}.])(?<name>[A-Z]\. ?[A-Z]\.)/gu,
	// The same in Urdu script: one or two words before نے, کو, کا, کی, کے
	/(?<![\p{L}\p{M}])(?<name>[\p{Script=Arabic}]{2,}(?: [\p{Script=Arabic}]{2,})?)(?= (?:نے|کو|کا|کی|کے)(?![\p{L}\p{M}]))/gu,
];

/** Names that only the words around them give away, for a customer who isn't on the list yet. */
export function nameClues(text: string): Span[] {
	const found: Span[] = [];
	for (const clue of CLUES)
		for (const m of text.matchAll(clue)) {
			const name = m.groups!.name!;
			const from = m.index + m[0].indexOf(name);
			for (const w of name.matchAll(/\S+/g)) if (isName(w[0])) found.push(person(from + w.index, from + w.index + w[0].length));
		}
	return joined(text, found);
}
