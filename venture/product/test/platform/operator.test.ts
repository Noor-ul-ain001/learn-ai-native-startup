// Step 35: the founder's stop switch for every close.
import { beforeEach, expect, it } from "vitest";
import { operatorCloses, signOperator, type SwitchAction } from "../../src/operator.ts";
import { CoordinatorCore } from "../../src/process/coordinator.ts";

const SECRET = crypto.randomUUID() + crypto.randomUUID();
const NOW = Date.parse("2027-01-01T02:00:00Z");
let core: CoordinatorCore;
beforeEach(() => void (core = new CoordinatorCore({ dailyBudget: 100 })));
const closes = { press: async (to: "stop" | "start", at: number) => core.press(to, "founder", at), state: async () => ({ stopped: core.state.stopped, since: core.state.switchedAt ?? null }) };
const send = async (action: string, signed: string | null, secret = SECRET, method = "POST") =>
	operatorCloses(new Request(`https://ledger.test/operator/closes/${action}`, { method, ...(signed ? { headers: { "x-ledger-operator": signed } } : {}) }), secret, closes, NOW);
const press = async (action: SwitchAction, at = NOW) => send(action, await signOperator(SECRET, action, at));

it("stops every close's next step, and starts them again", async () => {
	expect(await (await press("stop")).json()).toEqual({ stopped: true, since: NOW });
	expect(core.charge({ units: 1, now: NOW })).toMatchObject({ ok: false, reason: "stopped" });
	expect(core.acquire({ companyId: "a", period: "2026-12", holder: "company:a:close:2026-12", now: NOW })).toMatchObject({ reason: "stopped" });
	expect((await press("start", NOW + 1)).status).toBe(200);
	expect(core.charge({ units: 1, now: NOW })).toEqual({ ok: true });
});
it("refuses a missing, forged, old or borrowed signature, and changes nothing", async () => {
	const other = await signOperator(crypto.randomUUID() + crypto.randomUUID(), "stop", NOW);
	for (const signed of [null, "", "t=1", `t=${NOW},v1=${"0".repeat(64)}`, other, await signOperator(SECRET, "status", NOW), await signOperator(SECRET, "stop", NOW - 6 * 60_000)]) expect((await send("stop", signed)).status, String(signed)).toBe(401);
	expect(core.state.stopped).toBe(false);
});
it("an old start sent again can't undo a newer stop", async () => {
	const start = await signOperator(SECRET, "start", NOW - 1000);
	expect((await send("start", start)).status).toBe(200);
	await press("stop");
	expect((await send("start", start)).status).toBe(409);
	expect(core.state.stopped).toBe(true);
});
it("doesn't exist without the secret, for another method or for another action", async () => {
	const signed = await signOperator(SECRET, "stop", NOW);
	expect((await send("stop", signed, "")).status).toBe(404);
	expect((await send("stop", signed, SECRET, "GET")).status).toBe(404);
	expect((await send("delete", signed)).status).toBe(404);
});
