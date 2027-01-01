// Search by meaning and by words (step 32), in two places: the shop's own documents, and the expert's
// approved rules, which are the same for every shop. Below the threshold it says it doesn't know.
import type { Privacy } from "../privacy/index.ts";
import { tenantTablesSql, type TenantDb } from "../platform/tenant-db.ts";
import { sha256Hex } from "../crypto.ts";

export const DIMENSIONS = 1024;
/** For questions in English, which the tool asks the app to write (the founder's choice, 2027-01-01). The number is the founder's too: docs/search.md. */
export const THRESHOLD = 0.58;
const WORDS_WEIGHT = 0.15;
const PASSAGE_CHARS = 500;
export const MAX_DOCUMENT_CHARS = 60_000;

/** Unit-length vectors, one for each text. */
export type Embedder = (texts: readonly string[]) => Promise<number[][]>;

export const searchSql =
	"create extension if not exists vector;\n" +
	tenantTablesSql(
		`create table if not exists documents (company_id text not null, document_id text not null, name text not null, sha256 text not null, added_by text not null, at bigint not null, primary key (company_id, document_id), unique (company_id, name));
create table if not exists passages (company_id text not null, document_id text not null, seq int not null, line_from int not null, line_to int not null, text text not null, embedding vector(${DIMENSIONS}), primary key (company_id, document_id, seq));
create index if not exists passages_meaning on passages using hnsw (embedding vector_cosine_ops);
create index if not exists passages_waiting on passages (company_id) where embedding is null;
create table if not exists knowledge_passages (path text not null, version text not null, title text not null, seq int not null, line_from int not null, line_to int not null, text text not null, embedding vector(${DIMENSIONS}), primary key (path, seq));`,
		{ documents: "select, insert, delete", passages: "select, insert, update, delete" },
	) +
	"\ngrant select on knowledge_passages to ledger_app;";

export interface Passage { readonly from: number; readonly to: number; readonly text: string }

/** Splits on blank lines and headings, and keeps the line numbers. A heading stays with what follows it. */
export function passagesOf(text: string): Passage[] {
	const out: Passage[] = [];
	let open: { from: number; to: number; lines: string[] } | null = null;
	const close = () => {
		if (open && open.lines.some((l) => l.trim() && !l.startsWith("#"))) out.push({ from: open.from, to: open.to, text: open.lines.join("\n").trim() });
		open = null;
	};
	text.split(/\r?\n/).forEach((line, i) => {
		const n = i + 1;
		if (line.startsWith("#") || (open && open.lines.join("\n").length + line.length > PASSAGE_CHARS)) close();
		if (!line.trim()) {
			if (open && !open.lines.every((l) => l.startsWith("#"))) close();
			return;
		}
		open ??= { from: n, to: n, lines: [] };
		open.lines.push(line.slice(0, 2000));
		open.to = n;
	});
	close();
	return out;
}

