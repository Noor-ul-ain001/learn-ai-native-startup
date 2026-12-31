// The founder's stop switch for every month-end close, on one deployed copy. The secret is typed, never shown.
//   node --import tsx scripts/closes-switch.ts <https://worker address> <stop|start|status>
// First time: make a random value of 32 or more characters, keep it in your password manager, and set it with
//   npx cf workers secrets update OPERATOR_SECRET --worker <name>
// STOP PAUSES every close at its next step. After START each one goes on by itself, within 4 hours. A close
// paused for 7 days ends, and the owner finishes that month in the chat (docs/runbook.md).
import { signOperator, SWITCH_ACTIONS, type SwitchAction } from "../src/operator.ts";

const [base = "", action = ""] = process.argv.slice(2);
if (!/^https:\/\/[a-z0-9.-]+$/i.test(base) || !SWITCH_ACTIONS.includes(action as SwitchAction)) throw new Error("usage: closes-switch.ts <https://worker address> <stop|start|status>");

process.stdout.write("OPERATOR_SECRET: ");
process.stdin.setRawMode?.(true);
process.stdin.setEncoding("utf8");
let secret = "";
for await (const chunk of process.stdin) {
	const text = String(chunk);
	if (text.includes("\u0003")) process.exit(1);
	secret += text;
	if (/[\r\n]/.test(text)) break;
}
process.stdin.setRawMode?.(false);
process.stdout.write("\n");

const res = await fetch(`${base}/operator/closes/${action}`, { method: "POST", headers: { "x-ledger-operator": await signOperator(secret.trim(), action as SwitchAction, Date.now()) } });
console.log(res.status === 404 ? "404: OPERATOR_SECRET isn't set on this Worker, or this version is older than the switch." : `${res.status} ${await res.text()}`);
if (!res.ok) process.exitCode = 1;
