// OpenAI Privacy Filter (open weights, Apache 2.0, a preview) on the CPU, with Transformers.js.
// The weights are about 0.9 GB. They stay outside the repo: MODEL_DIR, or a folder in the user's cache.
import { env, pipeline } from "@huggingface/transformers";
import { homedir } from "node:os";
import { join } from "node:path";
import { placeSpans, type Marked, type Span } from "./place.ts";

export const MODEL = "openai/privacy-filter";
env.cacheDir = process.env.MODEL_DIR ?? join(process.env.LOCALAPPDATA ?? join(homedir(), ".cache"), "ledger-desk-models");
// In the container the weights are in the image: never download at a cold start.
env.allowRemoteModels = process.env.OFFLINE !== "1";

export type { Span } from "./place.ts";

export async function loadFilter(): Promise<(text: string) => Promise<Span[]>> {
	const classify = await pipeline("token-classification", MODEL, { device: "cpu", dtype: "q4" });
	// In this tokenizer's vocabulary each character of a token stands for one byte of the text.
	const bytesOf = new Map(Object.entries(vocabulary(classify.tokenizer)).map(([token, id]) => [id, [...token].length]));
	return async (text) => {
		const marked = (await classify(text, { aggregation_strategy: "none" })) as Marked[];
		// The same call the pipeline makes, so the token numbers match.
		const { input_ids } = classify.tokenizer([text], { padding: true, truncation: true }) as { input_ids: { tolist(): (bigint | number)[][] } };
		const ids = input_ids.tolist()[0]!.map(Number);
		return placeSpans(text, ids.map((id) => bytesOf.get(id) ?? 0), marked);
	};
}

function vocabulary(tokenizer: unknown): Record<string, number> {
	const all = (tokenizer as { get_vocab(): Map<string, number> | Record<string, number> }).get_vocab();
	return all instanceof Map ? Object.fromEntries(all) : all;
}
