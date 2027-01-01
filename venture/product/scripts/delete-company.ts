// Deletes one shop from the database, checks, and leaves a record of it. The founder runs it.
// "owner": refused until the shop has had its copy for 90 days (copy-company.ts). "law": a legal order, at once.
// "made-up": at once, and only a shop that check-walls-live.ts made.
//   node --env-file=<file> --import tsx scripts/delete-company.ts <companyId> <owner|law|made-up> --yes
import { deleteCompany, erasureAsText } from "../src/platform/deletion.ts";
import { confirmed, overHttps } from "./erase.ts";

const [company, by] = process.argv.slice(2);
if (!company || (by !== "owner" && by !== "law" && by !== "made-up")) throw new Error("usage: delete-company.ts <companyId> <owner|law|made-up> [--yes]");
if (by === "made-up") {
	const [found] = await overHttps()([{ sql: `select name from "organization" where id = $1`, params: [company] }]);
	if (!/^Wall Check [ab] [0-9a-f]{8}$/.test(String(found?.rows[0]?.name))) throw new Error("not a shop that the wall check made");
}
if (confirmed(`everything the shop ${company} has`)) {
	const done = await deleteCompany(overHttps(), company, by === "made-up" ? "made-up shop" : by, Date.now());
	console.log(erasureAsText(done));
	if (done.left.length) process.exitCode = 1;
}
