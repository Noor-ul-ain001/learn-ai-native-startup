// Step 32: questions the tables can't answer, from the shop's documents and the expert's approved rules.
import { z } from "zod";
import { PrivacyRefusal } from "../privacy/index.ts";
import { refusal, result, type LedgerTool } from "./runner.ts";

const Input = z.object({ question: z.string().trim().min(3).max(500).describe("The person's question in plain English, whatever language they used. Keep its meaning exactly: don't answer it or add to it. Leave out customers' names") });

export const searchDocuments: LedgerTool<z.infer<typeof Input>> = {
	name: "search_documents",
	title: "Search documents and rules",
	description:
		"Search the shop's own documents (its udhaar policy, agreements, notes) and the expert's approved rules, by meaning. Use it for how something should be done or what was agreed. Don't use it for amounts, balances or customers: ask_books has those. Each result names the document and its lines: quote them. Answer in the person's own language. When it finds nothing, say the documents don't answer this and offer to ask the shop's owner; never answer from your own knowledge.",
	input: Input,
	annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "read",
	async execute({ question }, ctx) {
		if (!ctx.search) return refusal("SEARCH_NOT_SET_UP", { message: "Searching documents is not set up here yet." });
		let hits;
		try {
			hits = await ctx.search.find(ctx.tenant.companyId, question);
		} catch (error) {
			if (error instanceof PrivacyRefusal) return refusal(error.code, { message: "The question could not be checked for personal details just now, so it was not searched. Try again later." });
			throw error;
		}
		if (!hits.length) return result({ answered: false, message: "The documents and rules don't answer this. If your question was not in English, search once more in English. Otherwise say so and offer to ask the shop's owner." });
		const both = new Set(hits.map((h) => h.source)).size > 1;
		return result({ answered: true, results: hits, ...(both ? { note: "Results come from the shop's document and from the expert's rule. If they disagree, show both to the owner and don't choose." } : {}) });
	},
};
