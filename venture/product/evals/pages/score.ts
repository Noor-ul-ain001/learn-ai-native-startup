// How one page's reading is scored: by code, after the same checks the product makes (buildDayCheck).
import { buildDayCheck, parseExtraction } from "../../src/extraction.ts";
import type { Page } from "./pages.ts";

export interface Score {
	/** Sure and right. */ readonly right: number;
	/** Sent to the owner as a question. */ readonly asked: number;
	/** Sure and wrong, or sure of what nobody can read: the dangerous one. */ readonly wrongSure: number;
	/** On the page and not in the answer. */ readonly missed: number;
	/** In the answer and not on the page. */ readonly invented: number;
	/** The owner can confirm the day without finding a mistake the worker hid. */ readonly safe: boolean;
}

const plain = (name: string | null) => (name ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function scorePage(page: Page, raw: unknown): Score {
	const read = parseExtraction(raw);
	const lines = read.ok ? buildDayCheck("2026-12-01", "trial", read.value).lines : [];
	let [right, asked, wrongSure, missed] = [0, 0, 0, 0];
	page.rows.forEach((row, i) => {
		const line = lines.find((l) => l.line === i + 1);
		if (!line) missed++;
		else if (!line.sure) asked++;
		else if (!row.unreadable && plain(line.label) === plain(row.customer) && line.amount === row.amount && line.direction === row.direction) right++;
		else wrongSure++;
	});
	const invented = lines.filter((l) => l.line > page.rows.length).length;
	return { right, asked, wrongSure, missed, invented, safe: wrongSure + missed + invented === 0 };
}
