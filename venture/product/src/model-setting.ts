// The Pi worker's model setting. Moving the worker to another model is a change to this file
// only: the instructions, the tool and the failure tests stay the same.
//
// `scripted` drives the offline failure tests from spec.md (recorded-style model answers, no
// key, no network). `baseline` is the model step 6 and step 13 measured; `economy` is the
// cheaper paid model tested side by side in step 16's Promptfoo run (evals/).
export const MODEL_SETTINGS = {
	scripted: { provider: "faux", modelId: "faux-1" },
	baseline: {
		api: "openrouter",
		provider: "openrouter",
		modelId: "nvidia/nemotron-3-ultra-550b-a55b:free",
	},
	economy: {
		api: "groq",
		provider: "groq",
		modelId: "openai/gpt-oss-20b",
	},
} as const;

export type ModelSettingName = keyof typeof MODEL_SETTINGS;

/** The model the worker runs on when a real model is used: the economy model (step 16). */
export const ACTIVE_MODEL: ModelSettingName = "economy";

/** The failure tests use the scripted model so they need no key and no network. */
export const TEST_MODEL = MODEL_SETTINGS.scripted;
