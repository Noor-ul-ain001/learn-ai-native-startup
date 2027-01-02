// The worker entrypoint. Step 16's two learning workers stay exported (their failure tests still
// run); step 18's durable udhaar worker is LedgerWorker, one Durable Object per conversation.
// Learning code only: local, made-up data, never deployed for customers (decision log).
import type { QueuedPhoto } from "./customer-door.ts";
import { linkConversation } from "./approvals.ts";
import { savedButNotCarriedOut } from "./approval-decide.ts";
import { decideBySignedLink, viewSignedLink } from "./approvals-http.ts";
import { deliverToFeed } from "./mcp/events.ts";
import { correlationId, jobOfInput } from "./platform/usage.ts";
import { operatorCloses } from "./operator.ts";
import { COORDINATOR_NAME, type Coordinator } from "./process/coordinator-object.ts";
import { notifyCloseVia } from "./process/close-notify.ts";
import { startClose, workflowInstanceId, type CloseParams } from "./process/close-process.ts";
import { eachAlone } from "./process/each.ts";
import { consumeOutboxEvent, relayOutbox } from "./process/outbox.ts";
import { upkeep } from "./process/upkeep.ts";
import { processRuntime } from "./process/runtime.ts";
import { acceptPaymentEvent, verifyWebEvent } from "./process/web-events.ts";
import type { PendingOutboxEvent } from "./ssor/case-file.ts";
import { signSession, TenantError, verifySession } from "./tenant.ts";
import { webhookSecret, workerSecrets } from "./worker/secrets.ts";

export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";
export { LedgerWorker } from "./worker/ledger-worker.ts";
// Step 19: the month-end close as a Workflow, and the coordinator (budget, locks, stop switch).
export { MonthlyClose } from "./process/monthly-close-workflow.ts";
export { Coordinator } from "./process/coordinator-object.ts";
// Step 22: each person's half-finished reviews.
export { ReviewDrafts } from "./screens/drafts-object.ts";

const CLOSE_CONVERSATION = /^close-(\d{4}-\d{2})$/;
const RESEND_AFTER_MS = 5 * 60_000;
/** Must match the schedule in cloudflare.config.ts. */
export const CLOSE_CRON = "0 1 1 * *";
/** Must match the queue's name and maxRetries in cloudflare.config.ts. */
const PAGES_QUEUE = "-pages-to-read";
const PAGES_RETRIES = 3;

/** The month before the given time's month, as YYYY-MM (the close runs on the 1st for last month). */
function previousMonth(now: number): string {
	const d = new Date(now);
	d.setUTCDate(1);
	d.setUTCMonth(d.getUTCMonth() - 1);
	return d.toISOString().slice(0, 7);
}

/** The owner's signed link for a close: the door records the person's decision, then the Workflow is woken. */
async function decideClose(env: Env, link: string, companyId: string, month: string, body: { decision?: unknown; reason?: unknown }): Promise<Response> {
	if (body.decision !== "approve" && body.decision !== "reject") return Response.json({ error: "decision must be approve or reject" }, { status: 400 });
	const rt = await processRuntime(env);
	try {
		const decided = await rt.door.decideByLink(link, { decision: body.decision, ...(typeof body.reason === "string" ? { reason: body.reason.slice(0, 500) } : {}) });
		// Pressed again after the server stopped between saving the answer and waking the close: wake it now.
		const view = decided.status === "COMMITTED" ? null : await rt.door.viewByLink(link);
		if (decided.status !== "COMMITTED" && !(view?.ok && savedButNotCarriedOut(decided, view.status, body.decision))) return Response.json({ status: decided.status, code: "code" in decided ? decided.code : undefined }, { status: 409 });
		const proposalId = link.split(".")[2]!;
		// The event only wakes the process; it re-reads the decision in the books before acting.
		const instance = await env.MONTHLY_CLOSE.get(workflowInstanceId(companyId, month));
		const { status } = await instance.status();
		if (view && !["queued", "running", "waiting", "paused"].includes(status)) return Response.json({ status: "DENIED", code: "LINK_USED" }, { status: 409 });
		await instance.sendEvent({ type: `decision-${proposalId}`, payload: { decision: body.decision, decisionId: decided.decisionId } });
		return Response.json({ status: "COMMITTED" });
	} finally {
		await rt.close();
	}
}

