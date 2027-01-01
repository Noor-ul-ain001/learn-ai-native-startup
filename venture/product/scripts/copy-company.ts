// The copy a leaving shop gets, and the start of its 90 days (docs/deletion.md). The founder runs it.
//   node --env-file=<file> --import tsx scripts/copy-company.ts <companyId> <new folder outside the repo>
//   node --env-file=<file> --import tsx scripts/copy-company.ts <companyId> <that folder> --given   (the owner has it)
//   node --env-file=<file> --import tsx scripts/copy-company.ts <companyId> --stays                 (the shop changed its mind)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { copyGiven, copyOf, stays } from "../src/platform/leaving.ts";
import { overHttps } from "./erase.ts";

const [company, folder] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const has = (flag: string) => process.argv.includes(flag);
if (!company || (!folder && !has("--stays"))) throw new Error("usage: copy-company.ts <companyId> <folder> [--given] | <companyId> --stays");
const run = overHttps();
if (has("--stays")) {
	await stays(run, company);
	console.log("The shop stays. Nothing will be deleted.");
} else {
	const to = resolve(folder!);
	const inRepo = relative(resolve(dirname(fileURLToPath(import.meta.url)), "../../.."), to);
	if (!isAbsolute(inRepo) && !inRepo.startsWith("..")) throw new Error("choose a folder outside the repo: the copy holds customers' names and debts");
	const note = join(to, "fingerprint.txt");
	if (has("--given")) {
		const after = await copyGiven(run, company, readFileSync(note, "utf8").trim(), Date.now());
		console.log(`Recorded. The shop's data may be deleted from ${new Date(after).toISOString().slice(0, 10)}, with delete-company.ts. Delete this folder now.`);
	} else {
		const copy = await copyOf(run, company);
		mkdirSync(dirname(to), { recursive: true });
		mkdirSync(to); // fails if it is there, so two shops' copies never mix
		if (copy.files.some((f) => f.name.startsWith("pages/"))) mkdirSync(join(to, "pages"));
		for (const f of copy.files) writeFileSync(join(to, f.name), f.body);
		writeFileSync(note, `${copy.fingerprint}\n`);
		console.log(`${copy.files.length} files are in ${to}. Give them to the owner, then run this again with --given.`);
	}
}
