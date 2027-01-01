// Step 31: made-up personal values are planted in each filtered flow, and looked for in everything that
// left. The values are put together at run time, so none sits in a file.
import { beforeAll, describe, expect, it } from "vitest";
import { cases } from "../../evals/privacy/cases.ts";
import { detectorFor, FLOWS, forgetPlaceholders, PLACEHOLDER_TTL_MS, placeholdersSql, privacy, type Detector, type Flow, type Rules } from "../../src/privacy/index.ts";
import { fixedFormats } from "../../src/privacy/rules.ts";
import { neonSearch, searchSql } from "../../src/search/index.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { preparedClient } from "../support/app.ts";
import { wordEmbedder } from "../support/embedder.ts";

const NAME = ["Zarmeena", "Testwala"].join(" ");
const PHONE = ["0300", "0000000"].join("-");
const MAIL = ["zarmeena", "example.com"].join("@");
const ACCOUNT = ["12345", "1234567", "1"].join("-");
const FORMATTED = [PHONE, MAIL, ACCOUNT];
const CANARIES = [NAME, ...FORMATTED];
/** No product flow asks the filter today. These keep its path tested, for the day a closed flow opens. */
const FILTER_ON: Rules = { ...FLOWS, experience: { action: "mask", minScore: 0.5 }, support: { action: "mask_and_restore", minScore: 0.5 }, public_report: { action: "refuse", minScore: 0.3 } };
const ALL = Object.keys(FLOWS) as Flow[];
/** What a flow promises to hide. Search and chat hide fixed formats only (the founder, 2027-01-01): names pass. */
const hiddenIn = (flow: Flow) => (FILTER_ON[flow].action.startsWith("mask_formats") ? FORMATTED : CANARIES);
const FILTERED = ALL.filter((f) => !FILTER_ON[f].action.startsWith("mask_formats"));
const TEXT = `${NAME} ne 500 diye. Number ${PHONE}, ${MAIL}, CNIC ${ACCOUNT}.`;

/** A recorded answer: the model finds this one name wherever it stands. */
const findsName: Detector = async (t) => (t.includes(NAME) ? [{ label: "private_person", start: t.indexOf(NAME), end: t.indexOf(NAME) + NAME.length, score: 0.9 }] : []);
const stopped = detectorFor({ url: "", madeUp: false });

let db: ReturnType<typeof tenantDb>;
beforeAll(async () => {
	db = tenantDb(await preparedClient("privacy", async (s) => {
		await s.exec(placeholdersSql);
		await s.exec(searchSql);
	}));
});

describe("each flow", () => {
	it("masks or refuses: no planted value is left", async () => {
		const p = privacy(findsName, db, Date.now, FILTER_ON);
		for (const flow of ALL) {
			const out = await p.mask(flow, TEXT).catch((e: unknown) => e);
			if (FILTER_ON[flow].action === "refuse") expect(out, flow).toMatchObject({ code: "PERSONAL_DATA_FOUND" });
			else for (const c of hiddenIn(flow)) expect(out, flow).not.toContain(c);
		}
		expect(await p.mask("support", TEXT)).toContain("ne 500 diye"); // the work's own words stay
	});

	it("a closed flow lets nothing out, not even a harmless text, and the filter is not asked", async () => {
		const asked: string[] = [];
		const p = privacy(async (t) => (asked.push(t), []), db, Date.now);
		for (const flow of ["experience", "support", "public_report"] as const) {
			await expect(p.mask(flow, "atta 5 kg"), flow).rejects.toMatchObject({ code: "FLOW_CLOSED" });
			await expect(p.maskAndRestore("shop-a", "closed", flow, "atta 5 kg", async (t) => (asked.push(t), t)), flow).rejects.toMatchObject({ code: "FLOW_CLOSED" });
		}
		expect(asked).toEqual([]);
	});

	it("refuses when the filter is stopped, answers nonsense or points outside the text", async () => {
		const broken: Detector[] = [stopped, async () => [{ label: "private_person", start: 0, end: 9999, score: 1 }], detectorFor({ url: "http://127.0.0.1:9", madeUp: true })];
		expect(FILTERED).toEqual(["experience", "support", "public_report"]);
		for (const d of broken) for (const flow of FILTERED) await expect(privacy(d, db, Date.now, FILTER_ON).mask(flow, "atta 5 kg")).rejects.toMatchObject({ code: "FILTER_NOT_AVAILABLE" });
	});
});

