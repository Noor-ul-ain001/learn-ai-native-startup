// OpenAI Privacy Filter (open weights, Apache 2.0, a preview) on the CPU, with Transformers.js.
// The weights are about 0.9 GB. They stay outside the repo: MODEL_DIR, or a folder in the user's cache.
import { env, pipeline } from "@huggingface/transformers";
import { homedir } from "node:os";
import { join } from "node:path";

export const MODEL = "openai/privacy-filter";
env.cacheDir = process.env.MODEL_DIR ?? join(process.env.LOCALAPPDATA ?? join(homedir(), ".cache"), "ledger-desk-models");
// In the container the weights are in the image: never download at a cold start.
env.allowRemoteModels = process.env.OFFLINE !== "1";

export interface Span { label: string; start: number; end: number; score: number }

export async function loadFilter(): Promise<(text: string) => Promise<Span[]>> {
	const classify = await pipeline("token-classification", MODEL, { device: "cpu", dtype: "q4" });
	return async (text) => {
		const found = (await classify(text, { aggregation_strategy: "simple" })) as { entity_group: string; score: number; word: string }[];
		const spans: Span[] = [];
		let from = 0;
		for (const f of found) {
			// The model gives the words, not where they are: look each up from where the last one ended.
			const word = f.word.trim();
			const start = word ? text.indexOf(word, from) : -1;
			// A span that can't be placed must not vanish: the caller treats an error as "no answer" and fails closed.
			if (start < 0) {
				if (word) throw new Error("a span could not be placed in the text");
				continue;
			}
			spans.push({ label: f.entity_group, start, end: start + word.length, score: f.score });
			from = start + word.length;
		}
		return spans;
	};
}
