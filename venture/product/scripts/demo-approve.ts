// The founder, as the made-up demo shop's owner, approves the demo close (step 19's workflow.png).
// It reads the demo shop's signed approval links from the outbox on the Neon dev branch and posts
// "approve" for each to the deployed /approvals route, the same route the owner's link opens. Run
// by the founder, never by the AI: an approval is a person's decision. Only for company-demo-shop.
// Run: node --env-file=.dev.vars --import tsx scripts/demo-approve.ts <worker-url> <yyyy-mm>
// Prints statuses only, never a link or a connection string.
import { neon } from "@neondatabase/serverless";

const SHOP = "company-demo-shop";
const [base, month] = process.argv.slice(2);
if (!base?.startsWith("https://") || !/^\d{4}-\d{2}$/.test(month ?? "")) throw new Error("usage: demo-approve.ts <https://worker-url> <yyyy-mm>");
const matter = `company:${SHOP}:close:${month}`;
// One HTTP query per round: no connection is held through the waits.
const sql = neon(process.env.DATABASE_URL ?? "");
const done = new Set<string>();

{
	for (let round = 0; round < 20; round++) {
		const rows = await sql.query(
			"select event_id, payload from outbox where company_id = $1 and (type = 'approval_link' or (type = 'month_closed' and payload->>'matterId' = $2)) order by created_at",
			[SHOP, matter],
		);
		if ((rows as Record<string, unknown>[]).some((r) => String(r.event_id).startsWith("month-closed:"))) {
			console.log(`closed: ${month} is closed`);
			break;
		}
		for (const r of rows as Record<string, unknown>[]) {
			const payload = r.payload as { proposalId: string; link: string };
			if (!payload.link || done.has(payload.proposalId) || !payload.link.includes(`close-${month}`)) continue;
			const res = await fetch(`${base}/approvals`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ link: payload.link, decision: "approve" }) });
			console.log(`approve ${payload.proposalId.slice(0, 8)}…: ${res.status}`);
			if (res.ok || res.status === 409) done.add(payload.proposalId);
		}
		await new Promise((r) => setTimeout(r, 15_000));
	}
}
