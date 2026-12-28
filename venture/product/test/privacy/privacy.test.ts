// Step 31: made-up personal values are planted in each filtered flow, and looked for in everything that
// left. The values are put together at run time, so none sits in a file.
import { beforeAll, describe, expect, it } from "vitest";
import { cases } from "../../evals/privacy/cases.ts";
import { detectorFor, FLOWS, forgetPlaceholders, PLACEHOLDER_TTL_MS, placeholdersSql, privacy, PrivacyRefusal, type Detector, type Flow } from "../../src/privacy/index.ts";
import { fixedFormats } from "../../src/privacy/rules.ts";
import { neonSearch, searchSql } from "../../src/search/index.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { preparedClient } from "../support/app.ts";
import { wordEmbedder } from "../support/embedder.ts";

const NAME = ["Zarmeena", "Testwala"].join(" ");
const PHONE = ["0300", "0000000"].join("-");
const MAIL = ["zarmeena", "example.com"].join("@");
const ACCOUNT = ["12345", "1234567", "1"].join("-");
const CANARIES = [NAME, PHONE, MAIL, ACCOUNT];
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
		const p = privacy(findsName, db, Date.now);
		for (const flow of Object.keys(FLOWS) as Flow[]) {
			const out = await p.mask(flow, TEXT).catch((e: unknown) => e);
			if (FLOWS[flow].action === "refuse") expect(out, flow).toMatchObject({ code: "PERSONAL_DATA_FOUND" });
			else for (const c of CANARIES) expect(out, flow).not.toContain(c);
		}
		expect(await p.mask("support", TEXT)).toContain("ne 500 diye"); // the work's own words stay
	});

	it("refuses when the filter is stopped, answers nonsense or points outside the text", async () => {
		const broken: Detector[] = [stopped, async () => [{ label: "private_person", start: 0, end: 9999, score: 1 }], detectorFor({ url: "http://127.0.0.1:9", madeUp: true })];
		for (const d of broken) for (const flow of Object.keys(FLOWS) as Flow[]) await expect(privacy(d, db, Date.now).mask(flow, "atta 5 kg")).rejects.toMatchObject({ code: "FILTER_NOT_AVAILABLE" });
	});
});

describe("mask and restore", () => {
	it("the worker sees placeholders, the same one for the same person, and the person gets the real values", async () => {
		let seen = "";
		const answer = await privacy(findsName, db, Date.now).maskAndRestore("shop-a", "job-1", "chat_turn", `${TEXT} Phone again: ${PHONE}`, async (masked) => {
			seen = masked;
			return `Noted for ${masked.slice(0, masked.indexOf("]") + 1)}`;
		});
		for (const c of CANARIES) expect(seen).not.toContain(c);
		expect(seen.match(/\[PRIVATE_PHONE_\d\]/g)).toHaveLength(2);
		expect(new Set(seen.match(/\[PRIVATE_PHONE_\d\]/g)).size).toBe(1);
		expect(answer).toBe(`Noted for ${NAME}`);
	});

	it("a placeholder is never filled from another shop's values, and expires", async () => {
		let now = 1000;
		const p = privacy(findsName, db, () => now);
		await p.maskAndRestore("shop-a", "same-job", "chat_turn", TEXT, async (t) => t);
		expect(await p.maskAndRestore("shop-b", "same-job", "chat_turn", "atta", async () => "Hello [PRIVATE_PERSON_1]")).toBe("Hello [PRIVATE_PERSON_1]");
		now += PLACEHOLDER_TTL_MS;
		await forgetPlaceholders(db, now);
		expect((await db.system((q) => q("select 1 from privacy_placeholders where job = 'same-job'"))).rows).toEqual([]);
	});
});

describe("the search index", () => {
	it("holds no planted value, sends none to the embedding model, and stores nothing when the filter is stopped", async () => {
		const sent: string[] = [];
		const embed = async (t: readonly string[]) => (sent.push(...t), wordEmbedder(t));
		const search = neonSearch(db, privacy(findsName, db, Date.now), embed);
		await search.add("shop-a", "u", { name: "notes.txt", text: TEXT }, 1);
		await search.embedWaiting();
		await search.find("shop-a", `What did ${NAME} at ${PHONE} pay?`);
		const stored = JSON.stringify((await db.system((q) => q("select text from passages"))).rows);
		for (const c of CANARIES) expect(stored + sent.join()).not.toContain(c);
		await expect(neonSearch(db, privacy(stopped, db, Date.now), embed).add("shop-a", "u", { name: "two.txt", text: "atta" }, 1)).rejects.toBeInstanceOf(PrivacyRefusal);
		expect(await search.list("shop-a")).toHaveLength(1);
	});
});

describe("fixed formats", () => {
	it("find every phone, email and account number of the 120 texts, and mark no amount or date", () => {
		const labels = ["private_phone", "private_email", "account_number"];
		for (const c of cases()) {
			const found = fixedFormats(c.text);
			for (const s of c.spans.filter((x) => labels.includes(x.label))) expect(found.some((f) => f.start <= s.start && f.end >= s.end), c.text).toBe(true);
			for (const f of found) expect(c.spans.some((s) => s.start < f.end && f.start < s.end), `${c.text} -> ${c.text.slice(f.start, f.end)}`).toBe(true);
		}
	});
});
