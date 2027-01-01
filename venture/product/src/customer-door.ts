// The customer door as the Worker builds it, per request (step 20): Better Auth over Neon (its own
// tables, through a pool closed at the end of the request), the slice's API, and the WhatsApp channel.
// In the hermetic test runtime (TEST_HOOKS on, no DATABASE_URL) Better Auth and the phone links are
// in memory. Learning code: made-up companies only, never deployed for customers (decision log).
import { Pool } from "@neondatabase/serverless";
import { memoryAdapter } from "better-auth/adapters/memory";
import { handleApiV1 } from "./api/v1.ts";
import { authMemoryTables, createAuth, type LedgerAuth } from "./auth.ts";
import { handlePhotoJob, handleWhatsApp, memoryPhoneLinks, type PhoneLinkStore, type PhotoJob, type WhatsAppDeps } from "./channels/whatsapp.ts";
import { createNeonPhoneLinks } from "./channels/phone-links-neon.ts";
import { fetchPhoto } from "./channels/media.ts";
import { pooled } from "./pooled.ts";
import { toolParts } from "./platform/index.ts";
import { gatewayOf, pageReader } from "./extraction.ts";
import { hmacHex } from "./crypto.ts";
import { closeId, startClose } from "./process/close-process.ts";
import { pakistanDay } from "./pakistan-time.ts";
import { notifyCloseVia } from "./process/close-notify.ts";
import { processRuntime, type ProcessRuntime } from "./process/runtime.ts";
import type { OpenDrafts } from "./screens/drafts.ts";
import { objectDrafts, type ReviewDrafts } from "./screens/drafts-object.ts";
import { asAgent } from "./tenant.ts";
import { getTool } from "./tools/registry.ts";
import { makeMemo, runTool } from "./tools/runner.ts";
import { MissingSecretError, workerSecrets } from "./worker/secrets.ts";

const GRAPH = "https://graph.facebook.com/v23.0";

type ChannelStore = PhoneLinkStore & { claim(id: string): Promise<boolean>; release(id: string): Promise<void> };

let memoryAuth: { db: Parameters<typeof memoryAdapter>[0]; links: ChannelStore } | undefined;

const testSecrets: Record<string, string> = {};

function secret(env: Env, name: string): string {
	const value = ((env as unknown as Record<string, string | undefined>)[name] ?? "").trim();
	if (value) return value;
	// The hermetic test runtime only: a random value per isolate, kept so sessions survive between requests.
	if ((env.TEST_HOOKS as string) === "on") return (testSecrets[name] ??= `test-${crypto.randomUUID()}${crypto.randomUUID()}`);
	throw new MissingSecretError(name);
}

interface DoorParts {
	auth: LedgerAuth;
	rt: ProcessRuntime;
	links: ChannelStore;
	end(): Promise<void>;
}

async function open(env: Env, baseURL: string): Promise<DoorParts> {
	const rt = await processRuntime(env);
	const url = env.DATABASE_URL as string | undefined;
	if (!url) {
		const seen = new Set<string>();
		memoryAuth ??= {
			db: authMemoryTables(),
			links: Object.assign(memoryPhoneLinks(), { claim: async (id: string) => (seen.has(id) ? false : (seen.add(id), true)), release: async (id: string) => void seen.delete(id) }),
		};
		const auth = createAuth({ database: memoryAdapter(memoryAuth.db), secret: secret(env, "BETTER_AUTH_SECRET"), baseURL, mcpResource: `${baseURL}/mcp`, memberships: rt.memberships });
		return { auth, rt, links: memoryAuth.links, end: () => rt.close() };
	}
	const pool = new Pool({ connectionString: pooled(url), max: 1 });
	const log = rt.platform!.activity;
	// Company sign-in is off until a customer needs it: its table is made first (scripts/migrate-step20.ts --sso).
	const sso = (env as unknown as { COMPANY_SIGN_IN?: string }).COMPANY_SIGN_IN === "on" ? (await import("./sso.ts")).companySignIn : undefined;
	const auth = createAuth({
		...(sso ? { sso } : {}),
		database: pool,
		secret: secret(env, "BETTER_AUTH_SECRET"),
		baseURL,
		mcpResource: `${baseURL}/mcp`,
		memberships: rt.memberships,
		activity: ({ companyId, ...row }) => (companyId ? log.add(companyId, { ...row, at: Date.now() }) : log.addForPerson({ ...row, at: Date.now() })),
	});
	return {
		auth,
		rt,
		links: createNeonPhoneLinks(rt.sql!),
		end: async () => {
			await rt.close();
			await pool.end();
		},
	};
}

