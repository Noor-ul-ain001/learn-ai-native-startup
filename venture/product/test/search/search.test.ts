// Step 32. The test embedder only compares words, so these tests are about walls, citations and
// silence, never about how good the answers are (evals/retrieval does that).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import admitted from "../../src/ksor/admitted-rules.json" with { type: "json" };
import texts from "../../src/ksor/admitted-texts.json" with { type: "json" };
import { formatsOnly, privacy } from "../../src/privacy/index.ts";
import { neonSearch, passagesOf, searchSql, type Search } from "../../src/search/index.ts";
import { placeholdersSql } from "../../src/privacy/index.ts";
import { tenantDb } from "../../src/platform/tenant-db.ts";
import { asAgent } from "../../src/tenant.ts";
import { getTool } from "../../src/tools/registry.ts";
import { makeApp, preparedClient, SHOP_A, SHOP_B } from "../support/app.ts";
import { wordEmbedder } from "../support/embedder.ts";

let search: Search;
let db: ReturnType<typeof tenantDb>;
const DOC = "# Policy\n\nDelivery charges are 50 rupees.\n\nOld customers may pay on the tenth.";
beforeAll(async () => {
	db = tenantDb(await preparedClient("search", async (s) => {
		await s.exec(placeholdersSql);
		await s.exec(searchSql);
	}));
	search = neonSearch(db, privacy(formatsOnly, db, Date.now), wordEmbedder);
	await search.add(SHOP_A, "u", { name: "policy.md", text: DOC }, 1);
	await search.add(SHOP_B, "u", { name: "secret.md", text: "The wholesale margin is eleven percent." }, 1);
	await search.publishKnowledge(texts);
	while (await search.embedWaiting()) { /* until nothing waits */ }
});

describe("search", () => {
	it("cites the document and its lines", async () => {
		const [hit] = await search.find(SHOP_A, "delivery charges are how many rupees");
		expect(hit).toMatchObject({ source: "your document", document: "policy.md", lines: "1-3" });
		expect(hit!.quote).toBe("# Policy\nDelivery charges are 50 rupees.");
	});

	it("never gives another shop's passage, even when it is the closest there is", async () => {
		const question = "The wholesale margin is eleven percent.";
		expect((await search.find(SHOP_B, question))[0]!.document).toBe("secret.md");
		expect(JSON.stringify(await search.find(SHOP_A, question))).not.toContain("eleven");
		await expect(db.in(SHOP_A, (q) => q("insert into passages (company_id, document_id, seq, line_from, line_to, text) values ($1,'x',1,1,1,'x')", [SHOP_B]))).rejects.toThrow(/row-level security/);
	});

	it("adding the same document again adds nothing; a new text under the same name replaces the old", async () => {
		expect((await search.add(SHOP_A, "u", { name: "policy.md", text: DOC }, 2)).added).toBe(false);
		await search.add(SHOP_A, "u", { name: "change.md", text: "first" }, 1);
		await search.add(SHOP_A, "u", { name: "change.md", text: "second" }, 1);
		expect((await search.list(SHOP_A)).filter((d) => d.name === "change.md")).toHaveLength(1);
	});

	it("never finds a draft rule, even by its own title", async () => {
		const folder = join(import.meta.dirname, "../../../ksor/knowledge/rules");
		const drafts = readdirSync(folder).filter((f) => f.endsWith(".md") && f !== "index.md" && !admitted.rules.some((r) => r.path.endsWith(f)));
		expect(drafts).not.toEqual([]); // nothing left to prove once every rule is approved
		for (const f of drafts) {
			const title = /^title:\s*"?(.+?)"?\s*$/m.exec(readFileSync(join(folder, f), "utf8"))![1]!;
			expect((await search.find(SHOP_A, title)).filter((h) => h.document.endsWith(f) || h.quote.startsWith(title))).toEqual([]);
		}
	});

	it("keeps our notes about who checked a rule, and its footnotes, out of a shop's search", async () => {
		const { rows } = await db.system((q) => q("select text from knowledge_passages"));
		expect(rows.length).toBeGreaterThan(40);
		for (const r of rows) expect(String(r.text)).not.toMatch(/\[!NOTE\]|approved by the founder|^\[\^/im);
	});

	it("indexes exactly the rules that ksor build admitted, and no shop can change them", async () => {
		const { rows } = await db.system((q) => q("select distinct path, version from knowledge_passages order by path"));
		expect(rows).toEqual(admitted.rules.map((r) => ({ path: r.path, version: r.version })).sort((a, b) => a.path.localeCompare(b.path)));
		await expect(db.in(SHOP_A, (q) => q("delete from knowledge_passages"))).rejects.toThrow(/permission denied/);
		await search.publishKnowledge(texts.slice(1));
		expect((await db.system((q) => q("select 1 from knowledge_passages where path = $1", [texts[0]!.path]))).rows).toEqual([]);
	});
});

describe("search_documents", () => {
	const tenant = asAgent({ companyId: SHOP_A, userId: "u", sessionId: "s", principal: "human" });
	const ask = async (question: string, s: Search | undefined) => {
		const app = await makeApp();
		const out = await getTool("search_documents").execute({ question }, { ...app.toolContext(tenant), ...(s ? { search: s } : {}) });
		return out.kind === "result" ? out.output : {};
	};
	it("says it doesn't know when nothing is near enough", async () => {
		expect(await ask("helicopter pilot licence renewal", search)).toMatchObject({ answered: false });
	});
	it("asks the app for English, and for one more try when nothing came back", async () => {
		const tool = getTool("search_documents");
		expect(JSON.stringify(z.toJSONSchema(tool.input))).toContain("in plain English, whatever language they used");
		expect(tool.description).toContain("Answer in the person's own language");
		expect(JSON.stringify(await ask("helicopter pilot licence renewal", search))).toContain("If your question was not in English, search once more in English");
	});
	it("says so where search isn't set up", async () => {
		expect(await ask("anything at all", undefined)).toMatchObject({ code: "SEARCH_NOT_SET_UP" });
	});
});

it("line numbers are those of the original text, headings stay with what follows", () => {
	expect(passagesOf("# A\n\none\ntwo\n\n# B\n\nthree")).toEqual([{ from: 1, to: 4, text: "# A\none\ntwo" }, { from: 6, to: 8, text: "# B\nthree" }]);
});
