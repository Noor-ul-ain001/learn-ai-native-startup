// The hard tests (book lesson 33.6) on the real Pi Durable worker in a Durable Object, in the
// Workers runtime, from recorded model answers: no key, no network, a fixed test company (until step 20).
import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

const DAY = "2026-12-01";

interface WorkerState {
	name: string;
	phase: "idle" | "running" | "waiting_for_person" | "done" | "lost";
	answers: string[];
	toolLog: { tool: string; messageId: string; event: "start" | "end" }[];
	postings: number;
	approvals: { proposalId: string; status: string }[];
	parkedTools: number;
	resumed: boolean;
}

function conversation(id: string) {
	const base = `https://worker.test/conversations/${id}`;
	const json = { "content-type": "application/json" };
	let session = "";
	return {
		async start(scenario: string): Promise<void> {
			const res = await SELF.fetch(`${base}/test/start`, { method: "POST", headers: json, body: JSON.stringify({ scenario, day: DAY }) });
			expect(res.status, await res.clone().text()).toBe(200);
			session = ((await res.json()) as { session: string }).session;
		},
		async say(messageId: string, text: string): Promise<Response> {
			return SELF.fetch(`${base}/messages`, {
				method: "POST",
				headers: { ...json, authorization: `Bearer ${session}` },
				body: JSON.stringify({ messageId, text }),
			});
		},
		async state(): Promise<WorkerState> {
			const res = await SELF.fetch(`${base}/state`, { headers: { authorization: `Bearer ${session}` } });
			expect(res.status).toBe(200);
			return (await res.json()) as WorkerState;
		},
		async latestLink(): Promise<string> {
			const res = await SELF.fetch(`${base}/test/outbox`, { headers: { authorization: `Bearer ${session}` } });
			const links = ((await res.json()) as { links: string[] }).links;
			return links.at(-1) ?? "";
		},
		async hook(name: "kill" | "crash-after-post" | "advance-clock" | "tick", body: unknown = {}): Promise<void> {
			await SELF.fetch(`${base}/test/${name}`, { method: "POST", headers: { ...json, authorization: `Bearer ${session}` }, body: JSON.stringify(body) }).catch(() => undefined);
		},
	};
}

/** The owner opens the signed link in a browser: no session, the link alone is the proof. */
async function openLink(link: string, decision: "approve" | "reject", reason?: string): Promise<Response> {
	return SELF.fetch(`https://worker.test/approvals`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ link, decision, reason }),
	});
}

async function until<T>(what: string, read: () => Promise<T | undefined>, timeoutMs = 20_000): Promise<T> {
	const started = Date.now();
	let seen: unknown;
	for (;;) {
		try {
			const value = await read();
			if (value !== undefined) return value;
		} catch (error) {
			seen = error instanceof Error ? error.message : String(error);
		}
		if (Date.now() - started > timeoutMs) throw new Error(`timed out waiting for ${what}; last error: ${String(seen)}`);
		await new Promise((resolve) => setTimeout(resolve, 50));
	}
}

const waiting = (s: WorkerState) => (s.phase === "waiting_for_person" ? s : undefined);
const done = (s: WorkerState) => (s.phase === "done" ? s : undefined);

describe("one Durable Object per conversation", () => {
	it("is named company:<companyId>:conversation:<conversationId> from the verified session", async () => {
		const c = conversation("naming");
		await c.start("ask-balance");
		expect((await c.state()).name).toBe("company:company-test-shop:conversation:naming");
	});

	it("refuses a request without a verified session", async () => {
		const res = await SELF.fetch("https://worker.test/conversations/naming/state");
		expect(res.status).toBe(401);
	});

	it("binds the Durable Object namespace", () => {
		expect(env.LedgerWorker).toBeDefined();
	});
});