/** `/api/auth/*` (Better Auth), `/api/v1/*` (the slice's API), `/channels/whatsapp`, and `/mcp` with its OAuth discovery documents. */
export async function customerDoor(request: Request, env: Env): Promise<Response | null> {
	const url = new URL(request.url);
	const isAuth = url.pathname.startsWith("/api/auth/");
	const isApi = url.pathname.startsWith("/api/v1/");
	const isWhatsApp = url.pathname === "/channels/whatsapp";
	const isMcp = url.pathname === "/mcp";
	// RFC 9728 (served by Better Auth's mcp plugin) and RFC 8414 (the issuer is /api/auth).
	const isResourceMetadata = url.pathname === "/.well-known/oauth-protected-resource" || url.pathname === "/.well-known/oauth-protected-resource/mcp";
	const isServerMetadata = url.pathname === "/.well-known/oauth-authorization-server" || url.pathname === "/.well-known/oauth-authorization-server/api/auth";
	if (!isAuth && !isApi && !isWhatsApp && !isMcp && !isResourceMetadata && !isServerMetadata) return null;

	const parts = await open(env, url.origin);
	try {
		if (isAuth || isResourceMetadata) return await parts.auth.handler(request);
		if (isServerMetadata) {
			const { oauthProviderAuthServerMetadata } = await import("@better-auth/oauth-provider");
			return await oauthProviderAuthServerMetadata(parts.auth)(request);
		}
		if (isMcp) {
			const { handleMcp } = await import("./mcp/route.ts");
			const startFor = { workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: parts.rt.caseFile, now: () => Date.now(), ...(parts.rt.platform ? { crew: parts.rt.platform.crew } : {}) };
			return await handleMcp(request, {
				// Bound to the resolved member: a tool can't name another company's work.
				workFor: (tenant) => ({
					start: (month) => startClose(startFor, { companyId: tenant.companyId, month, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: tenant.role } }),
					records: (month) => parts.rt.caseFile.records(tenant.companyId, closeId(tenant.companyId, month)),
					feed: parts.rt.feed,
				}),
				stateSecret: await hmacHex(workerSecrets(env).link, "mcp-request-state"),
				auth: parts.auth,
				door: parts.rt.door,
				usage: parts.rt.usage,
				...(parts.rt.platform ? { platform: parts.rt.platform } : {}),
				now: () => Date.now(),
				resource: `${url.origin}/mcp`,
				baseUrl: url.origin,
				drafts: draftsOf(env),
				notifyClose: notifyCloseVia(env.MONTHLY_CLOSE as unknown as { get(id: string): Promise<unknown> }),
				extractor: readerOf(env),
			});
		}
		if (isApi) {
			if (url.pathname === "/api/v1/phone-link" && request.method === "POST") return await issuePhoneCode(request, parts);
			return await handleApiV1(request, {
				feedback: parts.rt.feedback,
				...(parts.rt.platform ? { platform: { platform: parts.rt.platform, door: parts.rt.door, now: () => Date.now(), extractor: readerOf(env), usage: parts.rt.usage, membership: parts.rt.membership } } : {}),
				auth: parts.auth,
				door: parts.rt.door,
				now: () => Date.now(),
				startClose: async (tenant, month) => {
					const started = await startClose(
						{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: parts.rt.caseFile, now: () => Date.now(), ...(parts.rt.platform ? { crew: parts.rt.platform.crew } : {}) },
						{ companyId: tenant.companyId, month, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: tenant.role } },
					);
					return Response.json(started, { status: started.created ? 201 : 200 });
				},
			});
		}
		return await handleWhatsApp(request, { ...whatsAppDeps(env, parts, url.origin), later: async (job) => void (await env.PAGES_TO_READ.send({ ...job, origin: url.origin })) });
	} finally {
		await parts.end();
	}
}

export type QueuedPhoto = PhotoJob & { readonly origin: string };

/** The queue's side of a WhatsApp photo: the same checks and the same tool, after the webhook has answered. */
export async function readQueuedPhoto(job: QueuedPhoto, env: Env, lastTry: boolean): Promise<void> {
	const parts = await open(env, job.origin);
	try {
		await handlePhotoJob(job, whatsAppDeps(env, parts, job.origin), lastTry);
	} finally {
		await parts.end();
	}
}

