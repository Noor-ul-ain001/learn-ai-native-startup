// Step 31: where the filter's marks fall in the text. Urdu letters are often split over two tokens,
// which once made the filter refuse every such text. No model here: token sizes are written by hand.
import { expect, it } from "vitest";
import { placeSpans } from "../../privacy-filter/place.ts";

const shown = (text: string, sizes: number[], marked: Parameters<typeof placeSpans>[2]) => placeSpans(text, sizes, marked).map((s) => text.slice(s.start, s.end));

it("hides a whole letter when only half of its bytes are marked", () => {
	// ب ل ا ل are two bytes each; the tokens cut through the second and third letters.
	expect(shown("بلال نے", [3, 2, 3, 5], [{ entity: "B-private_person", index: 0, score: 1 }, { entity: "E-private_person", index: 1, score: 1 }])).toEqual(["بلا"]);
});
it("places the second of two equal names, and leaves spaces out", () => {
	const spans = placeSpans("Ali and Ali", [3, 4, 4], [{ entity: "S-private_person", index: 2, score: 0.9 }]);
	expect(spans).toEqual([{ label: "private_person", start: 8, end: 11, score: 0.9 }]);
});
it("counts an emoji before the name correctly", () => {
	expect(shown("😀 Sana", [2, 2, 5], [{ entity: "S-private_person", index: 2, score: 1 }])).toEqual(["Sana"]);
});
it("keeps two names apart when unmarked text stands between them", () => {
	expect(shown("Ali or Sana", [3, 3, 5], [{ entity: "B-private_person", index: 0, score: 1 }, { entity: "I-private_person", index: 2, score: 1 }])).toEqual(["Ali", "Sana"]);
});
it("gives no answer when the model did not read the whole text", () => {
	expect(() => placeSpans("Ali and Sana", [3], [])).toThrow("whole text");
});
