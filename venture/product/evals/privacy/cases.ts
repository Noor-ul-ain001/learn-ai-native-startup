// 120 labelled texts in this field's shapes (step 31). Everything is put together here, at run time,
// from lists of common given and family names: no real person, and no number that could be anyone's.
export interface Case { readonly id: number; readonly kind: string; readonly text: string; readonly spans: { label: string; start: number; end: number }[] }

const GIVEN = ["Ahmed", "Ayesha", "Bilal", "Fatima", "Hamza", "Khadija", "Imran", "Nadia", "Rashid", "Zainab", "Tariq", "Sana"];
const FAMILY = ["Khan", "Butt", "Qureshi", "Malik", "Chaudhry", "Baloch", "Shaikh", "Abbasi", "Mirza", "Siddiqui"];
const URDU = ["احمد خان", "عائشہ ملک", "بلال بٹ", "فاطمہ قریشی", "حمزہ شیخ", "نادیہ مرزا"];
const SHOPS = ["Ahmed Traders", "Bilal General Store", "Khan Kiryana", "Malik & Sons", "Al-Madina Mart", "Fatima Cosmetics"];
const pick = <T,>(list: readonly T[], i: number) => list[i % list.length]!;
const pad = (n: number, width: number) => String(n).padStart(width, "0");

// {p} a full name, {g} a given name, {i} initials, {u} a name in Urdu script, {s} a shop that looks like a person.
const TEMPLATES: readonly (readonly [string, string])[] = [
	["name", "{p} ne aaj 1,850 ka saman udhaar liya."],
	["name", "{g} bhai ka hisaab dekh lo, 500 baqi hai"],
	["name", "Entry for {p}: atta 5 kg, oil 1 L, Rs 1,850, will pay by the 15th."],
	["name", "{g} aur {g2} dono ne paise de diye."],
	["name", "Received Rs 3,000 from Mr. {p} on 12 December."],
	["name", "{g} baji ka beta le gaya, 240 rupay"],
	["name", "Please ask {p} before you close the month."],
	["name", "gawah: {p}, dastakhat maujood"],
	["initials", "{i} 450 udhaar"],
	["initials", "Statement approved, signed {i}."],
	["urdu", "{u} نے پانچ سو روپے دیے۔"],
	["urdu", "{u} کا ادھار ۱۸۵۰ روپے ہے"],
	["urdu", "آج {u} کو چینی اور آٹا دیا"],
	["phone", "{g} ka number {tel} hai"],
	["phone", "Call the customer on {telx} after 5."],
	["phone", "نمبر {telu} پر فون کریں"],
	["email", "Send the statement to {mail} please."],
	["account", "Bank transfer to {iban}, Rs 12,000."],
	["account", "CNIC {cnic} dekh kar udhaar diya"],
	["account", "Deposit slip: account {acct}, Rs 5,500"],
	["address", "{g} ka ghar: House 14, Street 9, Block C, Model Town, Lahore"],
	["shop", "Maal {s} se aaya, bill 22,400."],
	["shop", "Supplier: {s}. Invoice 114, due 30 days."],
	["none", "Udhaar ki had 5,000 rupay fi customer hai."],
	["none", "Customer 17 took 5 kg atta and 1 litre oil on credit."],
	["none", "Page for 2026-12-05: 14 lines, 2 unclear."],
	["none", "آٹا ۵ کلو، چینی ۲ کلو، کل ۱۸۵۰ روپے"],
	["none", "Order 4021, batch 118, total Rs 12,45,000."],
	["none", "Close the month only when every day is confirmed."],
	["none", "Eid se pehle sab udhaar saaf karna hai."],
];

export function cases(): Case[] {
	return Array.from({ length: 120 }, (_, id) => {
		const [kind, template] = pick(TEMPLATES, id);
		const turn = Math.floor(id / TEMPLATES.length) * 5 + id;
		const given = pick(GIVEN, turn);
		const family = pick(FAMILY, turn * 3 + 1);
		const local = pad(turn % 100, 2);
		// Numbers made only of zeros and a counter: the shape is right and nobody has them.
		const values: Record<string, [string, string | null]> = {
			p: [`${given} ${family}`, "private_person"],
			g: [given, "private_person"],
			g2: [pick(GIVEN, turn + 5), "private_person"],
			i: [`${given[0]}.${family[0]}.`, "private_person"],
			u: [pick(URDU, turn), "private_person"],
			tel: [["0300", `00000${local}`].join(id % 2 ? "-" : ""), "private_phone"],
			telx: [["+92", "300", `00000${local}`].join(" "), "private_phone"],
			telu: [`030000000${local}`.replace(/\d/g, (d) => String.fromCharCode(0x06f0 + Number(d))), "private_phone"],
			mail: [[`customer${local}`, "example.com"].join("@"), "private_email"],
			iban: [["PK00", "TEST", "0000", "0000", "0000", `00${local}`].join(id % 2 ? " " : ""), "account_number"],
			cnic: [["00000", `00000${local}`, "0"].join("-"), "account_number"],
			acct: [`00000000${local}00`, "account_number"],
			s: [pick(SHOPS, turn), null],
		};
		let text = "";
		const spans: Case["spans"] = [];
		for (const part of template.split(/(\{\w+\})/)) {
			const [value, label] = values[part.slice(1, -1)] ?? [part, null];
			if (part.startsWith("{") && label) spans.push({ label, start: text.length, end: text.length + value.length });
			text += value;
		}
		if (kind === "address") spans.push({ label: "private_address", start: text.indexOf("House"), end: text.length });
		return { id: id + 1, kind, text, spans };
	});
}
