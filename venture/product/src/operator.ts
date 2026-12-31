// The founder's switch for every month-end close at once (step 35's runbook). It is reached with a signed
// request, never with a shop's sign-in or a tool, so no owner and no model can press it. Without
// OPERATOR_SECRET on the Worker the address doesn't exist.
import { hmacHex, sameText } from "./crypto.ts";

const MAX_AGE_MS = 5 * 60_000;
export const SWITCH_ACTIONS = ["stop", "start", "status"] as const;
export type SwitchAction = (typeof SWITCH_ACTIONS)[number];
export interface SwitchState { readonly stopped: boolean; readonly since: number | null }
export interface ClosesSwitch {
	/** False when a newer press has already been taken: a replayed request changes nothing. */
	press(to: "stop" | "start", at: number): Promise<boolean>;
	state(): Promise<SwitchState>;
}

export const signOperator = async (secret: string, action: SwitchAction, at: number) => `t=${at},v1=${await hmacHex(secret, `operator:closes:${action}:${at}`)}`;

export async function operatorCloses(request: Request, secret: string, closes: ClosesSwitch, now: number): Promise<Response> {
	if (!secret) return new Response("Not found", { status: 404 });
	if (secret.length < 32) throw new Error("OPERATOR_SECRET must be at least 32 characters");
	const action = new URL(request.url).pathname.split("/").at(-1) as SwitchAction;
	if (request.method !== "POST" || !SWITCH_ACTIONS.includes(action)) return new Response("Not found", { status: 404 });
	const sent = request.headers.get("x-ledger-operator") ?? "";
	const at = Number(/^t=(\d{1,16}),/.exec(sent)?.[1]);
	if (!Number.isSafeInteger(at) || !sameText(sent, await signOperator(secret, action, at)) || Math.abs(now - at) > MAX_AGE_MS) return Response.json({ error: "not allowed" }, { status: 401 });
	if (action !== "status") {
		if (!(await closes.press(action, at))) return Response.json({ error: "a newer press was already taken", ...(await closes.state()) }, { status: 409 });
		console.log(JSON.stringify({ event: "closes_switch", action }));
	}
	return Response.json(await closes.state());
}
