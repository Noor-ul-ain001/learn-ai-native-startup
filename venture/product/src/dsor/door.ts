// The governed door (DSoR v1.4.0, section 21 command pipeline), the only way to a shop's records.
// Every command: authenticate -> resolve tenant -> authority (role re-checked in the company's own
// records) -> authorize (deny by default) -> validate -> idempotency claim -> fresh state ->
// controls from admitted KSoR rules -> RECORD DECISION (refusals too) -> [proposal, if a person must
// approve] -> WRITE INTENT -> execute through the port -> FINALIZE (COMMITTED | FAILED | OUTCOME_UNKNOWN).
// Not full DSoR conformance: no delegations, masking, outbox or decision bundles in this slice.
import { APPROVAL_TTL_MS, signApprovalLink, verifyApprovalLink, type ApprovalSignalValue } from "../approvals.ts";
import { payloadHash } from "../crypto.ts";
import { cite } from "../ksor/rules.ts";
import { can } from "../roles.ts";
import type { Role, TenantContext } from "../tenant.ts";
import { OutcomeUnknownError, SimulatedCrash, type AdapterName, type AuditRow, type ClaimInput, type ClaimRecord, type LedgerAdapter, type Proposal } from "./adapter.ts";
import { OPERATIONS, Refusal, type OperationContract, type OperationName } from "./operations.ts";
import type { DayCheck, TenantScope } from "./port.ts";
import type { Settled } from "../platform/usage.ts";

interface ResultBase {
	readonly trace: string[];
	readonly decisionId: string;
	readonly idempotencyKey?: string;
	readonly payloadHash?: string;
	readonly proposalId?: string;
	readonly replayed?: boolean;
	readonly code?: string;
	readonly detail?: string;
}

export type DoorResult =
	// biome-ignore lint/suspicious/noExplicitAny: each operation has its own result shape; tools narrow it.
	| (ResultBase & { readonly status: "COMMITTED"; readonly result: any; readonly semantics: string })
	| (ResultBase & { readonly status: "DENIED"; readonly code: string })
	| (ResultBase & { readonly status: "REQUIRE_APPROVAL"; readonly proposalId: string; readonly payloadHash: string; readonly expiresAt: number })
	| (ResultBase & { readonly status: "OUTCOME_UNKNOWN" })
	| (ResultBase & { readonly status: "FAILED"; readonly code: string });

/** One stored proposal as a person or a screen sees it. */
export interface ProposalView {
	readonly companyId: string;
	readonly proposalId: string;
	readonly requestedBy: string;
	readonly operation: string;
	readonly payload: unknown;
	readonly payloadHash: string;
	readonly expiresAt: number;
	readonly status: string;
}

/** How long a pass on a screen lasts. The proposal itself still expires after 48 hours. */
export const PASS_TTL_MS = 30 * 60 * 1000;

const viewOf = (companyId: string, p: Proposal): ProposalView => ({ companyId, proposalId: p.proposalId, requestedBy: p.requestedBy, operation: p.operation, payload: p.payload, payloadHash: p.payloadHash, expiresAt: p.expiresAt, status: p.status });

export interface DoorOptions {
	readonly adapters: Partial<Record<AdapterName, LedgerAdapter>>;
	/** Which adapter a company uses comes from its settings, never from tool input. */
	/** Told after a person's decision was carried out or was a rejection (step 25). It can't change or stop either. */
	readonly settled?: (event: Settled) => Promise<void>;
	readonly settings: { adapterFor(companyId: string): Promise<AdapterName> };
	readonly now: () => number;
	readonly linkSecret: string;
}

interface Caller {
	readonly ctx: TenantContext;
	readonly scope: TenantScope;
	readonly adapter: LedgerAdapter;
	readonly role: Role | null;
	readonly trace: string[];
}

type Prelude = { ok: true; caller: Caller } | { ok: false; result: DoorResult };

const TERMINAL = new Set(["rejected", "expired", "executed", "failed"]);

export class Door {
	readonly #o: DoorOptions;

