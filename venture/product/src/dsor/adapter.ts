// What every adapter provides: the port to the shop's records, and the door's own control-plane
// store (idempotency claims, proposals, the append-only audit). One contract suite holds every
// adapter to the same behaviour (test/contract/).
import type { Role } from "../tenant.ts";
import type { TenantScope, UdhaarBookPort } from "./port.ts";

export type AdapterName = "native-neon" | "fake";

/** The side effect may have happened; nobody can tell yet. Reported as OUTCOME_UNKNOWN, never retried blindly. */
export class OutcomeUnknownError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "OutcomeUnknownError";
	}
}

/** Test hook only: the process "dies" right after a side effect, before the door can finalize. */
export class SimulatedCrash extends Error {
	constructor() {
		super("simulated crash right after the side effect");
		this.name = "SimulatedCrash";
	}
}

export type ClaimState =
	| { state: "claimed" }
	| { state: "in_flight" }
	| { state: "done"; record: ClaimRecord }
	| { state: "conflict" };

export interface ClaimRecord {
	readonly status: "COMMITTED" | "OUTCOME_UNKNOWN" | "REQUIRE_APPROVAL" | "FAILED";
	readonly result?: unknown;
	readonly decisionId: string;
	readonly proposalId?: string;
	readonly payloadHash?: string;
	readonly code?: string;
}

export interface ClaimInput {
	readonly principalId: string;
	readonly operation: string;
	readonly key: string;
	readonly payloadHash: string;
}

export type ProposalStatus = "pending" | "approved" | "rejected" | "expired" | "executing" | "executed" | "outcome_unknown" | "failed";

export interface Proposal {
	readonly proposalId: string;
	readonly operation: string;
	readonly exclusiveOver: string;
	readonly payload: unknown;
	readonly payloadHash: string;
	readonly requestedBy: string;
	readonly expiresAt: number;
	readonly status: ProposalStatus;
	readonly reason?: string;
	readonly decidedBy?: string;
}

export interface AuditRow {
	readonly seq?: number;
	readonly kind: "decision" | "intent" | "outcome" | "approval" | "transition";
	readonly at: number;
	readonly operation: string;
	readonly principal: "human" | "agent";
	readonly userId: string;
	readonly decisionId?: string;
	readonly outcome?: string;
	readonly code?: string;
	readonly idempotencyKey?: string;
	readonly payloadHash?: string;
	readonly adapter?: AdapterName;
	readonly proposalId?: string;
	readonly rules: readonly string[];
	readonly evidence?: readonly string[];
	readonly detail?: string;
}

export interface DoorStore {
	claim(scope: TenantScope, input: ClaimInput): Promise<ClaimState>;
	finishClaim(scope: TenantScope, input: ClaimInput, record: ClaimRecord): Promise<void>;
	appendAudit(scope: TenantScope, row: AuditRow): Promise<void>;
	createProposal(scope: TenantScope, input: Omit<Proposal, "proposalId" | "status">): Promise<Proposal>;
	getProposal(scope: TenantScope, proposalId: string): Promise<Proposal | null>;
	/** Compare-and-set: moves only from `from`; false when the proposal was not in `from`. */
	transitionProposal(scope: TenantScope, proposalId: string, from: ProposalStatus, to: ProposalStatus, by: { by: string; cause: string; reason?: string }): Promise<boolean>;
	findOpenProposal(scope: TenantScope, operation: string, exclusiveOver: string): Promise<Proposal | null>;
}

/** Operations an adapter's test hooks can name: the door operations that reach the port. */
export type HookedOperation = "store_page_photo" | "post_confirmed_day" | "mark_no_udhaar" | "set_statement_status" | "close_month" | "record_hold" | "import_opening";

/** Seeding and inspection for tests and the local cost run. Never reachable from a tool or a face. */
export interface AdapterAdmin {
	migrate(): Promise<void>;
	addMembership(companyId: string, userId: string, role: Role): Promise<void>;
	setRole(companyId: string, userId: string, role: Role): Promise<void>;
	/** A member leaves the shop (Better Auth removeMember): the door refuses them from the next request. */
	removeMembership(companyId: string, userId: string): Promise<void>;
	audit(companyId: string): Promise<AuditRow[]>;
	entryCount(companyId: string): Promise<number>;
	tryRewriteAudit(companyId: string): Promise<void>;
	resolveRestOfMonth(companyId: string, month: string, except: readonly string[]): Promise<void>;
	tamperStatementClosing(companyId: string, statementId: string, closing: string): Promise<void>;
	rawCountAs(asCompany: string, table: "entries"): Promise<number>;
	rawInsertEntryAs(asCompany: string, rowCompany: string): Promise<void>;
	failNext(operation: HookedOperation, error: Error): void;
	/** After the next call of `operation` has done its side effect: throw SimulatedCrash, or wait for `hang`. */
	crashAfterNext(operation: HookedOperation, hang?: () => Promise<never>): void;
	calls(operation: HookedOperation): number;
}

export interface LedgerAdapter extends UdhaarBookPort, DoorStore {
	readonly name: AdapterName;
	readonly admin: AdapterAdmin;
}

/** Wraps an adapter's port calls with the shared test hooks (fail next, crash after, call counts). */
export class TestHooks {
	readonly #failures = new Map<HookedOperation, Error>();
	readonly #crashes = new Map<HookedOperation, (() => Promise<never>) | null>();
	readonly #calls = new Map<HookedOperation, number>();

	failNext(operation: HookedOperation, error: Error): void {
		this.#failures.set(operation, error);
	}
	crashAfterNext(operation: HookedOperation, hang?: () => Promise<never>): void {
		this.#crashes.set(operation, hang ?? null);
	}
	calls(operation: HookedOperation): number {
		return this.#calls.get(operation) ?? 0;
	}

	async around<T>(operation: HookedOperation, run: () => Promise<T>): Promise<T> {
		this.#calls.set(operation, this.calls(operation) + 1);
		const failure = this.#failures.get(operation);
		if (failure) {
			this.#failures.delete(operation);
			throw failure;
		}
		const result = await run();
		if (this.#crashes.has(operation)) {
			const hang = this.#crashes.get(operation);
			this.#crashes.delete(operation);
			if (hang) return hang();
			throw new SimulatedCrash();
		}
		return result;
	}
}
