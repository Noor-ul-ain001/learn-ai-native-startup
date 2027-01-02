// Step 31: names as shopkeepers write them. The shop's own list, then the words around a name.
import { describe, expect, it } from "vitest";
import { knownNames, nameClues } from "../../src/privacy/names.ts";

const marked = (text: string, spans: readonly { start: number; end: number }[]) => spans.map((s) => text.slice(s.start, s.end));
const BOOK = ["Zarmeena Testwala", "زرمینہ ٹیسٹ والا", "Al-Testi"];
const known = (text: string) => marked(text, knownNames(text, BOOK));
const clues = (text: string) => marked(text, nameClues(text));

describe("the shop's own customer list", () => {
	it("finds the full name, one word of it, any case, initials and Urdu script", () => {
		expect(known("Zarmeena Testwala ne 500 diye")).toEqual(["Zarmeena Testwala"]);
		expect(known("zarmeena 3 anday")).toEqual(["zarmeena"]);
		expect(known("Z.T. 450 udhaar")).toEqual(["Z.T."]);
		expect(known("آج زرمینہ کو چینی دی")).toEqual(["زرمینہ"]);
	});
	it("marks whole words only, and leaves amounts alone", () => {
		expect(known("zarmeenabad se maal, 1,850 rupay")).toEqual([]);
	});
	it("reads a name with signs in it as a name, not a pattern, and an empty list as nothing", () => {
		expect(marked("a.c (500)", knownNames("a.c (500)", ["(.*", "+++ [x"]))).toEqual([]);
		expect(known("Al-Testi ka hisaab")).toEqual(["Al-Testi"]);
		expect(knownNames("Zarmeena", [])).toEqual([]);
	});
});
describe("the words around a name", () => {
	it("finds a person who isn't on the list", () => {
		expect(clues("Zarmeena bhai ka hisaab dekh lo")).toEqual(["Zarmeena"]);
		expect(clues("Zarmeena Testwala ne 500 diye")).toEqual(["Zarmeena Testwala"]);
		expect(clues("Received from Mr. Zarmeena Testwala")).toEqual(["Zarmeena Testwala"]);
		expect(clues("آج زرمینہ کو چینی دی")).toEqual(["زرمینہ"]);
	});
	it("doesn't take a day, a good or a bill for a person", () => {
		for (const t of ["Udhaar ki had 5,000", "Customer ka number", "آٹا کا ریٹ", "Bijli ka bill 8,400", "Eid ke baad"]) expect(clues(t), t).toEqual([]);
	});
});
