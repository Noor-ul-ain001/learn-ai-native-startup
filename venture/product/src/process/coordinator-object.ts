// The coordinator as a Durable Object: one per worker, its state in storage, reached by RPC.
import { DurableObject } from "cloudflare:workers";
import { CoordinatorCore, type CoordinatorState, type Grant } from "./coordinator.ts";

export const COORDINATOR_NAME = "worker:ledger-desk";
const DAILY_BUDGET_STEPS = 50_000;

export class Coordinator extends DurableObject<Env> {
	async #core(): Promise<CoordinatorCore> {
		return new CoordinatorCore({ dailyBudget: DAILY_BUDGET_STEPS }, await this.ctx.storage.get<CoordinatorState>("state"));
	}

	async #save(core: CoordinatorCore): Promise<void> {
		await this.ctx.storage.put("state", core.state);
	}

	async acquire(input: { companyId: string; period: string; holder: string }): Promise<Grant> {
		const core = await this.#core();
		const grant = core.acquire({ ...input, now: Date.now() });
		await this.#save(core);
		return grant;
	}

	async charge(input: { units: number }): Promise<Grant> {
		const core = await this.#core();
		const grant = core.charge({ ...input, now: Date.now() });
		await this.#save(core);
		return grant;
	}

	async release(input: { companyId: string; period: string; holder: string }): Promise<void> {
		const core = await this.#core();
		core.release(input);
		await this.#save(core);
	}

	async stop(by: string): Promise<CoordinatorState> {
		const core = await this.#core();
		core.stop(by);
		await this.#save(core);
		return core.state;
	}

	async start(by: string): Promise<CoordinatorState> {
		const core = await this.#core();
		core.start(by);
		await this.#save(core);
		return core.state;
	}

	async press(to: "stop" | "start", by: string, at: number): Promise<boolean> {
		const core = await this.#core();
		const taken = core.press(to, by, at);
		await this.#save(core);
		return taken;
	}

	async status(): Promise<CoordinatorState> {
		return (await this.#core()).state;
	}
}
