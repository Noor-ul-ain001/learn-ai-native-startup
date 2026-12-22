// The customer door as the Worker builds it, per request (step 20): Better Auth over Neon (its own
// tables, through a pool closed at the end of the request), the slice's API, and the WhatsApp channel.
// In the hermetic test runtime (TEST_HOOKS on, no DATABASE_URL) Better Auth and the phone links are
// in memory. Learning code: made-up companies only, never deployed for customers (decision log).
import { Pool } from "@neondatabase/serverless";
import { memoryAdapter } from "better-auth/adapters/memory";
import { handleApiV1 } from "./api/v1.ts";
import { createAuth, type LedgerAuth } from "./auth.ts";
import { handleWhatsApp, memoryPhoneLinks, type PhoneLinkStore, type WhatsAppDeps } from "./channels/whatsapp.ts";
import { createNeonPhoneLinks } from "./channels/phone-links-neon.ts";
import { liveExtractor, scriptedExtractor } from "./extraction.ts";
import { startClose } from "./process/close-process.ts";
import { processRuntime, type ProcessRuntime } from "./process/runtime.ts";
import { asAgent } from "./tenant.ts";
import { getTool } from "./tools/registry.ts";
import { makeMemo, runTool } from "./tools/runner.ts";
import { MissingSecretError } from "./worker/secrets.ts";

const GRAPH = "https://graph.facebook.com/v23.0";

let memoryAuth: { db: Parameters<typeof memoryAdapter>[0]; links: PhoneLinkStore & { claim(id: string): Promise<boolean> } } | undefined;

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
	links: PhoneLinkStore & { claim(id: string): Promise<boolean> };
	end(): Promise<void>;
}

async function open(env: Env, baseURL: string): Promise<DoorParts> {
	const rt = await processRuntime(env);
	const url = env.DATABASE_URL as string | undefined;
	if (!url) {
		const seen = new Set<string>();
		memoryAuth ??= {
			db: { user: [], session: [], account: [], verification: [], organization: [], member: [], invitation: [] },
			links: Object.assign(memoryPhoneLinks(), { claim: async (id: string) => (seen.has(id) ? false : (seen.add(id), true)) }),
		};
		const auth = createAuth({ database: memoryAdapter(memoryAuth.db), secret: secret(env, "BETTER_AUTH_SECRET"), baseURL, memberships: rt.memberships });
		return { auth, rt, links: memoryAuth.links, end: () => rt.close() };
	}
	const pool = new Pool({ connectionString: url, max: 1 });
	const auth = createAuth({ database: pool, secret: secret(env, "BETTER_AUTH_SECRET"), baseURL, memberships: rt.memberships });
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

/** `/api/auth/*` (Better Auth), `/api/v1/*` (the slice's API) and `/channels/whatsapp`. */
export async function customerDoor(request: Request, env: Env): Promise<Response | null> {
	const url = new URL(request.url);
	const isAuth = url.pathname.startsWith("/api/auth/");
	const isApi = url.pathname.startsWith("/api/v1/");
	const isWhatsApp = url.pathname === "/channels/whatsapp";
	if (!isAuth && !isApi && !isWhatsApp) return null;

	const parts = await open(env, url.origin);
	try {
		if (isAuth) return await parts.auth.handler(request);
		if (isApi) {
			if (url.pathname === "/api/v1/phone-link" && request.method === "POST") return await issuePhoneCode(request, parts);
			return await handleApiV1(request, {
				auth: parts.auth,
				door: parts.rt.door,
				now: () => Date.now(),
				startClose: async (tenant, month) => {
					const started = await startClose(
						{ workflow: env.MONTHLY_CLOSE as unknown as Parameters<typeof startClose>[0]["workflow"], caseFile: parts.rt.caseFile, now: () => Date.now() },
						{ companyId: tenant.companyId, month, ownerUserId: tenant.userId, source: { kind: "person", userId: tenant.userId, role: tenant.role } },
					);
					return Response.json(started, { status: started.created ? 201 : 200 });
				},
			});
		}
		return await handleWhatsApp(request, whatsAppDeps(env, parts, url.origin));
	} finally {
		await parts.end();
	}
}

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
	const openrouter = ((env as unknown as { OPENROUTER_API_KEY?: string }).OPENROUTER_API_KEY ?? "").trim();
	return {
		appSecret: secret(env, "WHATSAPP_APP_SECRET"),
		verifyToken: secret(env, "WHATSAPP_VERIFY_TOKEN"),
		phoneKey: secret(env, "PHONE_HASH_SECRET"),
		links: parts.links,
		inbox: parts.links,
		membership: (companyId, userId) => parts.rt.membership(companyId, userId),
		async fetchMedia(mediaId) {
			const meta = (await (await fetch(`${GRAPH}/${encodeURIComponent(mediaId)}`, { headers: { authorization: `Bearer ${token()}` } })).json()) as { url?: string; mime_type?: string };
			if (!meta.url) throw new Error("media not found");
			const bytes = new Uint8Array(await (await fetch(meta.url, { headers: { authorization: `Bearer ${token()}` } })).arrayBuffer());
			let binary = "";
			for (const b of bytes) binary += String.fromCharCode(b);
			return { contentType: meta.mime_type ?? "application/octet-stream", base64: btoa(binary) };
		},
		async handoff(member, message) {
			const tenant = asAgent({ companyId: member.companyId, userId: member.userId, sessionId: `whatsapp:${message.id}`, principal: "human" });
			if (message.photo) {
				// The shared tool layer, through the governed door, as this member's worker.
				const run = await runTool(getTool("submit_page_photo"), { day: new Date().toISOString().slice(0, 10), photo: message.photo }, {
					tenant,
					door: parts.rt.door,
					now: () => Date.now(),
					memo: makeMemo(),
					extractor: openrouter ? { extract: async (p) => (await liveExtractor({ apiKey: openrouter })).extract(p) } : scriptedExtractor({ lines: [] }),
					approvals: { send: async () => undefined },
				});
				const out = run.kind === "result" ? run.output : {};
				return `Page received (${String(out.status ?? out.code ?? "sent")}). Open Ledger Desk to check the lines and confirm the day.`;
			}
			// Text goes to the member's own worker conversation, as data, keyed by their company and user.
			const name = `company:${member.companyId}:conversation:whatsapp-${member.userId}`.slice(0, 200);
			const stub = env.LedgerWorker.get(env.LedgerWorker.idFromName(name));
			const headers = new Headers({ "content-type": "application/json", "x-ledger-company": member.companyId, "x-ledger-user": member.userId, "x-ledger-name": name, "x-ledger-conversation": `whatsapp-${member.userId}` });
			const res = await stub.fetch(new Request("https://ledger-worker/messages", { method: "POST", headers, body: JSON.stringify({ messageId: message.id.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64), text: message.text }) }));
			return res.ok ? "Received. I am working on it." : "I could not take that message just now. Please try again in the app.";
		},
		async send(to, text) {
			if (!phoneNumberId) return; // no number set up yet (the free test number is the founder's to create)
			await fetch(`${GRAPH}/${encodeURIComponent(phoneNumberId)}/messages`, {
				method: "POST",
				headers: { authorization: `Bearer ${token()}`, "content-type": "application/json" },
				body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text.slice(0, 4096) } }),
			});
		},
		inviteUrl: `${origin}/sign-up`,
		now: () => Date.now(),
	};
}