/** The one made-up shop the learning worker serves until step 20 brings sign-in. */
const TEST_COMPANY = "company-test-shop";
const TEST_OWNER = "user-test-owner";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The Durable Object's name comes only from the verified session's company and the conversation. */
const objectName = (companyId: string, conversation: string) => `company:${companyId}:conversation:${conversation}`;

async function forward(env: Env, companyId: string, userId: string, conversation: string, path: string, request: Request): Promise<Response> {
	const name = objectName(companyId, conversation);
	const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(name));
	const headers = new Headers({ "content-type": "application/json" });
	headers.set("x-ledger-company", companyId);
	headers.set("x-ledger-user", userId);
	headers.set("x-ledger-name", name);
	headers.set("x-ledger-conversation", conversation);
	const body = request.method === "GET" ? undefined : await request.text();
	return stub.fetch(new Request(`https://ledger-worker${path}`, { method: request.method, headers, body }));
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/health") return Response.json({ ok: true });
		if (url.pathname === "/status" && request.method === "GET") {
			const { statusPage } = await import("./pages/status-page.ts");
			return statusPage(async () => {
				const rt = await processRuntime(env);
				try {
					await rt.sql?.query("select 1");
				} finally {
					await rt.close();
				}
			});
		}
		// Step 21: the connector's sign-in and consent pages (Better Auth's OAuth provider sends people here).
		if ((url.pathname === "/sign-in" || url.pathname === "/consent") && request.method === "GET") {
			const { signInPage, consentPage } = await import("./pages/oauth-pages.ts");
			return url.pathname === "/sign-in" ? signInPage(url.searchParams.get("next")) : consentPage();
		}
		// Step 22: the approval page, the same React component as the review screen in the chat.
		if (url.pathname === "/approve" && request.method === "GET") {
			const { approvePage } = await import("./pages/approve-page.ts");
			return approvePage();
		}
		if (url.pathname === "/approvals/view" && request.method === "POST") {
			const body = (await request.json().catch(() => null)) as { link?: unknown } | null;
			const rt = await processRuntime(env);
			try {
				return await viewSignedLink(rt.door, body?.link);
			} finally {
				await rt.close();
			}
		}
		// Step 20: Better Auth (/api/auth/*), the slice's API (/api/v1/*) and the WhatsApp channel.
		// Loaded only for these routes: Better Auth is large, and the other routes never need it.
		if (/^\/(api\/auth|api\/v1)\/|^\/channels\/whatsapp$|^\/mcp$|^\/\.well-known\/oauth-(protected-resource|authorization-server)/.test(url.pathname)) {
			const { customerDoor } = await import("./customer-door.ts");
			const door = await customerDoor(request, env);
			if (door) return door;
		}
		// A string, not the config literal: the test runtime binds "on" (vitest.config.ts).
		const testHooks = (env.TEST_HOOKS as string) === "on";

		// The owner's signed link: the link alone is the proof; the door in the object verifies it.
		if (url.pathname === "/approvals" && request.method === "POST") {
			const body = await request.text();
			let sent: { link?: unknown; decision?: unknown; reason?: unknown };
			try {
				sent = (JSON.parse(body) ?? {}) as typeof sent;
			} catch {
				return Response.json({ error: "invalid body" }, { status: 400 });
			}
			const link = sent.link;
			const parts = typeof link === "string" ? link.split(".") : [];
			const conversation = typeof link === "string" ? linkConversation(link) : undefined;
			// A pass from the review screen's page belongs to no waiting conversation: decided and carried out here.
			if (typeof link === "string" && parts.length === 7 && !conversation) {
				const rt = await processRuntime(env);
				try {
					return await decideBySignedLink(rt.door, link, sent, notifyCloseVia(env.MONTHLY_CLOSE as unknown as { get(id: string): Promise<unknown> }));
				} finally {
					await rt.close();
				}
			}
			const companyId = parts[1] ?? "";
			if (!conversation || !ID.test(conversation) || !ID.test(companyId)) return Response.json({ error: "invalid link" }, { status: 403 });
			const close = CLOSE_CONVERSATION.exec(conversation);
			if (close) return decideClose(env, link as string, companyId, close[1]!, sent);
			const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(objectName(companyId, conversation)));
			return stub.fetch(new Request("https://ledger-worker/approvals", { method: "POST", headers: { "content-type": "application/json" }, body }));
		}

		// Step 37: Safepay's signed message that a payment was made, and the page the owner comes back to.
		if (url.pathname === "/webhooks/safepay" && request.method === "POST") {
			const e = env as unknown as Record<string, string | undefined>;
			const secret = (e.SAFEPAY_WEBHOOK_SECRET ?? "").trim();
			if (!secret) return Response.json({ error: "not set up" }, { status: 503 });
			const { safepayMessage } = await import("./platform/safepay.ts");
			const rt = await processRuntime(env);
			try {
				if (!rt.platform) return Response.json({ error: "not set up" }, { status: 503 });
				return await safepayMessage(request, { secret, publicKey: (e.SAFEPAY_PUBLIC_KEY ?? "").trim(), billing: rt.platform.billing, now: () => Date.now() });
			} finally {
				await rt.close();
			}
		}
		if (url.pathname === "/payment" && request.method === "GET") {
			const { paymentPage } = await import("./pages/payment-page.ts");
			return paymentPage(url.searchParams.has("cancelled"));
		}

		// A payments provider's web event for one shop. The shop is the one whose secret signed it.
		const hook = /^\/webhooks\/payments\/([A-Za-z0-9_-]{1,64})$/.exec(url.pathname);
		if (hook && request.method === "POST") {
			const companyId = hook[1]!;
			const body = await request.text();
			const checked = await verifyWebEvent(webhookSecret(env), companyId, body, request.headers.get("x-ledger-signature"), Date.now());
			if (!checked.ok) return Response.json({ error: checked.reason }, { status: 401 });
			let parsed: unknown;
			try {
				parsed = JSON.parse(body);
			} catch {
				return Response.json({ error: "invalid body" }, { status: 400 });
			}
			const rt = await processRuntime(env);
			try {
				const result = await acceptPaymentEvent({ caseFile: rt.caseFile }, companyId, parsed);
				return Response.json(result, { status: result.duplicate ? 200 : 202 });
			} catch {
				return Response.json({ error: "invalid event" }, { status: 400 });
			} finally {
				await rt.close();
			}
		}

		// Step 35: the founder's stop switch for every close (scripts/closes-switch.ts).
		if (url.pathname.startsWith("/operator/closes/")) {
			const ns = env.Coordinator as unknown as DurableObjectNamespace<Coordinator>;
			const stub = ns.get(ns.idFromName(COORDINATOR_NAME));
			const secret = ((env as unknown as { OPERATOR_SECRET?: string }).OPERATOR_SECRET ?? "").trim();
			return operatorCloses(request, secret, {
				press: (to, at) => stub.press(to, "founder", at),
				state: async () => {
					const s = await stub.status();
					return { stopped: s.stopped, since: s.switchedAt ?? null };
				},
			}, Date.now());
		}

		// Step 18 and 19's own session token, from before sign-in: only the hard tests hold one, so these two
		// routes are closed everywhere else. People use /api/v1, the connector and the channel.
		if (!testHooks && /^\/(close|conversations)\//.test(url.pathname)) return new Response("Not found", { status: 404 });

		const closeStart = /^\/close\/(\d{4}-\d{2})$/.exec(url.pathname);
		if (closeStart && request.method === "POST") {
			const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
			let tenant;
			try {
				tenant = await verifySession(workerSecrets(env).session, token, Date.now());
			} catch (error) {
				if (error instanceof TenantError) return Response.json({ error: "sign in first" }, { status: 401 });
				throw error;
			}
			const rt = await processRuntime(env);
			try {
				const started = await startClose(
					{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: rt.caseFile, now: () => Date.now(), ...(rt.platform ? { crew: rt.platform.crew } : {}) },
					{ companyId: tenant.companyId, month: closeStart[1]!, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: "shop_owner" } },
				);
				return Response.json(started, { status: started.created ? 201 : 200 });
			} finally {
				await rt.close();
			}
		}

		const match = /^\/conversations\/([^/]+)(\/.*)$/.exec(url.pathname);
		if (!match || !ID.test(match[1]!)) return new Response("Not found", { status: 404 });
		const [, conversation, path] = match as unknown as [string, string, string];

		if (path === "/test/start" && request.method === "POST") {
			if (!testHooks) return new Response("Not found", { status: 404 });
			const now = Date.now();
			const session = await signSession(workerSecrets(env).session, { companyId: TEST_COMPANY, userId: TEST_OWNER, sessionId: `s-${crypto.randomUUID()}`, exp: now + SESSION_TTL_MS });
			const started = await forward(env, TEST_COMPANY, TEST_OWNER, conversation, path, request);
			if (!started.ok) return started;
			return Response.json({ session });
		}
		if (path.startsWith("/test/") && !testHooks) return new Response("Not found", { status: 404 });

		const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
		let tenant;
		try {
			tenant = await verifySession(workerSecrets(env).session, token, Date.now());
		} catch (error) {
			if (error instanceof TenantError) return Response.json({ error: "sign in first" }, { status: 401 });
			throw error;
		}
		return forward(env, tenant.companyId, tenant.userId, conversation, path, request);
	},

	/** Cron: on the 1st, start last month's close for each shop; every few minutes, re-send stuck outbox rows. */
	async scheduled(controller: ScheduledController, env: Env): Promise<void> {
		const rt = await processRuntime(env);
		try {
			if (controller.cron === CLOSE_CRON) {
				const month = previousMonth(controller.scheduledTime);
				await eachAlone(await rt.shopOwners(), async (shop) => {
					await startClose(
						{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: rt.caseFile, now: () => Date.now(), ...(rt.platform ? { crew: rt.platform.crew } : {}) },
						{ companyId: shop.companyId, month, ownerUserId: shop.ownerUserId, source: { kind: "system", system: "cron" } },
					);
				}, (shop, error) => console.error(JSON.stringify({ event: "close_not_started", companyId: shop.companyId, month, kind: error instanceof Error ? error.name : "unknown" })));
			}
			await relayOutbox(rt.store, { send: async (m) => void (await env.OUTBOX.send(m)) }, Date.now(), RESEND_AFTER_MS);
			await rt.platform?.webhooks.deliverDue(Date.now());
			await upkeep(rt, controller.scheduledTime, (env.RETENTION_JOB as string) === "on");
		} finally {
			await rt.close();
		}
	},

	/** Two queues: WhatsApp pages to read, and the outbox, where each event is handled once by its ID. */
	async queue(batch: MessageBatch<PendingOutboxEvent | QueuedPhoto>, env: Env): Promise<void> {
		if (batch.queue.endsWith(PAGES_QUEUE)) {
			const { readQueuedPhoto } = await import("./customer-door.ts");
			await eachAlone(batch.messages as readonly Message<QueuedPhoto>[], async (message) => {
				await readQueuedPhoto(message.body, env, message.attempts > PAGES_RETRIES);
				message.ack();
			}, (message, error) => {
				console.error(JSON.stringify({ event: "page_read_again_later", attempt: message.attempts, kind: error instanceof Error ? error.name : "unknown" }));
				message.retry({ delaySeconds: 30 });
			});
			return;
		}
		const rt = await processRuntime(env);
		try {
			await eachAlone(batch.messages as readonly Message<PendingOutboxEvent>[], async (message) => {
				// No channel reaches the owner until step 20 (WhatsApp): delivery is logged by event ID only,
				// never with the link or the owner's ID.
				await consumeOutboxEvent({ store: rt.store, deliver: async (e) => {
					if (!(await deliverToFeed(rt.feed, e))) console.log(JSON.stringify({ event: "outbox_deliver", type: e.type, eventId: e.eventId, correlationId: await correlationId(e.companyId, jobOfInput(e.payload) ?? e.eventId) }));
					// The shop's own systems hear that the close is ready; the sweep sends it.
					const month = e.payload.month;
					if (e.type === "close.ready_to_approve" && typeof month === "string") await rt.platform?.webhooks.enqueue(e.companyId, { id: e.eventId, type: "close.ready", at: e.createdAt, data: { month } });
				}, now: () => Date.now() }, message.body);
				message.ack();
			}, (message, error) => {
				// Only this message is tried again; after its retries the Queue puts it in the dead letters.
				console.error(JSON.stringify({ event: "outbox_not_handled", eventId: message.body.eventId, kind: error instanceof Error ? error.name : "unknown" }));
				message.retry();
			});
		} finally {
			await rt.close();
		}
	},
} satisfies ExportedHandler<Env, PendingOutboxEvent | QueuedPhoto>;

export type { CloseParams };
