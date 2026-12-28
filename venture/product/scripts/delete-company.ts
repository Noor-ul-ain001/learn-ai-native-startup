// Deletes one shop from the database, checks, and leaves a record of it. The founder runs it.
//   node --env-file=<file> --import tsx scripts/delete-company.ts <companyId> <owner|law> --yes
import { deleteCompany, erasureAsText } from "../src/platform/deletion.ts";
import { confirmed, overHttps } from "./erase.ts";

const [company, by] = process.argv.slice(2);
if (!company || (by !== "owner" && by !== "law")) throw new Error("usage: delete-company.ts <companyId> <owner|law> [--yes]");
if (confirmed(`everything the shop ${company} has`)) {
	const done = await deleteCompany(overHttps(), company, by, Date.now());
	console.log(erasureAsText(done));
	if (done.left.length) process.exitCode = 1;
}