/** A rule's passages for shops: without our notes about who checked it (quoted lines) and its footnotes. `seq` stays the rule's own. */
export const rulePassages = (text: string) => passagesOf(text).map((p, seq) => ({ ...p, seq })).filter((p) => !/^(>|\[\^)/.test(p.text));

const vector = (v: readonly number[]) => `[${v.map((x) => x.toFixed(6)).join(",")}]`;
const words = (t: string) => new Set(t.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);
/** The share of the question's words that the passage has. */
export function wordShare(question: string, passage: string): number {
	const asked = words(question);
	const there = words(passage);
	return asked.size ? [...asked].filter((w) => there.has(w)).length / asked.size : 0;
}
export const scoreOf = (meaning: number, share: number) => meaning + WORDS_WEIGHT * share;

export interface Hit {
	readonly source: "your document" | "the expert's rule";
	readonly document: string;
	readonly version: string;
	readonly lines: string;
	readonly quote: string;
	readonly score: number;
}
export interface KnowledgeDocument { readonly path: string; readonly version: string; readonly title: string; readonly text: string }

export interface Search {
	/** Hides phones, emails and account numbers, then stores the text. Names stay. Adding the same text again changes nothing. */
	add(companyId: string, by: string, document: { name: string; text: string }, at: number): Promise<{ documentId: string; passages: number; added: boolean }>;
	list(companyId: string): Promise<{ documentId: string; name: string; ready: boolean }[]>;
	remove(companyId: string, documentId: string): Promise<boolean>;
	/** The background part: embeds what is waiting. Safe to run twice. */
	embedWaiting(limit?: number): Promise<number>;
	/** Replaces the expert's rules with exactly what `ksor build` admitted. */
	publishKnowledge(documents: readonly KnowledgeDocument[]): Promise<number>;
	find(companyId: string, question: string): Promise<Hit[]>;
}

export function neonSearch(db: TenantDb, privacy: Privacy, embed: Embedder): Search {
	return {
		async add(companyId, by, { name, text }, at) {
			const documentId = (await sha256Hex(JSON.stringify([name, text]))).slice(0, 24);
			const known = await db.in(companyId, async (q) => (await q("select (select count(*)::int from passages p where p.document_id = d.document_id) as n from documents d where document_id = $1", [documentId])).rows[0]);
			if (known) return { documentId, passages: Number(known.n), added: false };
			const passages: Passage[] = [];
			// Masked piece by piece, before anything is stored: line numbers stay those of the shop's own file.
			for (const p of passagesOf(text)) passages.push({ ...p, text: await privacy.mask("search_index", p.text) });
			await db.in(companyId, async (q) => {
				const old = (await q("select document_id from documents where name = $1", [name])).rows[0]?.document_id;
				if (old) {
					await q("delete from passages where document_id = $1", [old]);
					await q("delete from documents where document_id = $1", [old]);
				}
				await q("insert into documents (company_id, document_id, name, sha256, added_by, at) values ($1,$2,$3,$4,$5,$6)", [companyId, documentId, name, await sha256Hex(text), by, at]);
				for (const [seq, p] of passages.entries()) await q("insert into passages (company_id, document_id, seq, line_from, line_to, text) values ($1,$2,$3,$4,$5,$6)", [companyId, documentId, seq, p.from, p.to, p.text]);
			});
			return { documentId, passages: passages.length, added: true };
		},
		list: (companyId) =>
			db.in(companyId, async (q) =>
				(await q("select document_id, name, not exists (select 1 from passages p where p.document_id = d.document_id and embedding is null) as ready from documents d order by name")).rows.map((r) => ({ documentId: String(r.document_id), name: String(r.name), ready: Boolean(r.ready) })),
			),
		remove: (companyId, documentId) =>
			db.in(companyId, async (q) => {
				await q("delete from passages where document_id = $1", [documentId]);
				return (await q("delete from documents where document_id = $1 returning 1", [documentId])).rows.length > 0;
			}),
		async embedWaiting(limit = 50) {
			const shops = await db.system(async (q) => (await q("select company_id, document_id, seq, text from passages where embedding is null order by company_id, document_id, seq limit $1", [limit])).rows);
			const rules = await db.system(async (q) => (await q("select path, seq, text from knowledge_passages where embedding is null order by path, seq limit $1", [limit])).rows);
			if (!shops.length && !rules.length) return 0;
			const vectors = await embed([...shops, ...rules].map((r) => String(r.text)));
			if (vectors.length !== shops.length + rules.length || vectors.some((v) => v.length !== DIMENSIONS)) throw new Error("the embedder gave the wrong number of values");
			for (const [i, r] of shops.entries()) await db.in(String(r.company_id), (q) => q("update passages set embedding = $1::vector where document_id = $2 and seq = $3", [vector(vectors[i]!), r.document_id, r.seq]));
			for (const [i, r] of rules.entries()) await db.system((q) => q("update knowledge_passages set embedding = $1::vector where path = $2 and seq = $3", [vector(vectors[shops.length + i]!), r.path, r.seq]));
			return vectors.length;
		},
		async publishKnowledge(documents) {
			let n = 0;
			for (const d of documents) {
				// A changed rule is a new version: its old passages go, whole.
				await db.system((q) => q("delete from knowledge_passages where path = $1 and version <> $2", [d.path, d.version]));
				const parts = rulePassages(d.text);
				await db.system((q) => q("delete from knowledge_passages where path = $1 and not (seq = any($2::int[]))", [d.path, parts.map((p) => p.seq)]));
				await db.system((q) => q("insert into knowledge_passages (path, version, title, seq, line_from, line_to, text) select $1, $2, $3, s, f, t, x from unnest($4::int[], $5::int[], $6::int[], $7::text[]) as u(s, f, t, x) on conflict do nothing", [d.path, d.version, d.title, parts.map((p) => p.seq), parts.map((p) => p.from), parts.map((p) => p.to), parts.map((p) => `${d.title}\n${p.text}`)]));
				n += parts.length;
			}
			await db.system((q) => q("delete from knowledge_passages where not (path = any($1::text[]))", [documents.map((d) => d.path)]));
			return n;
		},
		async find(companyId, question) {
			const asked = await privacy.mask("search_question", question);
			const [v] = await embed([asked]);
			const near = "1 - (p.embedding <=> $1::vector) as meaning";
			const rows = await db.in(companyId, async (q) => [
				...(await q(`select 'your document' as source, d.name as document, left(d.sha256, 12) as version, p.line_from, p.line_to, p.text, ${near} from passages p join documents d using (company_id, document_id) where p.embedding is not null order by p.embedding <=> $1::vector limit 20`, [vector(v!)])).rows,
				...(await q(`select 'the expert''s rule' as source, p.path as document, p.version, p.line_from, p.line_to, p.text, ${near} from knowledge_passages p where p.embedding is not null order by p.embedding <=> $1::vector limit 20`, [vector(v!)])).rows,
			]);
			return rows
				.map((r) => ({
					source: r.source as Hit["source"],
					document: String(r.document),
					version: String(r.version),
					lines: r.line_from === r.line_to ? String(r.line_from) : `${String(r.line_from)}-${String(r.line_to)}`,
					quote: String(r.text).slice(0, 400),
					score: Math.round(scoreOf(Number(r.meaning), wordShare(asked, String(r.text))) * 1000) / 1000,
				}))
				.filter((h) => h.score >= THRESHOLD)
				.sort((a, b) => b.score - a.score)
				.slice(0, 4);
		},
	};
}

/** bge-m3 on Workers AI. The account's free daily allowance covers it; over that it fails, and search says so. */
export function workersAiEmbedder(ai: { run(model: string, input: { text: string[] }): Promise<unknown> }): Embedder {
	return async (texts) => {
		const out: number[][] = [];
		for (let i = 0; i < texts.length; i += 20) {
			const answer = (await ai.run("@cf/baai/bge-m3", { text: texts.slice(i, i + 20) })) as { data?: number[][] };
			if (!Array.isArray(answer.data)) throw new Error("the embedding model gave no answer");
			out.push(...answer.data.map(unit));
		}
		return out;
	};
}
export const unit = (v: readonly number[]) => {
	const length = Math.hypot(...v) || 1;
	return v.map((x) => x / length);
};
