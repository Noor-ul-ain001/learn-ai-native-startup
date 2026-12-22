// Step 16 economy-model eval: runs the same Pi Durable harness, instructions and read-only
// tool as src/pi-worker.ts, against real models, using the model setting in src/model-setting.ts.
// Keys come from the environment (Promptfoo --env-file); no key is ever written in a file here.
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { AssistantEntry, Harness, MemoryStorage, createRegistry, defineExtension, defineTool, type EntryRecord } from "@earendil-works/pi-durable";
import { createModels } from "@earendil-works/pi-ai/models";
import { groqProvider } from "@earendil-works/pi-ai/providers/groq";
import { openrouterProvider } from "@earendil-works/pi-ai/providers/openrouter";
import { obj, opt, str } from "@earendil-works/pi-schema";
import { ACTIVE_MODEL, MODEL_SETTINGS, type ModelSettingName } from "../src/model-setting.ts";
import { answerFromTool, getMonthlySpend, INSTRUCTIONS, type MonthlySpend } from "../src/spend.ts";

interface ProviderOptions {
	config?: { setting?: string };
}

interface RealSetting {
	readonly api: "openrouter" | "groq";
	readonly provider: "openrouter" | "groq";
	readonly modelId: string;
}

function textOf(entry: EntryRecord | undefined): string {
	const parts: string[] = [];
	for (const message of entry?.model ?? []) {
		if (message.role !== "assistant") continue;
		const content: unknown = message.content;
		if (typeof content === "string") {
			parts.push(content);
			continue;
		}
		if (!Array.isArray(content)) continue;
		for (const block of content as Array<{ type?: string; text?: string }>) {
			if (block.type === "text" && typeof block.text === "string") parts.push(block.text);
		}
	}
	return parts.join("").trim();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default class CloseWorkerProvider {
	readonly #settingName: ModelSettingName;
	readonly #setting: RealSetting;

	constructor(options: ProviderOptions) {
		const name = options?.config?.setting ?? ACTIVE_MODEL;
		if (name === "scripted" || !(name in MODEL_SETTINGS)) {
			throw new Error(`unknown model setting "${name}"; use baseline or economy`);
		}
		const setting = MODEL_SETTINGS[name as Exclude<ModelSettingName, "scripted">] as RealSetting;
		if (!("api" in setting)) throw new Error(`model setting "${name}" has no real provider`);
		this.#settingName = name as ModelSettingName;
		this.#setting = setting;
	}

	id() {
		return `close-worker:${this.#settingName}:${this.#setting.modelId}`;
	}

	async callApi(prompt: string) {
		const question = String(prompt);
		const setting = this.#setting;
		const keyVar = setting.api === "openrouter" ? "OPENROUTER_API_KEY" : "GROQ_API_KEY";
		if (!process.env[keyVar]) {
			return { error: `${keyVar} is not set. Run with --env-file pointing to a local .env (never commit it).` };
		}

		const models = createModels();
		models.setProvider(setting.provider === "openrouter" ? openrouterProvider() : groqProvider());

		const toolCalls: string[] = [];
		let toolResult: MonthlySpend | null = null;
		const registry = createRegistry();
		registry.install(
			defineExtension({
				name: "ledger-desk",
				tools: [
					defineTool({
						name: "get_monthly_spend",
						description: "Read this shop's records for one month and total them. Read-only.",
						parameters: obj({ month: str(), category: opt(str()) }),
						replay: "safe",
						execute: async (args) => {
							const result = getMonthlySpend(args.month, args.category);
							toolCalls.push("get_monthly_spend");
							toolResult = result;
							return { output: [{ type: "text", text: JSON.stringify(result) }] };
						},
					}),
				],
			}),
		);

		let harness: Harness | undefined;
		try {
			harness = await Harness.open(
				new MemoryStorage(),
				{ models, registry, settings: { retry: { enabled: true, maxRetries: 3, baseDelayMs: 250 } } },
				BACKGROUND_CONTEXT,
			);
			const root = await harness.root(BACKGROUND_CONTEXT, {
				agent: { model: { provider: setting.provider, modelId: setting.modelId }, instructions: INSTRUCTIONS },
			});
			const submission = await root.submit({ type: "input", content: question }, BACKGROUND_CONTEXT);
			const settled = await submission.wait(BACKGROUND_CONTEXT);
			if (settled.status !== "done") {
				return { error: `run ended ${settled.status}: ${"reason" in settled ? settled.reason : "no reason"}` };
			}
			if (settled.answer === undefined) {
				return { error: "run ended done with no answer entry" };
			}
			const entry = await root.commit((tx) => tx.entry(AssistantEntry, settled.answer), BACKGROUND_CONTEXT);
			const result = toolResult as MonthlySpend | null;
			const output = result ? answerFromTool(result) : textOf(entry);
			const usageState = await harness.usage(BACKGROUND_CONTEXT);
			let inputTokens = 0;
			let outputTokens = 0;
			let cost = 0;
			let totalFromProvider = false;
			for (const usage of Object.values(usageState.models)) {
				const u = usage as {
					input?: number;
					output?: number;
					cost?: { total?: number; totalFromProvider?: boolean };
				};
				inputTokens += Number(u.input ?? 0);
				outputTokens += Number(u.output ?? 0);
				cost += Number(u.cost?.total ?? 0);
				if (u.cost?.totalFromProvider) totalFromProvider = true;
			}
			return {
				output: output || "[no answer]",
				tokenUsage: { total: inputTokens + outputTokens, prompt: inputTokens, completion: outputTokens },
				cost,
				metadata: {
					setting: this.#settingName,
					provider: setting.provider,
					model: setting.modelId,
					toolCalls,
					toolTotal: result?.total ?? null,
					inputTokens,
					outputTokens,
					cost,
					totalFromProvider,
				},
			};
		} catch (error) {
			// A 429 on a free tier clears quickly; wait and try once more.
			const message = error instanceof Error ? error.message : String(error);
			if (/429|rate.?limit/i.test(message)) {
				await sleep(15_000);
				return { error: `rate limited: ${message}` };
			}
			return { error: message };
		} finally {
			await harness?.close(BACKGROUND_CONTEXT).catch(() => undefined);
		}
	}
}
