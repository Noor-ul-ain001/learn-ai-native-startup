// One coordinator per worker (book lesson 34.7): a budget, a lock per company and period, and a stop
// switch. Every process step asks it first, so a runaway process, two closes of one month and an
// emergency stop are handled in one place. The logic is plain code (tested in Node); the
// `Coordinator` Durable Object (coordinator-object.ts) keeps it in storage, one instance per worker.

export interface CoordinatorState {
	stopped: boolean;
	stoppedBy?: string;
	/** When the switch was last pressed. An older press, or the same one again, is ignored. */
	switchedAt?: number;
	budget: { day: number; used: number };
	locks: Record<string, { holder: string; since: number }>;
}

export type Grant = { ok: true } | { ok: false; reason: "stopped" | "locked" | "budget_exhausted" | "wrong_company"; heldBy?: string };

const DAY_MS = 86_400_000;

export class CoordinatorCore {
	readonly state: CoordinatorState;
	readonly #dailyBudget: number;

	constructor(options: { dailyBudget: number }, state?: CoordinatorState) {
		this.#dailyBudget = options.dailyBudget;
		this.state = state ?? { stopped: false, budget: { day: 0, used: 0 }, locks: {} };
	}

	/** Takes (or re-takes) the lock for one company's period. The holder is a process ID of that company. */
	acquire(input: { companyId: string; period: string; holder: string; now: number }): Grant {
		if (!input.holder.startsWith(`company:${input.companyId}:`)) return { ok: false, reason: "wrong_company" };
		if (this.state.stopped) return { ok: false, reason: "stopped" };
		const key = `company:${input.companyId}:period:${input.period}`;
		const held = this.state.locks[key];
		if (held && held.holder !== input.holder) return { ok: false, reason: "locked", heldBy: held.holder };
		this.state.locks[key] = { holder: input.holder, since: held?.since ?? input.now };
		return { ok: true };
	}

	/** Called before each new step: refuses new work when stopped or over the day's budget. A running step is never cut off. */
	charge(input: { units: number; now: number }): Grant {
		if (this.state.stopped) return { ok: false, reason: "stopped" };
		const day = Math.floor(input.now / DAY_MS);
		if (this.state.budget.day !== day) this.state.budget = { day, used: 0 };
		if (this.state.budget.used + input.units > this.#dailyBudget) return { ok: false, reason: "budget_exhausted" };
		this.state.budget.used += input.units;
		return { ok: true };
	}

	release(input: { companyId: string; period: string; holder: string }): void {
		const key = `company:${input.companyId}:period:${input.period}`;
		if (this.state.locks[key]?.holder === input.holder) delete this.state.locks[key];
	}

	stop(by: string): void {
		this.state.stopped = true;
		this.state.stoppedBy = by;
	}

	start(_by: string): void {
		this.state.stopped = false;
		delete this.state.stoppedBy;
	}

	/** The founder's press, in the order it was made. False when a newer one was already taken. */
	press(to: "stop" | "start", by: string, at: number): boolean {
		if (at <= (this.state.switchedAt ?? 0)) return false;
		this[to](by);
		this.state.switchedAt = at;
		return true;
	}
}

/** The process's view of the coordinator, whether in memory (tests) or the Durable Object (product). */
export interface CoordinatorClient {
	acquire(input: { companyId: string; period: string; holder: string }): Promise<Grant>;
	charge(input: { units: number }): Promise<Grant>;
	release(input: { companyId: string; period: string; holder: string }): Promise<void>;
}