describe("mask and restore", () => {
	it("the worker sees placeholders, the same one for the same number, and the person gets the real values", async () => {
		let seen = "";
		const answer = await privacy(stopped, db, Date.now).maskAndRestore("shop-a", "job-1", "chat_turn", `${TEXT} Phone again: ${PHONE}`, async (masked) => {
			seen = masked;
			return `Noted: ${masked.match(/\[PRIVATE_PHONE_\d\]/)?.[0]}`;
		});
		for (const c of FORMATTED) expect(seen).not.toContain(c);
		expect(seen.match(/\[PRIVATE_PHONE_\d\]/g)).toHaveLength(2);
		expect(new Set(seen.match(/\[PRIVATE_PHONE_\d\]/g)).size).toBe(1);
		expect(seen).toContain(`${NAME} ne 500 diye`); // names and amounts reach the model: the founder's choice
		expect(answer).toBe(`Noted: ${PHONE}`);
	});

	it("a placeholder is never filled from another shop's values, and expires", async () => {
		let now = 1000;
		const p = privacy(findsName, db, () => now);
		await p.maskAndRestore("shop-a", "same-job", "chat_turn", TEXT, async (t) => t);
		expect(await p.maskAndRestore("shop-b", "same-job", "chat_turn", "atta", async () => "Call [PRIVATE_PHONE_1]")).toBe("Call [PRIVATE_PHONE_1]");
		now += PLACEHOLDER_TTL_MS;
		await forgetPlaceholders(db, now);
		expect((await db.system((q) => q("select 1 from privacy_placeholders where job = 'same-job'"))).rows).toEqual([]);
	});
});

describe("the search index", () => {
	it("hides every fixed format in the text and the question, and never asks the filter", async () => {
		const sent: string[] = [];
		const embed = async (t: readonly string[]) => (sent.push(...t), wordEmbedder(t));
		const asked: string[] = [];
		const spy: Detector = async (t) => (asked.push(t), stopped(t));
		const search = neonSearch(db, privacy(spy, db, Date.now), embed);
		await search.add("shop-a", "u", { name: "notes.txt", text: TEXT }, 1);
		await search.embedWaiting();
		await search.find("shop-a", `What did ${NAME} at ${PHONE} pay?`);
		const stored = JSON.stringify((await db.system((q) => q("select text from passages"))).rows);
		for (const c of FORMATTED) expect(stored + sent.join()).not.toContain(c);
		expect(stored).toContain(NAME); // the founder's choice, so a change of it is noticed
		expect(asked).toEqual([]);
	});
});

describe("fixed formats", () => {
	it("never take amounts or dates for a number that says who somebody is", () => {
		for (const t of ["Tariq 500 450 1200 wapas", "2026-12-01 500 udhaar", "01-12-2026 1500", "2026-12-01 2026-12-31 4500", "1200 1500 2000 1800", "92 300 120 5000", "Rs 1,200 aur 3,500", "۵۰۰ ۴۵۰ ۱۲۰۰", "500-450-1200", "12,500.00 240"]) expect(fixedFormats(t), t).toEqual([]);
	});

	it("still find numbers in the other ways people write them", () => {
		const zeros = "0".repeat(4);
		const card = ["4242", "4242", "4242", "4242"].join(" ");
		for (const n of [["0300", "00", zeros, "0"].join(" "), ["+92", "300", "000", zeros].join("-"), `0092300000${zeros}`, `92300000${zeros}`, ["021", `${zeros}${zeros}`].join("-"), `${zeros}0123${zeros}`, card]) expect(fixedFormats(`call ${n} now`).map((s) => `call ${n} now`.slice(s.start, s.end)), n).toEqual([n]);
	});

	it("find every phone, email and account number of the 120 texts, and mark no amount or date", () => {
		const labels = ["private_phone", "private_email", "account_number"];
		for (const c of cases()) {
			const found = fixedFormats(c.text);
			for (const s of c.spans.filter((x) => labels.includes(x.label))) expect(found.some((f) => f.start <= s.start && f.end >= s.end), c.text).toBe(true);
			for (const f of found) expect(c.spans.some((s) => s.start < f.end && f.start < s.end), `${c.text} -> ${c.text.slice(f.start, f.end)}`).toBe(true);
		}
	});
});
