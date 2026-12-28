// The one tool layer's contract. A tool is defined once (name, description for the model, input
// schema, annotations, role, code) and runs the same way in three places: the Pi Durable worker
// (src/worker/), the MCP server (step 21), and plain Node for tests and the cost run (runTool below).
// A tool that must wait for a person returns a park; whoever hosts it wakes it with the decision.
import type { z } from "zod";
import type { ApprovalSignalValue } from "../approvals.ts";
import type { Door } from "../dsor/door.ts";
import type { Action } from "../roles.ts";
import type { EvidenceStore } from "../evidence.ts";
import type { Extractor } from "../extraction.ts";
import { LIMITS, type Limits } from "../platform/limits.ts";
import { WorkerRefusal, type Crew } from "../platform/workers.ts";
import type { UsageLog } from "../platform/usage.ts";
import type { Learning } from "../learning/store.ts";
import type { Search } from "../search/index.ts";
import type { TenantContext } from "../tenant.ts";

/** A durable memo: Pi's `api.memo()` in the worker, a Map in tests. The first value stored wins. */
export interface Memo {
	get<T>(name: string): Promise<T | undefined>;
	set<T>(name: string, candidate: T): Promise<T>;
}

export interface ApprovalSender {
	/** Sends the signed link to the one person who may decide. Never to a shop's customer. */
	send(to: string, companyId: string, link: string): Promise<void>;
}

export interface ToolContext {
	readonly tenant: TenantContext;
	readonly door: Door;
	readonly now: () => number;
	readonly memo: Memo;
	readonly extractor: Extractor;
	readonly approvals: ApprovalSender;
	/** Where page photos are kept as evidence (R2 in the worker). Without one, the door keeps the bytes (tests). */
	readonly evidence?: EvidenceStore;
	/** Where each model call is counted (step 25). */
	readonly usage?: UsageLog;
	/** The shop's documents and the expert's rules (step 32). */
	readonly search?: Search;
	/** Approved lessons for reading this shop's pages (step 43). */
	readonly learning?: Learning;
	/** Which worker takes the call, and whether it may (step 29). */
	readonly crew?: Crew;
	readonly limits?: Limits;
	/** The worker that took the call. */
	readonly worker?: string;
	/** The Durable Object waiting for an answer, when a worker hosts the tool. */
	readonly conversation?: string;
}

export type Wake = { kind: "signal"; value: ApprovalSignalValue } | { kind: "expired" };

export interface ToolCallContext extends ToolContext {
	readonly wake?: Wake;
	readonly checkpoint?: { proposalId: string };
}

export type ToolStep =
	| { kind: "result"; output: Record<string, unknown>; isError?: boolean }
	| { kind: "park"; signalKey: string; until: number; checkpoint: { proposalId: string } };

export interface LedgerTool<I = unknown> {
	readonly name: string;
	readonly title: string;
	/** For the model: what the tool does and when to use it. */
	readonly description: string;
	readonly input: z.ZodType<I>;
	/** MCP tool annotations (step 21 exposes them as they are). */
	readonly annotations: { readonly readOnlyHint: boolean; readonly destructiveHint: boolean; readonly idempotentHint: boolean; readonly openWorldHint: false };
	/** What the tool does in the role table (src/roles.ts): each face checks `can(role, action)` first, and the door re-checks. */
	readonly action: Action;
	/** The ui:// screen that draws the answer, in apps that show screens. */
	readonly screen?: string;
	readonly execute: (input: I, ctx: ToolCallContext) => Promise<ToolStep>;
}

export const result = (output: Record<string, unknown>): ToolStep => ({ kind: "result", output });
export const refusal = (code: string, extra: Record<string, unknown> = {}): ToolStep => ({ kind: "result", output: { code, ...extra }, isError: true });

export function makeMemo(): Memo {
	const values = new Map<string, unknown>();
	return {
		async get<T>(name: string) {
			return values.get(name) as T | undefined;
		},
		async set<T>(name: string, candidate: T) {
			if (!values.has(name)) values.set(name, structuredClone(candidate));
			return values.get(name) as T;
		},
	};
}

export type ToolRun =
	| { kind: "result"; output: Record<string, unknown>; isError: boolean }
	| {
			kind: "parked";
			signalKey: string;
			until: number;
			checkpoint: { proposalId: string };
			/** Wakes the call with a person's decision, as the worker's signal does. */
			deliver(value: ApprovalSignalValue): Promise<ToolRun>;
			/** Wakes the call because the deadline came first. */
			expire(): Promise<ToolRun>;
	  };

/** Runs a tool outside Pi (tests, the cost run): validates input, then follows parks and wakes. */
export async function runTool(tool: LedgerTool, input: unknown, ctx: ToolContext): Promise<ToolRun> {
	const parsed = tool.input.safeParse(input);
	if (!parsed.success) {
		return { kind: "result", output: { code: "INVALID_INPUT", issues: parsed.error.issues.map((i) => i.message) }, isError: true };
	}
	const refused = (code: string, message: string): ToolRun => ({ kind: "result", output: { code, message }, isError: true });
	if (ctx.crew) {
		try {
			ctx = { ...ctx, worker: (await ctx.crew.forTool(ctx.tenant.companyId, tool.name, ctx.worker)).id };
		} catch (error) {
			if (error instanceof WorkerRefusal) return refused(error.code, error.code === "PAYMENT_NEEDED" ? "The shop's plan needs a payment before new work can start. Everything already in the books can still be read." : "The worker for this is not working for the shop just now. The owner can turn it on in the settings.");
			throw error;
		}
	}
	if (ctx.limits && tool.name === "submit_page_photo" && !(await ctx.limits.take(ctx.tenant.companyId, "pages", LIMITS.pages, ctx.now()))) return refused("TOO_MANY_PAGES", "Too many pages were sent today. Try again tomorrow.");
	const step = async (wake?: Wake, checkpoint?: { proposalId: string }): Promise<ToolRun> => {
		const out = await tool.execute(parsed.data, { ...ctx, ...(wake ? { wake } : {}), ...(checkpoint ? { checkpoint } : {}) });
		if (out.kind === "result") return { kind: "result", output: out.output, isError: out.isError ?? false };
		return {
			kind: "parked",
			signalKey: out.signalKey,
			until: out.until,
			checkpoint: out.checkpoint,
			deliver: (value) => step({ kind: "signal", value }, out.checkpoint),
			expire: () => step({ kind: "expired" }, out.checkpoint),
		};
	};
	return step();
}