	constructor(options: DoorOptions) {
		this.#o = options;
	}

	now(): number {
		return this.#o.now();
	}

	/** Runs one command through the pipeline. */
	async run(ctx: TenantContext, operation: OperationName, input: unknown, opts: { idempotencyKey?: string } = {}): Promise<DoorResult> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return prelude.result;
		const caller = prelude.caller;
		const contract = Object.hasOwn(OPERATIONS, operation) ? (OPERATIONS[operation] as unknown as OperationContract) : undefined;
		caller.trace.push("authorize");
		if (!contract) return this.#deny(caller, String(operation), "UNKNOWN_OPERATION", "permission is denied by default: no such operation", []);
		if (!caller.role || !contract.roles.includes(caller.role)) return this.#deny(caller, contract.name, "PERMISSION_DENIED", "this person's role may not do this", contract.rules);
		caller.trace.push("validate");
		const parsed = contract.input.safeParse(input);
		if (!parsed.success) return this.#deny(caller, contract.name, "VALIDATION_FAILED", parsed.error.issues.map((i) => i.message).join("; "), contract.rules);
		return this.#pipeline(caller, contract, parsed.data, { key: opts.idempotencyKey });
	}

	/** Executes an approved proposal's stored payload (DSOR-APR-10, APR-13): the caller supplies no payload. */
	async execute(ctx: TenantContext, proposalId: string): Promise<DoorResult> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return prelude.result;
		const caller = prelude.caller;
		caller.trace.push("authorize");
		const proposal = await caller.adapter.getProposal(caller.scope, proposalId);
		if (!proposal) return this.#deny(caller, "proposal.execute", "NOT_FOUND", "no such proposal", []);
		const contract = OPERATIONS[proposal.operation as OperationName] as unknown as OperationContract;
		if (!caller.role || !contract.roles.includes(caller.role)) return this.#deny(caller, contract.name, "PERMISSION_DENIED", "this person's role may not do this", contract.rules);
		if (proposal.status === "pending") {
			if (await this.#expireIfDue(caller, proposal)) return this.#deny(caller, contract.name, "PROPOSAL_EXPIRED", "the approval window passed", contract.rules, proposal.proposalId);
			return this.#deny(caller, contract.name, "APPROVAL_REQUIRED", "the owner has not approved this yet", contract.rules, proposal.proposalId);
		}
		if (proposal.status === "rejected") return this.#deny(caller, contract.name, "PROPOSAL_REJECTED", proposal.reason ?? "the owner rejected it", contract.rules, proposal.proposalId);
		if (proposal.status === "expired") return this.#deny(caller, contract.name, "PROPOSAL_EXPIRED", "the approval window passed", contract.rules, proposal.proposalId);
		if (proposal.status === "failed") return this.#deny(caller, contract.name, "PROPOSAL_FAILED", proposal.reason ?? "this approval was let go or could not be carried out", contract.rules, proposal.proposalId);
		caller.trace.push("validate");
		const done = await this.#pipeline(caller, contract, proposal.payload, { key: proposal.proposalId, proposal });
		if (done.status === "COMMITTED") await this.#tellSettled(caller, proposal, "carried_out");
		return done;
	}

	async #tellSettled(caller: Caller, proposal: Proposal, decision: Settled["decision"]): Promise<void> {
		try {
			await this.#o.settled?.({
				companyId: caller.scope.companyId,
				operation: proposal.operation,
				proposalId: proposal.proposalId,
				payload: proposal.payload,
				decision,
				dayCheck: (day): Promise<DayCheck | null> => caller.adapter.readDayCheck(caller.scope, day),
			});
		} catch (error) {
			// Counting never undoes or repeats what was done in the books.
			console.error(JSON.stringify({ event: "usage_not_recorded", proposalId: proposal.proposalId, kind: error instanceof Error ? error.name : "unknown" }));
		}
	}

	/** A person approves or rejects a proposal. Only a human principal, in the owner's role (DSOR-APR-05a). */
	async decide(ctx: TenantContext, input: { proposalId: string; payloadHash?: string; decision: "approve" | "reject"; reason?: string }): Promise<DoorResult> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return prelude.result;
		const caller = prelude.caller;
		caller.trace.push("authorize");
		if (ctx.principal !== "human") return this.#deny(caller, "proposal.approve", "AGENT_CANNOT_APPROVE", "relayed input is not approval evidence", [6], input.proposalId);
		if (!can(caller.role, "approve")) return this.#deny(caller, "proposal.approve", "PERMISSION_DENIED", "this role may not approve", [6], input.proposalId);
		const proposal = await caller.adapter.getProposal(caller.scope, input.proposalId);
		if (!proposal) return this.#deny(caller, "proposal.approve", "NOT_FOUND", "no such proposal", [6]);
		const contract = OPERATIONS[proposal.operation as OperationName] as unknown as OperationContract;
		if (proposal.status !== "pending") return this.#deny(caller, contract.name, "PROPOSAL_TERMINAL", `this proposal is already ${proposal.status}`, [6], proposal.proposalId);
		if (await this.#expireIfDue(caller, proposal)) return this.#deny(caller, contract.name, "PROPOSAL_EXPIRED", "the approval window passed", [6], proposal.proposalId);
		if (input.payloadHash !== proposal.payloadHash) return this.#deny(caller, contract.name, "APPROVAL_MISMATCH", "what was approved is not what is stored", [6], proposal.proposalId);
		const to = input.decision === "approve" ? "approved" : "rejected";
		const moved = await caller.adapter.transitionProposal(caller.scope, proposal.proposalId, "pending", to, { by: ctx.userId, cause: "owner decision", reason: input.reason });
		if (!moved) return this.#deny(caller, contract.name, "PROPOSAL_TERMINAL", "this proposal was decided already", [6], proposal.proposalId);
		const decisionId = crypto.randomUUID();
		caller.trace.push("record_decision");
		await this.#audit(caller, {
			kind: "approval",
			operation: contract.name,
			decisionId,
			outcome: to.toUpperCase(),
			proposalId: proposal.proposalId,
			rules: contract.rules.map(cite),
			...(input.reason ? { detail: input.reason } : {}),
		});
		// A rejected statement version is kept as rejected, with its reason (spec F6).
		if (to === "rejected" && contract.name === "approve_statement") {
			const payload = proposal.payload as { statementId: string; version: number };
			await this.#sideEffect(caller, "set_statement_status", decisionId, contract.rules, () =>
				caller.adapter.setStatementStatus(caller.scope, { ...payload, status: "rejected", reason: input.reason ?? "rejected by the owner", decisionId }, `reject:${proposal.proposalId}`),
			);
		}
		if (to === "rejected") await this.#tellSettled(caller, proposal, "rejected");
		const signal: ApprovalSignalValue = { proposalId: proposal.proposalId, decision: to, decisionId, ...(input.reason ? { reason: input.reason } : {}) };
		return { status: "COMMITTED", result: { signal }, semantics: "IDEMPOTENT", decisionId, trace: caller.trace, proposalId: proposal.proposalId };
	}

	/** The owner decides through a signed link: the link alone proves who may decide, for which shop. */
	async decideByLink(link: string, input: { decision: "approve" | "reject"; reason?: string }, session?: TenantContext): Promise<DoorResult> {
		const checked = await verifyApprovalLink(this.#o.linkSecret, link, this.#o.now());
		if (!checked.ok) {
			if (checked.reason === "expired" && checked.claims) await this.#expireByClaims(checked.claims.companyId, checked.claims.reviewer, checked.claims.proposalId);
			return { status: "DENIED", code: checked.reason === "expired" ? "LINK_EXPIRED" : "INVALID_LINK", decisionId: "none", trace: ["verify_link"] };
		}
		const { claims } = checked;
		if (session && (session.companyId !== claims.companyId || session.userId !== claims.reviewer)) {
			return { status: "DENIED", code: "INVALID_LINK", decisionId: "none", trace: ["verify_link"] };
		}
		const ctx: TenantContext = { companyId: claims.companyId, userId: claims.reviewer, sessionId: `link:${claims.proposalId}`, principal: "human" };
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return prelude.result;
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, claims.proposalId);
		if (!proposal) return { status: "DENIED", code: "INVALID_LINK", decisionId: "none", trace: ["verify_link"] };
		if (proposal.status !== "pending") return this.#deny(prelude.caller, proposal.operation, "LINK_USED", "this link was used already", [6], proposal.proposalId);
		return this.decide(ctx, { proposalId: proposal.proposalId, payloadHash: proposal.payloadHash, decision: input.decision, reason: input.reason });
	}

	/** What the link page shows the owner: the door's own rendering of the stored payload (DSOR-APR-06a). */
	async viewByLink(link: string): Promise<({ ok: true; reviewer: string } & ProposalView) | { ok: false; code: string }> {
		const checked = await verifyApprovalLink(this.#o.linkSecret, link, this.#o.now());
		if (!checked.ok) return { ok: false, code: checked.reason === "expired" ? "LINK_EXPIRED" : "INVALID_LINK" };
		const adapter = await this.#adapterFor(checked.claims.companyId);
		const proposal = adapter && (await adapter.getProposal({ companyId: checked.claims.companyId }, checked.claims.proposalId));
		if (!proposal) return { ok: false, code: "INVALID_LINK" };
		return { ok: true, reviewer: checked.claims.reviewer, ...viewOf(checked.claims.companyId, proposal) };
	}

	/** One proposal of the caller's own company, for a member who may read the books. */
	async viewProposal(ctx: TenantContext, proposalId: string): Promise<ProposalView | null> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok || !can(prelude.caller.role, "read")) return null;
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId);
		return proposal ? viewOf(ctx.companyId, proposal) : null;
	}

	/** The open proposal over one resource (for example `day:2026-12-03`), for a member who may read the books. */
	async pendingFor(ctx: TenantContext, operation: OperationName, exclusiveOver: string): Promise<ProposalView | null> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok || !can(prelude.caller.role, "read")) return null;
		const proposal = await prelude.caller.adapter.findOpenProposal(prelude.caller.scope, operation, exclusiveOver);
		return proposal ? viewOf(ctx.companyId, proposal) : null;
	}

	/**
	 * A short-lived pass for the signed-in person to decide one proposal of their own company, for a
	 * screen or page they are looking at. Never for an agent, and never for a role that may not approve.
	 */
	async issuePass(ctx: TenantContext, proposalId: string, ttlMs = PASS_TTL_MS): Promise<string | null> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok || ctx.principal !== "human" || !can(prelude.caller.role, "approve")) return null;
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId);
		if (!proposal || proposal.status !== "pending") return null;
		return signApprovalLink(this.#o.linkSecret, { companyId: ctx.companyId, proposalId, reviewer: ctx.userId, exp: Math.min(proposal.expiresAt, this.#o.now() + ttlMs) });
	}

	/** Signs the link for a pending proposal of the caller's own company. */
	async issueLink(ctx: TenantContext, proposalId: string, conversation?: string): Promise<string | null> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return null;
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId);
		if (!proposal || proposal.status !== "pending") return null;
		return signApprovalLink(this.#o.linkSecret, { companyId: ctx.companyId, proposalId, reviewer: proposal.requestedBy, exp: proposal.expiresAt, ...(conversation ? { conversation } : {}) });
	}

	/** Records that nobody answered in time (spec F5): pending -> expired, with an audit row. */
	async expire(ctx: TenantContext, proposalId: string): Promise<{ status: string }> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return { status: "unknown" };
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId);
		if (!proposal) return { status: "unknown" };
		if (proposal.status === "pending") await this.#expireIfDue(prelude.caller, proposal);
		return { status: (await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId))?.status ?? "unknown" };
	}

	/** Lets go of an approval that will not be carried out: approved -> failed, with an audit row. Nothing is executed, and the same thing can be asked again. */
	async withdraw(ctx: TenantContext, proposalId: string, why: string): Promise<boolean> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return false;
		const { caller } = prelude;
		const proposal = await caller.adapter.getProposal(caller.scope, proposalId);
		if (!proposal || !caller.role || !OPERATIONS[proposal.operation as OperationName].roles.includes(caller.role)) return false;
		const moved = await caller.adapter.transitionProposal(caller.scope, proposalId, "approved", "failed", { by: ctx.userId, cause: "withdrawn", reason: why });
		if (moved) await this.#audit(caller, { kind: "approval", operation: proposal.operation, outcome: "WITHDRAWN", proposalId, rules: [cite(6)], decisionId: crypto.randomUUID(), detail: why });
		return moved;
	}

	/** A person settles an OUTCOME_UNKNOWN by key, with the evidence they checked (DSOR-UNK-04a, 04d). */
	async reconcile(ctx: TenantContext, input: { proposalId: string; outcome: "COMMITTED" | "FAILED"; evidence: string }): Promise<DoorResult> {
		const prelude = await this.#prelude(ctx);
		if (!prelude.ok) return prelude.result;
		const caller = prelude.caller;
		caller.trace.push("authorize");
		if (ctx.principal !== "human") return this.#deny(caller, "reconcile", "AGENT_CANNOT_RECONCILE", "an agent never settles an unknown outcome", [20], input.proposalId);
		if (caller.role !== "shop_owner") return this.#deny(caller, "reconcile", "PERMISSION_DENIED", "only the shop owner reconciles", [20], input.proposalId);
		const proposal = await caller.adapter.getProposal(caller.scope, input.proposalId);
		if (!proposal || proposal.status !== "outcome_unknown") return this.#deny(caller, "reconcile", "NOT_UNKNOWN", "nothing to reconcile", [20], input.proposalId);
		const to = input.outcome === "COMMITTED" ? "executed" : "failed";
		await caller.adapter.transitionProposal(caller.scope, proposal.proposalId, "outcome_unknown", to, { by: ctx.userId, cause: "reconciliation", reason: input.evidence });
		const decisionId = crypto.randomUUID();
		await this.#audit(caller, { kind: "outcome", operation: proposal.operation, decisionId, outcome: input.outcome, proposalId: proposal.proposalId, rules: [cite(20)], detail: input.evidence, idempotencyKey: proposal.proposalId });
		await caller.adapter.finishClaim(caller.scope, this.#claimFor(proposal.operation, proposal.proposalId, proposal.payloadHash), {
			status: input.outcome === "COMMITTED" ? "COMMITTED" : "FAILED",
			decisionId,
			proposalId: proposal.proposalId,
			...(input.outcome === "FAILED" ? { code: "RECONCILED_FAILED" } : {}),
		});
		return { status: "COMMITTED", result: { reconciled: input.outcome }, semantics: "IDEMPOTENT", decisionId, trace: caller.trace, proposalId: proposal.proposalId };
	}

	// --- the pipeline -------------------------------------------------------------------------

	async #pipeline(caller: Caller, contract: OperationContract, input: unknown, opts: { key?: string; proposal?: Proposal }): Promise<DoorResult> {
		const hash = opts.proposal?.payloadHash ?? (await payloadHash({ operation: contract.name, input }));
		const rules = contract.rules.map(cite);
		const isWrite = contract.kind === "write";
		const key = opts.key ?? `auto:${hash}`;
		const claim = this.#claimFor(contract.name, key, hash, opts.proposal ? "proposal" : caller.ctx.userId);
		let recovering = false;

		if (isWrite) {
			caller.trace.push("idempotency_claim");
			const claimed = await caller.adapter.claim(caller.scope, claim);
			if (claimed.state === "conflict") return this.#deny(caller, contract.name, "IDEMPOTENCY_CONFLICT", "this key was used with a different payload", contract.rules, opts.proposal?.proposalId, key);
			if (claimed.state === "done") return this.#replay(caller, claimed.record, key, hash);
			if (claimed.state === "in_flight") {
				// An intent with no outcome: the process died mid-command (DSOR-EXE-04b). Only an adapter that is
				// idempotent by key downstream may be called again with the same key (DSOR-UNK-02); otherwise unknown.
				if (!contract.downstreamIdempotent) return this.#unknown(caller, contract, claim, key, hash, "an earlier attempt has no outcome", opts.proposal);
				recovering = true;
			}
		}

		if (!recovering) {
			caller.trace.push("read_state");
			try {
				if (contract.requiresApproval && !opts.proposal && contract.exclusiveOver) {
					const open = await caller.adapter.findOpenProposal(caller.scope, contract.name, contract.exclusiveOver(input));
					if (open) throw new Refusal("CONFLICT", `proposal ${open.proposalId} is already open for this`);
				}
				await contract.precondition?.(caller.adapter, caller.scope, input);
			} catch (error) {
				if (!(error instanceof Refusal)) throw error;
				caller.trace.push("controls");
				if (isWrite) await caller.adapter.finishClaim(caller.scope, claim, { status: "FAILED", decisionId: "refused", code: error.code });
				if (opts.proposal && opts.proposal.status === "approved") {
					// Re-evaluated at execution and refused: the proposal is invalidated without executing (DSOR-APR-03c).
					await caller.adapter.transitionProposal(caller.scope, opts.proposal.proposalId, "approved", "failed", { by: caller.ctx.userId, cause: "invalidated", reason: error.message });
				}
				return this.#deny(caller, contract.name, error.code, error.message, contract.rules, opts.proposal?.proposalId, isWrite ? key : undefined, true);
			}
			caller.trace.push("controls");
		}

		const needsProposal = contract.requiresApproval && !opts.proposal;
		const decisionId = crypto.randomUUID();
		caller.trace.push("record_decision");
		await this.#audit(caller, {
			kind: "decision",
			operation: contract.name,
			decisionId,
			outcome: needsProposal ? "REQUIRE_APPROVAL" : "ALLOW",
			rules,
			payloadHash: hash,
			...(isWrite ? { idempotencyKey: key } : {}),
			...(opts.proposal ? { proposalId: opts.proposal.proposalId } : {}),
			...(recovering ? { detail: "recovering an intent with no outcome, by the same key" } : {}),
		});

		if (needsProposal) {
			const expiresAt = this.#o.now() + APPROVAL_TTL_MS;
			const proposal = await caller.adapter.createProposal(caller.scope, {
				operation: contract.name,
				exclusiveOver: contract.exclusiveOver?.(input) ?? contract.name,
				payload: input,
				payloadHash: hash,
				requestedBy: caller.ctx.userId,
				expiresAt,
			});
			const record: ClaimRecord = { status: "REQUIRE_APPROVAL", decisionId, proposalId: proposal.proposalId, payloadHash: hash, result: { expiresAt } };
			await caller.adapter.finishClaim(caller.scope, claim, record);
			return { status: "REQUIRE_APPROVAL", proposalId: proposal.proposalId, payloadHash: hash, expiresAt, decisionId, trace: caller.trace, idempotencyKey: key };
		}

		if (!isWrite) {
			caller.trace.push("execute");
			const result = await contract.execute(caller.adapter, caller.scope, input, key);
			caller.trace.push("finalize");
			return { status: "COMMITTED", result, semantics: contract.semantics, decisionId, trace: caller.trace };
		}

		if (opts.proposal && opts.proposal.status === "approved") {
			await caller.adapter.transitionProposal(caller.scope, opts.proposal.proposalId, "approved", "executing", { by: caller.ctx.userId, cause: "execute" });
		}
		caller.trace.push("write_intent");
		await this.#audit(caller, { kind: "intent", operation: contract.name, decisionId, idempotencyKey: key, payloadHash: hash, adapter: caller.adapter.name, rules, ...(opts.proposal ? { proposalId: opts.proposal.proposalId } : {}) });

		caller.trace.push("execute");
		let result: unknown;
		try {
			result = await contract.execute(caller.adapter, caller.scope, input, key);
		} catch (error) {
			if (error instanceof SimulatedCrash) throw error; // the process "died": nothing after this line runs
			if (error instanceof OutcomeUnknownError) return this.#unknown(caller, contract, claim, key, hash, error.message, opts.proposal, decisionId);
			const message = error instanceof Error ? error.message : String(error);
			await this.#audit(caller, { kind: "outcome", operation: contract.name, decisionId, outcome: "FAILED", code: "EXECUTION_FAILED", idempotencyKey: key, rules, detail: message });
			await caller.adapter.finishClaim(caller.scope, claim, { status: "FAILED", decisionId, code: "EXECUTION_FAILED" });
			if (opts.proposal) await caller.adapter.transitionProposal(caller.scope, opts.proposal.proposalId, "executing", "failed", { by: caller.ctx.userId, cause: "execution failed", reason: message });
			return { status: "FAILED", code: "EXECUTION_FAILED", detail: message, decisionId, trace: caller.trace, idempotencyKey: key };
		}

		caller.trace.push("finalize");
		await this.#audit(caller, {
			kind: "outcome",
			operation: contract.name,
			decisionId,
			outcome: "COMMITTED",
			idempotencyKey: key,
			rules,
			evidence: contract.evidence?.(input) ?? [],
			...(opts.proposal ? { proposalId: opts.proposal.proposalId } : {}),
		});
		await caller.adapter.finishClaim(caller.scope, claim, { status: "COMMITTED", decisionId, result, payloadHash: hash, ...(opts.proposal ? { proposalId: opts.proposal.proposalId } : {}) });
		if (opts.proposal) await caller.adapter.transitionProposal(caller.scope, opts.proposal.proposalId, "executing", "executed", { by: caller.ctx.userId, cause: "committed" });
		return { status: "COMMITTED", result, semantics: contract.semantics, decisionId, trace: caller.trace, idempotencyKey: key, payloadHash: hash, ...(opts.proposal ? { proposalId: opts.proposal.proposalId } : {}) };
	}

	async #unknown(caller: Caller, contract: OperationContract, claim: ClaimInput, key: string, hash: string, why: string, proposal?: Proposal, decisionId = crypto.randomUUID()): Promise<DoorResult> {
		await this.#audit(caller, { kind: "outcome", operation: contract.name, decisionId, outcome: "OUTCOME_UNKNOWN", idempotencyKey: key, rules: contract.rules.map(cite), detail: why, ...(proposal ? { proposalId: proposal.proposalId } : {}) });
		await caller.adapter.finishClaim(caller.scope, claim, { status: "OUTCOME_UNKNOWN", decisionId, payloadHash: hash, ...(proposal ? { proposalId: proposal.proposalId } : {}) });
		if (proposal) {
			const moved = await caller.adapter.transitionProposal(caller.scope, proposal.proposalId, "executing", "outcome_unknown", { by: caller.ctx.userId, cause: why });
			if (!moved) await caller.adapter.transitionProposal(caller.scope, proposal.proposalId, "approved", "outcome_unknown", { by: caller.ctx.userId, cause: why });
		}
		return { status: "OUTCOME_UNKNOWN", decisionId, trace: caller.trace, idempotencyKey: key, detail: "a person reconciles this by its key; it is not retried", ...(proposal ? { proposalId: proposal.proposalId } : {}) };
	}

	#replay(caller: Caller, record: ClaimRecord, key: string, hash: string): DoorResult {
		const base = { decisionId: record.decisionId, trace: caller.trace, idempotencyKey: key, replayed: true, ...(record.proposalId ? { proposalId: record.proposalId } : {}) };
		switch (record.status) {
			case "COMMITTED":
				return { ...base, status: "COMMITTED", result: record.result, semantics: "IDEMPOTENT", payloadHash: hash };
			case "REQUIRE_APPROVAL":
				return { ...base, status: "REQUIRE_APPROVAL", proposalId: record.proposalId ?? "", payloadHash: record.payloadHash ?? hash, expiresAt: (record.result as { expiresAt: number }).expiresAt };
			case "OUTCOME_UNKNOWN":
				return { ...base, status: "OUTCOME_UNKNOWN" };
			default:
				return { ...base, status: "FAILED", code: record.code ?? "FAILED" };
		}
	}

	async #sideEffect(caller: Caller, operation: string, decisionId: string, ruleOrders: readonly number[], run: () => Promise<unknown>): Promise<void> {
		const rules = ruleOrders.map(cite);
		await this.#audit(caller, { kind: "intent", operation, decisionId, adapter: caller.adapter.name, rules });
		await run();
		await this.#audit(caller, { kind: "outcome", operation, decisionId, outcome: "COMMITTED", rules });
	}

	async #prelude(ctx: TenantContext): Promise<Prelude> {
		const trace = ["authenticate"];
		if (!ctx || !ctx.companyId || !ctx.userId || (ctx.principal !== "human" && ctx.principal !== "agent")) {
			return { ok: false, result: { status: "DENIED", code: "UNAUTHENTICATED", decisionId: "none", trace } };
		}
		trace.push("resolve_tenant");
		const adapter = await this.#adapterFor(ctx.companyId);
		if (!adapter) return { ok: false, result: { status: "DENIED", code: "UNAUTHENTICATED", decisionId: "none", trace } };
		const scope = { companyId: ctx.companyId };
		trace.push("authority");
		const role = await adapter.membership(scope, ctx.userId);
		return { ok: true, caller: { ctx, scope, adapter, role, trace } };
	}

	async #adapterFor(companyId: string): Promise<LedgerAdapter | undefined> {
		const name = await this.#o.settings.adapterFor(companyId);
		return this.#o.adapters[name];
	}

	async #expireIfDue(caller: Caller, proposal: Proposal): Promise<boolean> {
		if (this.#o.now() < proposal.expiresAt) return false;
		const moved = await caller.adapter.transitionProposal(caller.scope, proposal.proposalId, "pending", "expired", { by: "system", cause: "approval window passed" });
		if (moved) await this.#audit(caller, { kind: "approval", operation: proposal.operation, outcome: "EXPIRED", proposalId: proposal.proposalId, rules: [cite(6)], decisionId: crypto.randomUUID() });
		return true;
	}

	async #expireByClaims(companyId: string, userId: string, proposalId: string): Promise<void> {
		const prelude = await this.#prelude({ companyId, userId, sessionId: "link", principal: "human" });
		if (!prelude.ok) return;
		const proposal = await prelude.caller.adapter.getProposal(prelude.caller.scope, proposalId);
		if (proposal?.status === "pending") await this.#expireIfDue(prelude.caller, proposal);
	}

	#claimFor(operation: string, key: string, hash: string, principalId = "proposal"): ClaimInput {
		return { principalId, operation, key, payloadHash: hash };
	}

	async #audit(caller: Caller, row: Omit<AuditRow, "at" | "principal" | "userId">): Promise<void> {
		await caller.adapter.appendAudit(caller.scope, { ...row, at: this.#o.now(), principal: caller.ctx.principal, userId: caller.ctx.userId });
	}

	async #deny(caller: Caller, operation: string, code: string, detail: string, ruleOrders: readonly number[], proposalId?: string, idempotencyKey?: string, alreadyTraced = false): Promise<DoorResult> {
		if (!alreadyTraced && !caller.trace.includes("controls")) caller.trace.push("controls");
		caller.trace.push("record_decision");
		const decisionId = crypto.randomUUID();
		// DSOR-EXE-02: the decision is durable before the answer, a refusal included.
		await this.#audit(caller, { kind: "decision", operation, decisionId, outcome: "DENY", code, detail, rules: ruleOrders.map(cite), ...(proposalId ? { proposalId } : {}) });
		void idempotencyKey;
		return { status: "DENIED", code, detail, decisionId, trace: caller.trace };
	}
}

export { TERMINAL as TERMINAL_PROPOSAL_STATES };