/** The page reader under the model policy. Anything but "on" means the pages are real. */
const readerOf = (env: Env) => {
	const e = env as unknown as Record<string, string | undefined>;
	return pageReader({ apiKey: (e.OPENROUTER_API_KEY ?? "").trim(), madeUp: e.MADE_UP_DATA === "on", gateway: gatewayOf(env) });
};

/** Half-finished reviews live in each person's own Durable Object. */
const draftsOf = (env: Env): OpenDrafts => objectDrafts(env.ReviewDrafts as unknown as DurableObjectNamespace<ReviewDrafts>);

/** A signed-in member asks for a one-time code to link their own phone (any role may). */
async function issuePhoneCode(request: Request, parts: DoorParts): Promise<Response> {
	const { resolveTenant, TenantRefusal } = await import("./tenant-module.ts");
	try {
		const tenant = await resolveTenant(request, parts.auth);
		const code = await parts.links.issueCode(tenant.companyId, tenant.userId, Date.now());
		return Response.json({ code, send: `Send "LINK ${code}" from your phone to the Ledger Desk WhatsApp number within 10 minutes.` });
	} catch (error) {
		if (error instanceof TenantRefusal) return Response.json({ error: error.message }, { status: error.status });
		throw error;
	}
}

function whatsAppDeps(env: Env, parts: DoorParts, origin: string): WhatsAppDeps {
	const token = () => secret(env, "WHATSAPP_TOKEN");
	const phoneNumberId = ((env as unknown as { WHATSAPP_PHONE_NUMBER_ID?: string }).WHATSAPP_PHONE_NUMBER_ID ?? "").trim();
	return {
		appSecret: secret(env, "WHATSAPP_APP_SECRET"),
		verifyToken: secret(env, "WHATSAPP_VERIFY_TOKEN"),
		phoneKey: secret(env, "PHONE_HASH_SECRET"),
		links: parts.links,
		inbox: parts.links,
		membership: (companyId, userId) => parts.rt.membership(companyId, userId),
		fetchMedia: (mediaId) => fetchPhoto(GRAPH, mediaId, token()),
		async handoff(member, message) {
			const tenant = asAgent({ companyId: member.companyId, userId: member.userId, sessionId: `whatsapp:${message.id}`, principal: "human" });
			if (message.photo) {
				// The shared tool layer, through the governed door, as this member's worker.
				const run = await runTool(getTool("submit_page_photo"), { day: pakistanDay(message.at), photo: message.photo }, {
					tenant,
					door: parts.rt.door,
					now: () => Date.now(),
					memo: makeMemo(),
					usage: parts.rt.usage,
					...toolParts(parts.rt.platform),
					extractor: readerOf(env),
					approvals: { send: async () => undefined },
				});
				const out = run.kind === "result" ? run.output : {};
				return `Page received (${String(out.status ?? out.code ?? "sent")}). Open Ledger Desk to check the lines and confirm the day.`;
			}
			// The worker behind this conversation still runs on recorded answers (step 18's learning code), so
			// outside the tests a person is told the truth instead of "I am working on it".
			if ((env.TEST_HOOKS as string) !== "on") return "I can take a photo of the day's page here. I can't answer written messages yet: open Ledger Desk in Claude or ChatGPT to ask about your books.";
			// Text goes to the member's own worker conversation, as data, keyed by their company and user.
			const name = `company:${member.companyId}:conversation:whatsapp-${member.userId}`.slice(0, 200);
			const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(name));
			const headers = new Headers({ "content-type": "application/json", "x-ledger-company": member.companyId, "x-ledger-user": member.userId, "x-ledger-name": name, "x-ledger-conversation": `whatsapp-${member.userId}` });
			const res = await stub.fetch(new Request("https://ledger-worker/messages", { method: "POST", headers, body: JSON.stringify({ messageId: message.id.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64), text: message.text }) }));
			return res.ok ? "Received. I am working on it." : "I could not take that message just now. Please try again in the app.";
		},
		async send(to, text) {
			if (!phoneNumberId) return; // no number set up yet (the free test number is the founder's to create)
			const res = await fetch(`${GRAPH}/${encodeURIComponent(phoneNumberId)}/messages`, {
				method: "POST",
				signal: AbortSignal.timeout(15_000),
				headers: { authorization: `Bearer ${token()}`, "content-type": "application/json" },
				body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text.slice(0, 4096) } }),
			});
			// Not thrown: the message was already handled, and handling it again would not send the reply.
			if (!res.ok) console.error(JSON.stringify({ event: "reply_not_sent", status: res.status }));
		},
		inviteUrl: `${origin}/sign-up`,
		now: () => Date.now(),
	};
}
