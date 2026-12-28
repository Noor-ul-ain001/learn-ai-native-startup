// The approval page's two reads and its decision (step 22). A signed link alone proves who may decide
// (step 20); an address without one (`/approve?p=…`) needs the person's sign-in, which then gets a
// 30-minute pass of their own. Neither answer ever holds more than the one proposal.
import { decideAndCarryOut, type NotifyClose } from "./approval-decide.ts";
import type { Door, ProposalView } from "./dsor/door.ts";
import type { ConfirmedEntryInput, Statement } from "./dsor/port.ts";
import { can } from "./roles.ts";
import { fitToBudget, linesOfEntries, type ApprovalPayload, type ReviewPayload } from "./screens/review.ts";
import { asAgent, type TenantContext } from "./tenant.ts";
import type { ResolvedTenant } from "./tenant-module.ts";

export interface OpenedApproval {
	readonly pass: string | null;
	readonly review?: ReviewPayload;
	readonly approval?: ApprovalPayload;
}

const no = (error: string, status: number) => Response.json({ error }, { status, headers: { "cache-control": "no-store" } });
const yes = (body: OpenedApproval) => Response.json(body, { headers: { "cache-control": "no-store" } });

const DECIDED: Record<string, string> = { pending: "pending", approved: "approved", executing: "approved", executed: "approved", rejected: "rejected", expired: "expired", failed: "refused", outcome_unknown: "being checked" };

async function describe(door: Door, view: ProposalView, reader: TenantContext, pass: string | null): Promise<OpenedApproval> {
	const status = DECIDED[view.status] ?? view.status;
	const money = (amount: string) => `Rs ${Number(amount).toLocaleString("en-US")}`;
	if (view.operation === "post_confirmed_day") {
		const { day, entries } = view.payload as { day: string; entries: ConfirmedEntryInput[] };
		const lines = linesOfEntries(entries);
		if (view.status === "pending") return { pass, review: fitToBudget({ day, state: "waiting_for_approval", lines, repeats: [], draft: null, can: { correct: false, approve: pass !== null }, proposalId: view.proposalId }) };
		return { pass, approval: { title: `Page of ${day}`, facts: [], lines, status } };
	}
	if (view.operation === "mark_no_udhaar") return { pass, approval: { title: `No udhaar on ${(view.payload as { day: string }).day}?`, facts: [], lines: [], status } };
	if (view.operation === "approve_statement") {
		const { statementId, version } = view.payload as { statementId: string; version: number };
		const month = statementId.split("-").slice(1, 3).join("-");
		const listed = await door.run(asAgent(reader), "list_statements", { month });
		const s = listed.status === "COMMITTED" ? (listed.result.statements as Statement[]).find((x) => x.statementId === statementId && x.version === version) : undefined;
		const facts = s
			? [
					{ name: "Customer", value: s.label },
					{ name: "Opening", value: money(s.opening) },
					{ name: "Udhaar this month", value: money(s.credits) },
					{ name: "Payments this month", value: money(s.payments) },
					{ name: "Closing", value: money(s.closing) },
				]
			: [];
		return { pass, approval: { title: `Statement for ${month}`, facts, lines: [], status } };
	}
	if (view.operation === "import_opening_balances") {
		const { month, balances } = view.payload as { month: string; balances: { label: string; amount: string }[] };
		return { pass, approval: { title: `What customers owed at the start of ${month}`, facts: balances.map((b) => ({ name: b.label, value: money(b.amount) })), lines: [], status } };
	}
	const { month, totals } = view.payload as { month: string; totals: Record<string, string> };
	return { pass, approval: { title: `Close ${month}?`, facts: Object.entries(totals ?? {}).map(([name, value]) => ({ name, value: money(value) })), lines: [], status } };
}

/** `POST /approvals/view` { link } */
export async function viewSignedLink(door: Door, link: unknown): Promise<Response> {
	if (typeof link !== "string" || link.length > 1024) return no("invalid link", 403);
	const view = await door.viewByLink(link);
	if (!view.ok) return no(view.code === "LINK_EXPIRED" ? "expired link" : "invalid link", view.code === "LINK_EXPIRED" ? 410 : 403);
	const reader: TenantContext = { companyId: view.companyId, userId: view.reviewer, sessionId: `link:${view.proposalId}`, principal: "human" };
	return yes(await describe(door, view, reader, link));
}

/** `POST /api/v1/approvals/open` { proposalId }, for the signed-in member (the tenant module resolved them). */
export async function openProposal(door: Door, tenant: ResolvedTenant, proposalId: unknown): Promise<Response> {
	if (typeof proposalId !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(proposalId)) return no("not found", 404);
	const view = can(tenant.role, "read") ? await door.viewProposal(tenant, proposalId) : null;
	if (!view) return no("not found", 404);
	return yes(await describe(door, view, tenant, await door.issuePass(tenant, proposalId)));
}

/** `POST /approvals` for a link that belongs to no waiting conversation. */
export async function decideBySignedLink(door: Door, link: string, body: { decision?: unknown; reason?: unknown }, notifyClose?: NotifyClose): Promise<Response> {
	if (body.decision !== "approve" && body.decision !== "reject") return no("decision must be approve or reject", 400);
	const decided = await decideAndCarryOut(door, link, { decision: body.decision, ...(typeof body.reason === "string" ? { reason: body.reason.slice(0, 500) } : {}) }, notifyClose ? { notifyClose } : {});
	if (decided.ok) return Response.json({ status: "COMMITTED", state: decided.state });
	return Response.json({ status: "DENIED", code: decided.code, state: decided.state }, { status: decided.code === "LINK_EXPIRED" ? 410 : decided.code === "INVALID_LINK" ? 403 : 409 });
}
