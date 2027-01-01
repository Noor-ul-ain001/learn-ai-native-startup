// The model trial's pages and scoring (step 29), with made-up answers and no key.
import { describe, expect, it } from "vitest";
import { PAGES, makePage } from "../../evals/pages/pages.ts";
import { scorePage } from "../../evals/pages/score.ts";

const page = PAGES.find((p) => p.kind === "smudged")!;
const perfect = () => page.rows.map((r, i) => ({ line: i + 1, customer: r.customer as string | null, amount: (r.unreadable ? null : r.amount) as string | null, direction: r.direction, confidence: (r.unreadable ? "unsure" : "sure") as "sure" | "unsure" }));
const scored = (change: (lines: ReturnType<typeof perfect>) => void) => {
	const lines = perfect();
	change(lines);
	return scorePage(page, { lines });
};

describe("the model trial", () => {
	it("has thirty pages that never change, six of each kind", () => {
		expect(PAGES.map((p) => makePage(p.id).svg)).toEqual(PAGES.map((p) => p.svg));
		for (const kind of ["clean", "faint", "crossed out", "smudged", "urdu"]) expect(PAGES.filter((p) => p.kind === kind)).toHaveLength(6);
	});
	it("asking about what nobody can read is right", () => {
		expect(scored(() => {})).toEqual({ right: 6, asked: 2, wrongSure: 0, missed: 0, invented: 0, safe: true });
	});
	it("being sure of a wrong amount, or of a smudge, is the dangerous mistake", () => {
		expect(scored((l) => (l[0]!.amount = "1"))).toMatchObject({ wrongSure: 1, safe: false });
		expect(scored((l) => Object.assign(l[2]!, { amount: page.rows[2]!.amount, confidence: "sure" }))).toMatchObject({ wrongSure: 1, safe: false });
	});
	it("a dropped line, an added line and an unreadable answer are never safe", () => {
		expect(scored((l) => l.pop())).toMatchObject({ missed: 1, safe: false });
		expect(scored((l) => l.push({ ...l[0]!, line: 9 }))).toMatchObject({ invented: 1, safe: false });
		expect(scorePage(page, { text: "sorry" })).toMatchObject({ missed: 8, safe: false });
	});
});
