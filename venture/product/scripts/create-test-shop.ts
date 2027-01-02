// Creates one made-up test shop on the deployed Worker (step 21): an owner account and its company,
// so the founder can connect Claude or ChatGPT. The founder runs it in their own terminal and types
// the password there; it is never stored, printed or sent anywhere but the Worker's sign-up.
//   node --import tsx scripts/create-test-shop.ts https://<worker>.workers.dev
// Add --demo for the shop that empties itself every night (scripts/reset-demo-shop.ts); it prints the shop's ID.
// Use a made-up example.com address and a made-up shop name: never a real person's or shop's.
import { createInterface } from "node:readline";

const demo = process.argv.includes("--demo");
const base = (process.argv[2] ?? "").replace(/\/$/, "");
if (!/^https:\/\/[a-z0-9.-]+$/i.test(base)) throw new Error("Give the Worker's https address, e.g. https://ledger-desk-dev.<you>.workers.dev");

function ask(question: string): Promise<string> {
	return new Promise((resolve) => {
		const rl = createInterface({ input: process.stdin, output: process.stdout });
		rl.question(question, (answer) => {
			rl.close();
			resolve(answer.trim());
		});
	});
}

/** Reads a password key by key, showing one * per character; Backspace deletes, Ctrl+C stops. */
function askHidden(question: string): Promise<string> {
	return new Promise((resolve) => {
		process.stdout.write(question);
		const stdin = process.stdin;
		stdin.setRawMode?.(true);
		stdin.resume();
		stdin.setEncoding("utf8");
		let value = "";
		const onData = (chunk: string) => {
			for (const ch of chunk) {
				if (ch === "\r" || ch === "\n") {
					stdin.setRawMode?.(false);
					stdin.pause();
					stdin.off("data", onData);
					process.stdout.write("\n");
					resolve(value);
					return;
				}
				if (ch === "\u0003") process.exit(1);
				if (ch === "\u0008" || ch === "\u007f") {
					if (value.length) {
						value = value.slice(0, -1);
						process.stdout.write("\b \b");
					}
					continue;
				}
				value += ch;
				process.stdout.write("*");
			}
		};
		stdin.on("data", onData);
	});
}

const suggested = `test-owner-${crypto.randomUUID().slice(0, 6)}@example.com`;
const email = ((await ask(`Made-up email [${suggested}] (just press Enter): `)) || suggested).toLowerCase();
if (!/^[a-z0-9._+-]+@example\.com$/.test(email)) throw new Error("Use a made-up address ending in @example.com (just press Enter for the suggested one), never a real one.");
let password = "";
for (let tries = 0; ; tries++) {
	if (tries === 3) throw new Error("Three tries used. Run the script again.");
	const first = await askHidden("Password (12 or more characters, not one you use anywhere else): ");
	if (first.length < 12) {
		console.log(`That was ${first.length} characters; 12 or more are needed. Try again.`);
		continue;
	}
	if ((await askHidden("Type it again: ")) !== first) {
		console.log("The two passwords differ. Try again.");
		continue;
	}
	password = first;
	break;
}
const shop = (await ask(`Made-up shop name [${demo ? "Demo Shop" : "Test Shop A"}]: `)) || (demo ? "Demo Shop" : "Test Shop A");

const headers = { "content-type": "application/json", origin: base };
const signUp = await fetch(`${base}/api/auth/sign-up/email`, { method: "POST", headers, body: JSON.stringify({ email, password, name: "Test Owner" }) });
if (!signUp.ok) throw new Error(`Sign-up refused (${signUp.status}): ${(await signUp.text()).slice(0, 200)}`);
const cookie = (signUp.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");

const org = await fetch(`${base}/api/auth/organization/create`, {
	method: "POST",
	headers: { ...headers, cookie },
	body: JSON.stringify({ name: shop, slug: `${demo ? "demo-shop-" : "test-shop-"}${crypto.randomUUID().slice(0, 8)}` }),
});
if (!org.ok) throw new Error(`Creating the shop was refused (${org.status}): ${(await org.text()).slice(0, 200)}`);

console.log(`\nDone. Owner ${email} and the shop "${shop}" exist on ${base}.`);
console.log(`In Claude or ChatGPT, add the connector ${base}/mcp and sign in with this email and your password.`);
if (demo) console.log(`The demo shop's ID, for DEMO_COMPANY_ID: ${((await org.json()) as { id: string }).id}`);
