// Deletes one closed month's working papers: photos, readings, proposals' contents, the case file's words.
//   node --env-file=<file> --import tsx scripts/delete-conversation.ts <companyId> <yyyy-mm> <owner|law|retention> --yes
import { deleteConversation, erasureAsText } from "../src/platform/deletion.ts";
import { confirmed, overHttps } from "./erase.ts";

const [company, month, by] = process.argv.slice(2);
if (!company || !month || !["owner", "law", "retention"].includes(by ?? "")) throw new Error("usage: delete-conversation.ts <companyId> <yyyy-mm> <owner|law|retention> [--yes]");
if (confirmed(`the working papers of ${month} for the shop ${company}`)) {
	const done = await deleteConversation(overHttps(), company, month, by!, Date.now());
	console.log(erasureAsText(done));
	if (done.left.length) process.exitCode = 1;
}
