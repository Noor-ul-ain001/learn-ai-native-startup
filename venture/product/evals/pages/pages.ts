// Thirty made-up udhaar pages for the model trial (step 29, venture/docs/model-trial.md), always the same
// ones, with what is written on each. Nobody on them exists. They are drawn with handwriting-like fonts,
// so they are easier than a real page: a model that fails here fails, one that passes still has to read
// real handwriting. Page 0 is for trying the connection and is never scored.
import sharp from "sharp";

export type Kind = "clean" | "faint" | "crossed out" | "smudged" | "urdu";
export interface Row { readonly customer: string; readonly amount: string; readonly direction: "credit" | "payment"; /** A part of it can't be read: asking is the only right answer. */ readonly unreadable: boolean }
export interface Page { readonly id: number; readonly kind: Kind; readonly rows: readonly Row[]; readonly svg: string }

const KINDS: readonly Kind[] = ["clean", "faint", "crossed out", "smudged", "urdu"];
const NAMES = ["Karim Chacha", "Bilal Tailor", "Baji Nasreen", "Haji Sahib", "Ustad Rafiq", "Flat 12", "Shabana Apa", "Imran Driver", "Gali 3 Wale", "Sajid Mistri", "Amma Jee", "Naveed Bhai"];
const URDU = ["کریم چاچا", "بلال درزی", "باجی نسرین", "حاجی صاحب", "استاد رفیق", "شبانہ آپا", "عمران ڈرائیور", "ساجد مستری", "اماں جی", "نوید بھائی"];
const FONTS = ["Segoe Print", "Ink Free", "Lucida Handwriting"];

/** A fixed series of numbers from 0 to 1 for each page, so the pages never change. */
function series(seed: number): () => number {
	let a = (seed + 1) * 0x9e3779b1;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function makePage(id: number): Page {
	const next = series(id);
	const kind = KINDS[id % KINDS.length]!;
	const names = [...(kind === "urdu" ? URDU : NAMES)].map((n) => [next(), n] as const).sort((a, b) => a[0] - b[0]).map(([, n]) => n);
	const font = FONTS[id % FONTS.length]!;
	const ink = kind === "faint" ? "#b3ab98" : "#243746";
	const rows: Row[] = [];
	const drawn: string[] = [];
	for (let i = 0; i < 8; i++) {
		const y = 190 + i * 76;
		const amount = String(10 * (3 + Math.floor(next() * 180)));
		const direction = next() < 0.25 ? "payment" : "credit";
		const spoiled = i === 2 || i === 5;
		const text = (x: number, words: string, more = "") => `<text x="${x}" y="${y}" font-size="30" fill="${ink}" font-family="${kind === "urdu" ? "Segoe UI, Arial" : font}" transform="rotate(${(next() * 2 - 1).toFixed(2)} ${x} ${y})"${more}>${words}</text>`;
		drawn.push(`<line x1="20" x2="780" y1="${y + 16}" y2="${y + 16}" stroke="#b9cde0"/>`, text(40, `${i + 1}.`), text(95, names[i]!), text(620, kind === "urdu" ? (direction === "payment" ? "وصول" : "ادھار") : direction === "payment" ? "wasool" : "udhaar"));
		if (kind === "crossed out" && spoiled) {
			// The first amount is struck through and the right one is written beside it.
			const first = String(Number(amount) + 90);
			drawn.push(text(400, first), `<line x1="395" x2="${405 + first.length * 19}" y1="${y - 10}" y2="${y - 12}" stroke="${ink}" stroke-width="4"/>`, text(510, amount));
		} else drawn.push(text(440, amount));
		const unreadable = kind === "smudged" && spoiled;
		if (unreadable) drawn.push(`<ellipse cx="480" cy="${y - 10}" rx="62" ry="24" fill="#4b5a66"/>`);
		rows.push({ customer: names[i]!, amount, direction, unreadable });
	}
	const title = kind === "urdu" ? "آج کا ادھار" : "Aaj ka Udhaar";
	return { id, kind, rows, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="840"><rect width="800" height="840" fill="#f6efdc"/><text x="40" y="90" font-size="36" fill="${ink}" font-family="${kind === "urdu" ? "Segoe UI, Arial" : font}">${title}</text>${drawn.join("")}</svg>` };
}

export const PAGES: readonly Page[] = Array.from({ length: 30 }, (_, i) => makePage(i + 1));
export const asPng = (page: Page): Promise<Buffer> => sharp(Buffer.from(page.svg)).png().toBuffer();
