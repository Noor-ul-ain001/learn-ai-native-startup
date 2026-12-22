// Asking a person and waiting (book lesson 33.5). The tool proposes the change through the door,
// sends the owner a signed link, and parks: no code runs while it waits. The owner's decision
// (or the deadline) wakes it. Approved: the door executes the stored proposal, with the proposal id
// as its idempotency key, so a rerun after a crash never posts twice. Every key is memoized first.
import type { OperationInput, OperationName } from "../dsor/operations.ts";
import type { ApprovalSignalValue } from "../approvals.ts";
import { refusal, type ToolCallContext, type ToolStep } from "./runner.ts";

export interface WaitHandlers {
	approved(result: unknown, proposalId: string): Promise<ToolStep>;
	rejected(signal: ApprovalSignalValue): Promise<ToolStep>;
	expired(proposalId: string): Promise<ToolStep>;
}

export async function proposeAndWait<N extends OperationName>(ctx: ToolCallContext, operation: N, input: OperationInput<N>, handlers: WaitHandlers): Promise<ToolStep> {
	if (ctx.wake && ctx.checkpoint) {
		const { proposalId } = ctx.checkpoint;
		if (ctx.wake.kind === "expired") {
			await ctx.door.expire(ctx.tenant, proposalId);
			return handlers.expired(proposalId);
		}
		if (ctx.wake.value.decision === "rejected") return handlers.rejected(ctx.wake.value);
		const executed = await ctx.door.execute(ctx.tenant, proposalId);
		if (executed.status === "COMMITTED") return handlers.approved(executed.result, proposalId);
		if (executed.status === "OUTCOME_UNKNOWN") {
			return refusal("OUTCOME_UNKNOWN", { proposalId, detail: "The change may or may not have been made. It is not retried; the owner checks the books by this key." });
		}
		return refusal(executed.code ?? executed.status, { proposalId, detail: executed.detail });
	}

	// A fresh call. The key is memoized before the outside call, so a rerun finds the same proposal.
	const key = await ctx.memo.set(`${operation}.proposal-key`, crypto.randomUUID());
	const proposed = await ctx.door.run(ctx.tenant, operation, input, { idempotencyKey: key });
	if (proposed.status !== "REQUIRE_APPROVAL") return refusal(proposed.code ?? proposed.status, { detail: proposed.detail });
	if (!(await ctx.memo.get<boolean>(`${operation}.link-sent`))) {
		const link = await ctx.door.issueLink(ctx.tenant, proposed.proposalId, ctx.conversation);
		if (!link) return refusal("APPROVAL_NOT_PENDING", { proposalId: proposed.proposalId });
		// Sent to the owner only (rule 6). Memoized after sending: a crash in between may send it twice, which is harmless.
		await ctx.approvals.send(ctx.tenant.userId, ctx.tenant.companyId, link);
		await ctx.memo.set(`${operation}.link-sent`, true);
	}
	return { kind: "park", signalKey: `approval-${proposed.proposalId}`, until: proposed.expiresAt, checkpoint: { proposalId: proposed.proposalId } };
}
