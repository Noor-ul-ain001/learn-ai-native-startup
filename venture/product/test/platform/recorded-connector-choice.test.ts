// Step 34: the connector and screen choices from their recorded answers, with no key. It can't say how a
// model would answer today. It fails when a question or tool changes without a new recording, or when a new
// recording is worse than the last accepted score.
import { describe, expect, it } from "vitest";
import connector from "../../evals/connector.jsonl?raw";
import { scoreCase, type Case, type Choice } from "../../evals/connector-score.ts";
import intents from "../../evals/intents.jsonl?raw";
import connectorAnswers from "../../evals/results/connector-free.json";
import intentAnswers from "../../evals/results/intents-free.json";
import { openFullClient } from "../screens/support.ts";
import { twoCompanies } from "../tenant/support.ts";

const read = (raw: string) => raw.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as Case);
/** The accepted scores (connector 2027-01-01, intents 2027-01-02, free model). My targets are higher: raise these when a recording reaches them. */
describe.each([
	["connector", read(connector), connectorAnswers.answers as Choice[], 42, []],
	["intents", read(intents), intentAnswers.answers as Choice[], 19, []],
] as const)("%s, from recorded answers", (set, cases, answers, accepted, unanswered) => {
	const answerTo = (c: Case) => answers.find((a) => a.id === c.id && a.request === c.request);
	it("has an answer for every question as it is worded now, but for those listed", () => {
		expect(cases.filter((c) => !answerTo(c)).map((c) => c.id)).toEqual(unanswered);
	});
	it("scores at least the accepted score", () => {
		const right = cases.filter((c) => { const a = answerTo(c); return a && scoreCase(set, c, a).pass; }).length;
		expect(right).toBeGreaterThanOrEqual(accepted);
	});
	it("records only tools the connector still has", async () => {
		const t = await twoCompanies();
		const client = await openFullClient(t, t.ownerA);
		const real = new Set(["none", ...(await client.listTools()).tools.map((x) => x.name)]);
		await client.close();
		expect(answers.filter((a) => !real.has(a.tool)).map((a) => a.tool)).toEqual([]);
	});
});

// Until 2027-01-02 the recordings were made without the long-work tools, so start_close could never be chosen.
it("measures with the tools the deployed connector offers, long work included", async () => {
	const t = await twoCompanies();
	const client = await openFullClient(t, t.ownerA);
	const names = (await client.listTools()).tools.map((x) => x.name);
	await client.close();
	expect(names).toEqual(expect.arrayContaining(["start_close", "get_job_status", "close_month"]));
});
