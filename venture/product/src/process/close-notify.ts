// Tells a waiting MonthlyClose Workflow that a person decided (steps 22 and 23). The event only wakes
// it: the Workflow reads the decision from the books before acting. False when no close is waiting,
// so the caller carries the decision out itself.
import type { NotifyClose } from "../approval-decide.ts";
import { workflowInstanceId } from "./close-process.ts";

interface CloseInstance {
	status(): Promise<{ status: string }>;
	sendEvent(event: { type: string; payload: unknown }): Promise<unknown>;
}

const ALIVE = new Set(["queued", "running", "waiting", "paused"]);

function monthOf(operation: string, payload: unknown): string | null {
	if (operation === "approve_close") return (payload as { month: string }).month;
	if (operation === "approve_statement") return (payload as { statementId: string }).statementId.split("-").slice(1, 3).join("-");
	return null;
}

export function notifyCloseVia(workflow: { get(id: string): Promise<unknown> }): NotifyClose {
	return async ({ companyId, operation, payload, proposalId, decision, decisionId }) => {
		const month = monthOf(operation, payload);
		if (!month) return false;
		try {
			const instance = (await workflow.get(workflowInstanceId(companyId, month))) as CloseInstance;
			if (!ALIVE.has((await instance.status()).status)) return false;
			await instance.sendEvent({ type: `decision-${proposalId}`, payload: { decision, decisionId } });
			return true;
		} catch {
			return false; // no such instance, or it ended in between
		}
	};
}
