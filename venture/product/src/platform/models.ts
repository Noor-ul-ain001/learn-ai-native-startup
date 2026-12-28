// Which model may do which work with which data (step 29). A model not on this list for a class of
// data never sees it, even as a fallback: with no allowed model left, the work fails and a person does it.
export type DataClass = "public" | "customer-financial" | "personal";
export type Activity = "read_page";

export interface ModelEntry {
	readonly id: string;
	readonly provider: "openrouter";
	/** USD per million tokens, for estimates. The report uses what the provider charged. */
	readonly priceIn: number;
	readonly priceOut: number;
	readonly timeoutMs: number;
	readonly activities: readonly Activity[];
	readonly classes: readonly DataClass[];
	readonly why: string;
}

export const MODELS: readonly ModelEntry[] = [
	{
		id: "google/gemma-4-31b-it:free",
		provider: "openrouter",
		priceIn: 0,
		priceOut: 0,
		timeoutMs: 120_000,
		activities: ["read_page"],
		classes: ["public"],
		why: "Free endpoints may keep or learn from what they are sent, so it reads made-up pages only.",
	},
];

/** A real page holds people's names and what they owe. A made-up page (dev, staging) holds nobody's. */
export const pageClasses = (madeUp: boolean): readonly DataClass[] => (madeUp ? ["public"] : ["personal", "customer-financial"]);

/** Allowed models for this work, in the order to try them. */
export function route(activity: Activity, classes: readonly DataClass[], models: readonly ModelEntry[] = MODELS): ModelEntry[] {
	if (!classes.length) throw new Error("say which class of data this is");
	return models.filter((m) => m.activities.includes(activity) && classes.every((c) => m.classes.includes(c)));
}

export class NoModelAllowed extends Error {
	constructor(activity: Activity, classes: readonly DataClass[]) {
		super(`no model is allowed to ${activity} with ${classes.join(" and ")} data`);
		this.name = "NoModelAllowed";
	}
}

/** Tries the allowed models in turn. `fallbackFrom` names the model that failed before the one that answered. */
export async function callInPolicy<T>(activity: Activity, classes: readonly DataClass[], call: (model: ModelEntry, fallbackFrom: string | null) => Promise<T>, models: readonly ModelEntry[] = MODELS): Promise<T> {
	const allowed = route(activity, classes, models);
	if (!allowed.length) throw new NoModelAllowed(activity, classes);
	let failedModel: string | null = null;
	let last: unknown;
	for (const model of allowed) {
		try {
			return await call(model, failedModel);
		} catch (error) {
			failedModel = model.id;
			last = error;
		}
	}
	throw last;
}
