// A durable step runner with the Workflows semantics the close relies on, for tests in Node:
// each step's result is saved by name and replayed on the next run; a wait suspends the run until
// its event arrives or its timeout passes (then it throws, as Workflows does). A "restart" is
// simply running the process again over the same saved state. Synthetic data only.
import { EventTimeout, type StepApi } from "../../src/process/close-process.ts";

export class Suspended extends Error {
	constructor(readonly waitingFor: string) {
		super(`suspended waiting for ${waitingFor}`);
	}
}

const UNITS: Record<string, number> = { second: 1_000, minute: 60_000, hour: 3_600_000, day: 86_400_000 };
export function durationMs(text: string): number {
	const m = /^(\d+)\s*(second|minute|hour|day)s?$/.exec(text.trim());
	if (!m) throw new Error(`bad duration ${text}`);
	return Number(m[1]) * UNITS[m[2]!]!;
}

export class FakeWorkflowRun {
	readonly results = new Map<string, unknown>();
	readonly waitsStarted = new Map<string, number>();
	readonly events = new Map<string, unknown>();
	readonly executed: string[] = [];
	readonly clock: { now: number };

	constructor(clock: { now: number }) {
		this.clock = clock;
	}

	/** Delivers an event, as `instance.sendEvent({ type, payload })` would. */
	send(type: string, payload: unknown): void {
		this.events.set(type, payload);
	}

	step(): StepApi {
		return {
			do: async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
				if (this.results.has(name)) return this.results.get(name) as T;
				this.executed.push(name);
				const value = await fn();
				this.results.set(name, value);
				return value;
			},
			waitForEvent: async <T>(name: string, opts: { type: string; timeout: string }): Promise<{ payload: T }> => {
				const key = `wait:${name}`;
				if (this.results.has(key)) return this.results.get(key) as { payload: T };
				if (!this.waitsStarted.has(key)) this.waitsStarted.set(key, this.clock.now);
				if (this.events.has(opts.type)) {
					const got = { payload: this.events.get(opts.type) as T };
					this.results.set(key, got);
					return got;
				}
				if (this.clock.now - this.waitsStarted.get(key)! >= durationMs(opts.timeout)) throw new EventTimeout(opts.type);
				throw new Suspended(opts.type);
			},
			sleep: async (name: string, duration: string): Promise<void> => {
				const key = `sleep:${name}`;
				if (!this.waitsStarted.has(key)) this.waitsStarted.set(key, this.clock.now);
				if (this.clock.now - this.waitsStarted.get(key)! < durationMs(duration)) throw new Suspended(key);
			},
		};
	}
}

/** A Workflow binding as the starter sees it: creating an ID that exists throws, as Cloudflare does. */
export class FakeWorkflowBinding {
	readonly instances = new Map<string, unknown>();
	creates = 0;
	async create(options: { id: string; params: unknown }) {
		this.creates++;
		if (this.instances.has(options.id)) throw new Error(`instance.already_exists: ${options.id}`);
		this.instances.set(options.id, options.params);
		return { id: options.id };
	}
	async get(id: string) {
		if (!this.instances.has(id)) throw new Error("instance.not_found");
		return { id, status: async () => ({ status: "running" }) };
	}
}
