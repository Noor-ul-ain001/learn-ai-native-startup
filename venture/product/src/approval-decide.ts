// A person's decision on a proposal, and carrying it out (step 22). One path for the review screen,
// the approval page and a link that belongs to no parked conversation. The door checks the signed
// pass, records the decision, and only then executes the stored payload; this never supplies one.
import type { Door, DoorResult } from "./dsor/door.ts";
import { asAgent, type TenantContext } from "./tenant.ts";

export interface Decided {
	readonly ok: boolean;
	readonly code?: string;
	readonly state: "in_the_books" | "approved" | "rejected" | "not_decided" | "outcome_unknown";
}

/** Tells a waiting month-end close; true when the close itself carries the decision out. */
export type NotifyClose = (input: { companyId: string; operation: string; payload: unknown; proposalId: string; decision: "approve" | "reject"; decisionId: string }) => Promise<boolean>;

/**
 * The same answer again on a used link, while the books hold that answer and nobody has carried it out: the
 * server stopped between saving it and telling the close. Pressing again picks it up. Safe to repeat, since the
 * close reads the decision from the books and the door carries out each proposal once.
 */
export function savedButNotCarriedOut(decided: DoorResult, status: string, decision: "approve" | "reject"): boolean {
	return decided.status === "DENIED" && decided.code === "LINK_USED" && status === (decision === "approve" ? "approved" : "rejected");
}

export async function decideAndCarryOut(door: Door, pass: string, input: { decision: "approve" | "reject"; reason?: string }, options: { session?: TenantContext; notifyClose?: NotifyClose } = {}): Promise<Decided> {
	const view = await door.viewByLink(pass);
	const decided: DoorResult = await door.decideByLink(pass, input, options.session);
	if (decided.status !== "COMMITTED" && !(view.ok && savedButNotCarriedOut(decided, view.status, input.decision))) return { ok: false, code: decided.code ?? decided.status, state: "not_decided" };
	if (!view.ok) return { ok: false, code: view.code, state: "not_decided" };
	const { companyId, requestedBy, proposalId, operation, payload } = view;
	if (await options.notifyClose?.({ companyId, operation, payload, proposalId, decision: input.decision, decisionId: decided.decisionId })) {
		return { ok: true, state: input.decision === "approve" ? "approved" : "rejected" };
	}
	// Carried out as the worker acting for the person who asked, as a woken tool does; the door re-checks their role.
	const agent = asAgent({ companyId, userId: requestedBy, sessionId: `decision:${proposalId}`, principal: "human" });
	if (input.decision === "reject") {
		// A rejection pressed again with no close waiting: it was dealt with already, so no second hold.
		if (decided.status !== "COMMITTED") return { ok: false, code: "LINK_USED", state: "not_decided" };
		if (operation === "approve_statement") {
			const p = payload as { statementId: string; version: number };
			await door.run(agent, "record_hold", { kind: "statement_rejected", subject: `${p.statementId}@${p.version}`, reason: input.reason ?? "rejected by the owner", detail: null }, { idempotencyKey: `hold:${decided.decisionId}` });
		}
		return { ok: true, state: "rejected" };
	}
	const done = await door.execute(agent, proposalId);
	if (done.status === "COMMITTED") return { ok: true, state: "in_the_books" };
	if (done.status === "OUTCOME_UNKNOWN") return { ok: false, code: "OUTCOME_UNKNOWN", state: "outcome_unknown" };
	return { ok: false, code: done.code ?? done.status, state: "approved" };
}
