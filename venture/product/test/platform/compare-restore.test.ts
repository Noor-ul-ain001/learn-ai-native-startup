// Step 35: the restore drill's comparison, on made-up counts. No database.
import { describe, expect, it } from "vitest";
import { compareBooks, type Books } from "../../scripts/compare-restore.ts";

const counts = { entries: 10, statements: 2, audit: 20, usage: 5 };
const books = (over: Partial<Books> = {}): Books => ({ counts, months: [{ shop: "shop-a", month: "2026-11", entries: 6, print: "aa" }, { shop: "shop-b", month: "2026-11", entries: 4, print: "bb" }], ...over });

describe("a restored copy beside the live books", () => {
	it("passes when every month is the same", () => expect(compareBooks(books(), books())).toEqual({ same: 2, grown: 0, problems: [] }));
	it("allows entries added since the copy", () => {
		const live = books({ counts: { ...counts, entries: 11 }, months: [{ shop: "shop-a", month: "2026-11", entries: 7, print: "ac" }, books().months[1]!] });
		expect(compareBooks(live, books())).toEqual({ same: 1, grown: 1, problems: [] });
	});
	it("reports a month whose lines changed, one that is gone, and more rows than the live books", () => {
		const changed = books({ months: [{ ...books().months[0]!, print: "zz" }] });
		expect(compareBooks(changed, books()).problems).toHaveLength(2);
		expect(compareBooks(books(), books({ counts: { ...counts, audit: 21 } })).problems[0]).toContain("audit");
	});
	it("doesn't call an empty copy a good one", () => expect(compareBooks(books(), books({ months: [] })).problems).toHaveLength(1));
});
