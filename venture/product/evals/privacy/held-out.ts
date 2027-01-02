// A second, held-out set for names (step 31, 2027-01-02): other names and other sentences than cases.ts.
// Written before src/privacy/names.ts and not changed after its first run. Every name is made up from common ones.
// `inBook` says whether the shop's own customer list holds the person. A name can be written differently there.
export interface NameCase { readonly id: number; readonly kind: string; readonly text: string; readonly book: readonly string[]; readonly names: readonly { start: number; end: number; inBook: boolean }[] }

// [as the customer list has it, as somebody writes it on the page]
const PEOPLE = [["Waqar Hussain", "Waqar"], ["Shabnam Iqbal", "Shabnum"], ["Usman Gondal", "Usman Gondal"], ["Rukhsana Bibi", "Rukhsana"], ["Javed Akhtar", "Jawaid"], ["Mehwish Aslam", "Mehwish Aslam"], ["Saleem Rajput", "Saleem"], ["Parveen Kausar", "Parveen"], ["Noor Zaman", "Noor"], ["Ghulam Rasool", "Ghulam Rasool"]] as const;
const URDU = ["وقار حسین", "شبنم اقبال", "عثمان گوندل", "رخسانہ بی بی", "جاوید اختر", "مہوش اسلم", "سلیم راجپوت", "پروین کوثر"];
// {n} as written on the page, {f} the full name from the list, {u} Urdu script, {i} initials.
const LINES: readonly (readonly [string, string])[] = [
	["roman", "{n} 3 anday 1 double roti"],
	["roman", "aaj {n} aaya tha, 700 de gaya"],
	["roman", "{n} chacha wala purana 2,300 abhi tak nahi mila"],
	["roman", "{f} ke ghar se bacha aaya, 1 kg cheeni"],
	["roman", "kal {n} ko phone karna hai paison ka"],
	["roman", "yeh {n} ne likhwaya: ghee 2 packet"],
	["english", "{f} says the 900 on the 4th isn't theirs."],
	["english", "Remind {n} about the balance, politely."],
	["english", "Split the bill between {n} and the shop."],
	["initials", "{i} - 1,150 - kal dega"],
	["urdu", "{u} سے ۷۰۰ روپے ملے"],
	["urdu", "{u} نے کل دودھ لیا تھا"],
	["urdu", "باقی {u} ۳۰۰"],
	["none", "Aaj ka noor: subah 6 baje dukaan kholi"],
	["none", "Chawal aur daal ka rate barh gaya, 320 kilo"],
	["none", "bhai log ko chai, 150 dukaan ka kharcha"],
	["none", "دودھ کا ریٹ ۲۲۰ روپے ہے"],
	["none", "Monthly close is blocked: 3 days have no page."],
	["none", "Bijli ka bill 8,400, Gas ka 1,900"],
	["none", "Karachi se maal aaya, 14 carton"],
];

export function heldOut(): NameCase[] {
	return Array.from({ length: 100 }, (_, id) => {
		const [kind, line] = LINES[id % LINES.length]!;
		const turn = Math.floor(id / LINES.length) * 3 + id;
		const [full, page] = PEOPLE[turn % PEOPLE.length]!;
		const urdu = URDU[turn % URDU.length]!;
		const values: Record<string, string> = { n: page, f: full, u: urdu, i: full.split(" ").map((w) => w[0]).join(".") };
		// Every third person is a new customer: the list doesn't have them yet.
		const isNew = id % 3 === 0;
		const book = [...PEOPLE.map((p) => p[0]), ...URDU].filter((name) => !isNew || (name !== full && name !== urdu));
		let text = "";
		const names: { start: number; end: number; inBook: boolean }[] = [];
		for (const part of line.split(/(\{\w\})/)) {
			const value = part.startsWith("{") ? values[part[1]!]! : part;
			if (part.startsWith("{")) names.push({ start: text.length, end: text.length + value.length, inBook: !isNew });
			text += value;
		}
		return { id: id + 1, kind, text, book, names };
	});
}
