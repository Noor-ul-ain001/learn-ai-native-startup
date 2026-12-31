// Steps 37 and 40: an unpaid shop, asked through the connector (and so through the plugin). New work waits
// with one clear reason; everything already in the books can still be read.
import { expect, it } from "vitest";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { resolveMcpTenant } from "../../src/mcp/caller.ts";
import { buildMcpServer } from "../../src/mcp/server.ts";
import { PAYMENT_NEEDED } from "../../src/platform/workers.ts";
import { startClose } from "../../src/process/close-process.ts";
import { CaseFile, memoryCaseStore } from "../../src/ssor/case-file.ts";
import { FakeWorkflowBinding } from "../support/fake-workflow.ts";
import { BASE, MONTH, type Person } from "../tenant/support.ts";
import { controlPlane } from "./support.ts";

const DAY = 86_400_000;

it("new work waits for the payment, reading goes on, and another shop is untouched", async () => {
	const c = await controlPlane(undefined, { paidCheck: () => 100 * DAY });
	await c.platform.billing.setPlan(c.t.companyB, "active", 200 * DAY, 1);
	const workflow = new FakeWorkflowBinding();
	const caseFile = new CaseFile(memoryCaseStore(), () => c.t.clock.now);
	const open = async (who: Person) => {
		const tenant = await resolveMcpTenant(c.t.auth, { sub: who.userId });
		const server = buildMcpServer(tenant, {
			door: c.t.door, now: () => c.t.clock.now, log: () => undefined, baseUrl: BASE, platform: c.platform, stateSecret: crypto.randomUUID() + crypto.randomUUID(),
			work: {
				start: (month) => startClose({ workflow, caseFile, now: () => c.t.clock.now, crew: c.platform.crew }, { companyId: tenant.companyId, month, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: "shop_owner" } }),
				records: async () => [],
				feed: { list: async () => [] } as never,
			},
		});
		const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
		await server.connect(serverSide);
		const client = new Client({ name: "test-client", version: "1.0.0" });
		await client.connect(clientSide);
		return async (name: string, args: Record<string, unknown>) => {
			const r = await client.callTool({ name, arguments: args });
			return { code: (r.structuredContent as { code?: string } | undefined)?.code, text: JSON.stringify(r.content), isError: !!r.isError };
		};
	};
	const unpaid = await open(c.t.ownerA);
	for (const [tool, input] of [["mark_no_udhaar", { day: "2026-12-05" }], ["draft_statements", { month: MONTH }], ["start_close", { month: MONTH }]] as const) {
		const refused = await unpaid(tool, input);
		expect(refused.code, tool).toBe("PAYMENT_NEEDED");
		expect(refused.text, tool).toContain(PAYMENT_NEEDED);
	}
	expect(workflow.instances.size).toBe(0);
	const read = await unpaid("get_month_summary", { month: MONTH });
	expect(read.isError).toBe(false);
	expect(read.text).toContain("2026-12-01");
	const paid = await open(c.t.ownerB);
	expect((await paid("mark_no_udhaar", { day: "2026-12-05" })).code).not.toBe("PAYMENT_NEEDED");
	await paid("start_close", { month: MONTH });
	expect([...workflow.instances.values()]).toMatchObject([{ companyId: c.t.companyB }]);
});
