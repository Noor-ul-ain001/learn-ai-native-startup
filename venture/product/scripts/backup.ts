// The nightly copy (docs/restore-drill.md): every table of the database in one locked file, and back again.
// No storage and no schedule here: scripts/nightly-copy.ts runs it, and R2 and the nightly job come later.
import { constants, createCipheriv, createDecipheriv, createHash, privateDecrypt, publicEncrypt, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

export interface Query { readonly sql: string; readonly params?: readonly unknown[] }
/** All the queries in one transaction, seeing one moment of the database. */
export type InOne = (work: readonly Query[], readOnly: boolean) => Promise<Record<string, unknown>[][]>;
/** Each row is kept as the text Postgres wrote, so an amount never passes through a JavaScript number. */
export interface Copy { readonly madeAt: string; readonly tables: Record<string, readonly string[]> }

/** Sign-ins and keys are left out: an old copy must not bring back a session or a token that was ended. */
const LEFT_OUT = /^(session|verification|jwks|oauth.*token.*|api_keys|phone_link_codes)$/i;
const named = (t: string) => `"${t.replaceAll('"', '""')}"`;
// With row_security off, a sign-in that row-level security would filter gets an error, not a copy with shops missing.
const WHOLE: readonly Query[] = [{ sql: "set local row_security = off" }, { sql: "set local timezone = 'UTC'" }];
const TABLES = "select c.relname::text as name from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p') and not c.relispartition order by 1";

export async function makeCopy(run: InOne, now: Date): Promise<Copy> {
	const [found] = await run([{ sql: TABLES }], true);
	const names = found!.map((r) => String(r.name)).filter((t) => !LEFT_OUT.test(t));
	if (!names.includes("entries") || !names.includes("memberships")) throw new Error("this isn't a Ledger Desk database: nothing was copied");
	const rows = (await run([...WHOLE, ...names.map((t) => ({ sql: `select row_to_json(t)::text as row from ${named(t)} t` }))], true)).slice(WHOLE.length);
	const tables = Object.fromEntries(names.map((t, i) => [t, rows[i]!.map((r) => String(r.row)).sort()]));
	if (!tables.memberships!.length || !tables.entries!.length) throw new Error("the copy is empty: no shop or no entry was found");
	return { madeAt: now.toISOString(), tables };
}

const MAGIC = Buffer.from("LDCOPY1\n");
const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" };

/** Locked with the public key. Only the private key, which the founder keeps, opens it. */
export function lock(copy: Copy, publicKey: string): Buffer {
	const key = randomBytes(32);
	const iv = randomBytes(12);
	const wrapped = publicEncrypt({ key: publicKey, ...OAEP }, key);
	const size = Buffer.alloc(2);
	size.writeUInt16BE(wrapped.length);
	const head = Buffer.concat([MAGIC, size, wrapped, iv]);
	const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(head);
	const body = Buffer.concat([cipher.update(gzipSync(JSON.stringify(copy))), cipher.final()]);
	return Buffer.concat([head, cipher.getAuthTag(), body]);
}

export function unlock(file: Buffer, privateKey: string): Copy {
	if (!file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("this isn't a Ledger Desk copy");
	try {
		const from = MAGIC.length + 2;
		const ivAt = from + file.readUInt16BE(MAGIC.length);
		const key = privateDecrypt({ key: privateKey, ...OAEP }, file.subarray(from, ivAt));
		const open = createDecipheriv("aes-256-gcm", key, file.subarray(ivAt, ivAt + 12), { authTagLength: 16 }).setAAD(file.subarray(0, ivAt + 12)).setAuthTag(file.subarray(ivAt + 12, ivAt + 28));
		return JSON.parse(gunzipSync(Buffer.concat([open.update(file.subarray(ivAt + 28)), open.final()])).toString("utf8")) as Copy;
	} catch {
		throw new Error("the copy didn't open: it is the wrong key, or the file is damaged or was changed");
	}
}

const AT_ONCE = 500;

/** Puts a copy into a database whose tables exist and are empty. All of it or nothing, then reads it back. */
export async function putBack(run: InOne, copy: Copy): Promise<{ tables: number; rows: number }> {
	const [found, columns, links] = await run([
		{ sql: TABLES },
		{ sql: "select table_name::text as t, column_name::text as c, pg_get_serial_sequence(quote_ident(table_name), column_name) as seq from information_schema.columns where table_schema = 'public' and is_generated = 'NEVER' order by table_name, ordinal_position" },
		{ sql: "select a.relname::text as child, b.relname::text as parent from pg_constraint k join pg_class a on a.oid = k.conrelid join pg_class b on b.oid = k.confrelid where k.contype = 'f' and a.oid <> b.oid" },
	], true);
	const there = new Set(found!.map((r) => String(r.name)));
	const missing = Object.keys(copy.tables).filter((t) => !there.has(t));
	if (missing.length) throw new Error(`make the tables first. Missing: ${missing.join(", ")}`);
	const names = parentsFirst(Object.keys(copy.tables), links!.map((l) => [String(l.child), String(l.parent)]));
	const counts = (await run([...WHOLE, ...names.map((t) => ({ sql: `select count(*)::int as n from ${named(t)}` }))], true)).slice(WHOLE.length);
	const full = names.filter((_, i) => Number(counts[i]![0]!.n) > 0);
	if (full.length) throw new Error(`the database isn't empty (${full.join(", ")}): a copy never goes over live books`);

	const work: Query[] = [...WHOLE];
	for (const t of names) {
		const cols = columns!.filter((c) => c.t === t);
		const list = cols.map((c) => named(String(c.c))).join(", ");
		const rows = copy.tables[t]!;
		for (let i = 0; i < rows.length; i += AT_ONCE) work.push({ sql: `insert into ${named(t)} (${list}) select ${list} from json_populate_recordset(null::${named(t)}, $1::json)`, params: [`[${rows.slice(i, i + AT_ONCE).join(",")}]`] });
		// The next new row must not get a number that is taken.
		if (rows.length) for (const c of cols.filter((x) => x.seq)) work.push({ sql: `select setval($1::text::regclass, (select max(${named(String(c.c))}) from ${named(t)}))`, params: [String(c.seq)] });
	}
	await run(work, false);

	const back = (await run([...WHOLE, ...names.map((t) => ({ sql: `select row_to_json(t)::text as row from ${named(t)} t` }))], true)).slice(WHOLE.length);
	const print = (rows: readonly string[]) => createHash("sha256").update([...rows].sort().join("\n")).digest("hex");
	const wrong = names.filter((t, i) => print(back[i]!.map((r) => String(r.row))) !== print(copy.tables[t]!));
	if (wrong.length) throw new Error(`these tables aren't the same as in the copy: ${wrong.join(", ")}`);
	return { tables: names.length, rows: names.reduce((n, t) => n + copy.tables[t]!.length, 0) };
}

function parentsFirst(names: readonly string[], links: readonly (readonly [string, string])[]): string[] {
	const out: string[] = [];
	const left = new Set(names);
	while (left.size) {
		const ready = [...left].filter((t) => !links.some(([child, parent]) => child === t && left.has(parent)));
		if (!ready.length) throw new Error(`these tables point at each other: ${[...left].join(", ")}`);
		for (const t of ready) { out.push(t); left.delete(t); }
	}
	return out;
}