describe("waiting for a person", () => {
	it("parks with no code running, then continues on approve", async () => {
		const c = conversation("approve");
		await c.start("confirm-day");
		await c.say("m1", "Confirm today's page");
		const parked = await until("the worker to wait for the owner", async () => waiting(await c.state()));
		expect(parked.parkedTools).toBe(1);
		expect(parked.postings).toBe(0);
		expect((await openLink(await c.latestLink(), "approve")).status).toBe(200);
		const finished = await until("the worker to finish", async () => done(await c.state()));
		expect(finished.postings).toBe(1);
		expect(finished.answers.at(-1)).toMatch(/confirmed/i);
	}, 60_000);

	it("a rejection changes nothing and the worker says so", async () => {
		const c = conversation("reject");
		await c.start("confirm-day-rejected");
		await c.say("m1", "Confirm today's page");
		await until("the worker to wait", async () => waiting(await c.state()));
		expect((await openLink(await c.latestLink(), "reject", "line 2 is wrong")).status).toBe(200);
		const finished = await until("the worker to finish", async () => done(await c.state()));
		expect(finished.postings).toBe(0);
		expect(finished.approvals.at(-1)?.status).toBe("rejected");
		expect(finished.answers.at(-1)).toMatch(/not confirmed|rejected/i);
	}, 60_000);

	it("an expired link is refused and the expiry is recorded", async () => {
		const c = conversation("expired");
		await c.start("confirm-day-expired");
		await c.say("m1", "Confirm today's page");
		await until("the worker to wait", async () => waiting(await c.state()));
		const link = await c.latestLink();
		await c.hook("advance-clock", { ms: 49 * 60 * 60 * 1000 });
		await c.hook("tick");
		const res = await openLink(link, "approve");
		expect(res.status).toBe(410);
		const finished = await until("the worker to record the expiry", async () => done(await c.state()));
		expect(finished.postings).toBe(0);
		expect(finished.approvals.at(-1)?.status).toBe("expired");
	}, 60_000);
});

describe("test it the hard way", () => {
	it("a crash right after posting the day never posts twice", async () => {
		const c = conversation("crash");
		await c.start("confirm-day");
		await c.say("m1", "Confirm today's page");
		await until("the worker to wait", async () => waiting(await c.state()));
		await c.hook("crash-after-post");
		await openLink(await c.latestLink(), "approve");
		// The posting reached the books, then the process died before the tool's result was saved.
		await until("the posting to land", async () => ((await c.state()).postings === 1 ? true : undefined));
		await c.hook("kill");
		const finished = await until("the run to resume and finish", async () => done(await c.state()), 40_000);
		expect(finished.resumed).toBe(true);
		expect(finished.postings).toBe(1);
		expect(finished.answers.at(-1)).toMatch(/confirmed/i);
	}, 90_000);

	it("two messages at once in one conversation are handled one after the other", async () => {
		const c = conversation("two-at-once");
		await c.start("ask-balance-twice");
		const [a, b] = await Promise.all([c.say("m1", "What does C01 owe?"), c.say("m2", "And what does C02 owe?")]);
		expect([a.status, b.status]).toEqual([202, 202]);
		const finished = await until("both answers", async () => {
			const s = await c.state();
			return s.answers.length === 2 && s.phase === "done" ? s : undefined;
		});
		// Never interleaved: every tool call of one message starts and ends before the next message's.
		const order = finished.toolLog.map((e) => e.messageId);
		const firstOfSecond = order.indexOf(order.at(-1)!);
		expect(order.slice(firstOfSecond).every((id) => id === order.at(-1))).toBe(true);
		expect(order.slice(0, firstOfSecond).every((id) => id === order[0])).toBe(true);
		expect(finished.answers).toEqual([expect.stringContaining("300"), expect.stringContaining("1,250")]);
	}, 60_000);

	it("the same message delivered twice is answered once", async () => {
		const c = conversation("redelivered");
		await c.start("ask-balance");
		await c.say("m1", "What does C01 owe?");
		await c.say("m1", "What does C01 owe?");
		const finished = await until("the answer", async () => done(await c.state()));
		expect(finished.answers).toHaveLength(1);
	}, 60_000);
});
