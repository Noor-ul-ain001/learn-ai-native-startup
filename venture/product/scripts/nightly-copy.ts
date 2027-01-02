// The nightly copy by hand (docs/restore-drill.md). Every path must be outside the repo.
//   node --import tsx scripts/nightly-copy.ts key <new folder>                         makes the two keys
//   node --env-file=.dev.vars --import tsx scripts/nightly-copy.ts make <public key file> <new file>
//   node --env-file=.dev.vars.restore --import tsx scripts/nightly-copy.ts open <file> <private key file>
// `make` only reads DATABASE_URL. `open` writes to RESTORED_DATABASE_URL, whose tables must exist and be empty.
import { generateKeyPairSync } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";
import { lock, makeCopy, putBack, unlock, type InOne } from "./backup.ts";

const [what, a, b] = process.argv.slice(2);
if (!["key", "make", "open"].includes(what ?? "") || !a || (what !== "key" && !b)) throw new Error("usage: nightly-copy.ts key <folder> | make <public key> <new file> | open <file> <private key>");
const outside = (path: string): string => {
	const to = resolve(path);
	const inRepo = relative(resolve(dirname(fileURLToPath(import.meta.url)), "../../.."), to);
	if (!isAbsolute(inRepo) && !inRepo.startsWith("..")) throw new Error("choose a place outside the repo: this is a key, or customers' names and debts");
	return to;
};
const over = (name: string): InOne => {
	const url = process.env[name];
	if (!url) throw new Error(`${name} must be set`);
	const http = neon(url);
	return async (work, readOnly) => (await http.transaction(work.map((w) => http.query(w.sql, [...(w.params ?? [])])), { isolationLevel: "RepeatableRead", readOnly })) as Record<string, unknown>[][];
};

if (what === "key") {
	const folder = outside(a);
	mkdirSync(folder); // fails if it is there, so a key is never written over
	const pair = generateKeyPairSync("rsa", { modulusLength: 4096, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
	writeFileSync(join(folder, "copy-public.pem"), pair.publicKey);
	writeFileSync(join(folder, "copy-PRIVATE.pem"), pair.privateKey, { mode: 0o600 });
	console.log(`Two keys are in ${folder}. Keep copy-PRIVATE.pem in two safe places: without it no copy can be opened.`);
} else if (what === "make") {
	const file = outside(b!);
	const copy = await makeCopy(over("DATABASE_URL"), new Date());
	const locked = lock(copy, readFileSync(a, "utf8"));
	writeFileSync(file, locked, { flag: "wx" });
	console.log(`${Object.keys(copy.tables).length} tables, ${Object.values(copy.tables).reduce((n, r) => n + r.length, 0)} rows, ${Math.ceil(locked.length / 1024)} KB, locked.`);
} else {
	const copy = unlock(readFileSync(outside(a)), readFileSync(outside(b!), "utf8"));
	const done = await putBack(over("RESTORED_DATABASE_URL"), copy);
	console.log(`The copy of ${copy.madeAt} is back: ${done.tables} tables and ${done.rows} rows, each the same as in the copy.`);
	console.log("Before anyone uses it: delete again every shop that was deleted after that time (docs/deletion.md). Everyone signs in again, and shops make new API keys.");
}
