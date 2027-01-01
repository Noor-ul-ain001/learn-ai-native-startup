// The WhatsApp channel (step 20), through the WhatsApp Business Platform Cloud API.
//
// - Every webhook call must carry Meta's `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the
//   app secret), or it is refused before anything is read.
// - A phone number is linked to exactly one verified member: the member asks for a one-time code in
//   the signed-in app and sends `LINK <code>` from that phone (10 minutes, used once). The company and
//   role come from that link and the database, never from what a message says.
// - Numbers are kept only as an HMAC of the number (`phoneKey`), never in clear in our tables.
// - A message delivered twice is handled once (inbox claim by message ID).
// - Each message, with any photo, is handed to that member's worker conversation as data. A chat
//   reply is never an approval: approvals go only through the signed link, because a phone can be
//   borrowed. Replies are sent straight after the customer's message, inside the 24-hour window;
//   anything later needs an approved template (not built in this slice).
import { z } from "zod";
import { hmacHex, sameText } from "../crypto.ts";
import type { Role } from "../tenant.ts";

export interface LinkedMember {
	readonly companyId: string;
	readonly userId: string;
}

export interface ChannelMessage {
	readonly id: string;
	readonly text: string;
	/** When it arrived. A page read later, after midnight too, belongs to this moment's day. */
	readonly at: number;
	readonly photo?: { sha256: string; contentType: "image/jpeg" | "image/png" | "image/webp"; base64: string };
}

export interface PhoneLinkStore {
	/** A code for one member of one company, issued from the signed-in app. */
	issueCode(companyId: string, userId: string, now: number): Promise<string>;
	/** Uses a code once, inside its 10 minutes, and links the number to its member. */
	consume(code: string, phoneHash: string, now: number): Promise<LinkedMember | null>;
	lookup(phoneHash: string): Promise<LinkedMember | null>;
	unlink(phoneHash: string): Promise<void>;
	/** Counts a LINK attempt; false once a number has made too many in the hour (codes are only six digits). */
	mayTry(phoneHash: string, now: number): Promise<boolean>;
}

export interface WhatsAppDeps {
	appSecret: string;
	verifyToken: string;
	phoneKey: string;
	links: PhoneLinkStore;
	/** `release` gives a message back when handling it failed, so the platform's retry is not taken for a duplicate. */
	inbox: { claim(messageId: string): Promise<boolean>; release?(messageId: string): Promise<void> };
	/** The member's role, re-checked in the books' records on every message. */
	membership(companyId: string, userId: string): Promise<Role | null>;
	fetchMedia(mediaId: string): Promise<{ contentType: string; base64: string }>;
	handoff(member: LinkedMember & { role: Role }, message: ChannelMessage): Promise<string>;
	send(to: string, text: string): Promise<void>;
	/** Puts a photo aside to be read after the webhook has answered (step 28, D9). Absent: read at once. */
	later?(job: PhotoJob): Promise<void>;
	inviteUrl: string;
	now(): number;
}

export const CODE_TTL_MS = 10 * 60_000;
export const LINK_TRIES = 5;
export const LINK_WINDOW_MS = 60 * 60_000;

const Message = z.object({
	from: z.string().regex(/^\d{6,15}$/),
	id: z.string().min(1).max(200),
	type: z.string(),
	text: z.object({ body: z.string().max(4096) }).optional(),
	image: z.object({ id: z.string().min(1), mime_type: z.string().optional(), caption: z.string().max(1024).optional() }).optional(),
});
/**
 * One photo waiting to be read. It holds the sender's number, for the reply, until the queue drops it.
 * Words written with the photo stay out (the founder, 2027-01-01): only whether they looked like an approval.
 */
export interface PhotoJob {
	readonly message: z.infer<typeof Message>;
	readonly at: number;
	readonly approvalWords?: boolean;
}

const Webhook = z.object({
	entry: z.array(z.object({ changes: z.array(z.object({ value: z.object({ messages: z.array(z.unknown()).optional() }).passthrough() })) })),
});

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const LINK = /^\s*link\s+(\d{6})\s*$/i;
const LOOKS_LIKE_APPROVAL = /\b(approve|approved|reject|haan|han|ok|theek|manzoor)\b/i;

async function validSignature(secret: string, raw: string, header: string | null): Promise<boolean> {
	if (!header?.startsWith("sha256=")) return false;
	return sameText(header.slice(7), await hmacHex(secret, raw));
}

async function bytesSha256(base64: string): Promise<string> {
	const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
	return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function handleWhatsApp(request: Request, deps: WhatsAppDeps): Promise<Response> {
	const url = new URL(request.url);
	if (request.method === "GET") {
		const ok = url.searchParams.get("hub.mode") === "subscribe" && sameText(url.searchParams.get("hub.verify_token") ?? "", deps.verifyToken);
		return ok ? new Response(url.searchParams.get("hub.challenge") ?? "") : new Response("forbidden", { status: 403 });
	}
	if (request.method !== "POST") return new Response("method not allowed", { status: 405 });

	const raw = await request.text();
	if (!(await validSignature(deps.appSecret, raw, request.headers.get("x-hub-signature-256")))) return new Response("bad signature", { status: 401 });
	let body: z.infer<typeof Webhook>;
	try {
		body = Webhook.parse(JSON.parse(raw));
	} catch {
		return new Response("ok"); // signed but not a message event (statuses, other fields): nothing to do
	}
	for (const change of body.entry.flatMap((e) => e.changes)) {
		for (const item of change.value.messages ?? []) {
			const parsed = Message.safeParse(item);
			if (!parsed.success || !(await deps.inbox.claim(parsed.data.id))) continue;
			try {
				await handleMessage(parsed.data, deps, deps.now(), deps.later);
			} catch (error) {
				await deps.inbox.release?.(parsed.data.id);
				throw error;
			}
		}
	}
	// Meta retries anything but a 200, so every handled or ignored message gets one.
	return new Response("ok");
}

/**
 * Reads one queued photo. The link and the role are checked again, since either may have changed.
 * A failure is thrown, to be tried again; the last one is told to the person, who would otherwise wait
 * for an answer that never comes.
 */
export async function handlePhotoJob(job: PhotoJob, deps: WhatsAppDeps, lastTry: boolean): Promise<void> {
	try {
		await handleMessage(Message.parse(job.message), deps, job.at, undefined, job.approvalWords);
	} catch (error) {
		if (!lastTry) throw error;
		console.error(JSON.stringify({ event: "page_not_read", kind: error instanceof Error ? error.name : "unknown" }));
		await deps.send(job.message.from, "I could not read that page. Please send it again, or open Ledger Desk.");
	}
}

async function handleMessage(m: z.infer<typeof Message>, deps: WhatsAppDeps, at: number, later?: WhatsAppDeps["later"], approvalWords = false): Promise<void> {
	const phoneHash = await hmacHex(deps.phoneKey, m.from);
	const text = m.text?.body ?? m.image?.caption ?? "";

	const code = LINK.exec(text);
	if (code) {
		const linked = (await deps.links.mayTry(phoneHash, deps.now())) && (await deps.links.consume(code[1]!, phoneHash, deps.now()));
		await deps.send(m.from, linked ? "This number is now linked to your Ledger Desk account." : "That code is not valid. Ask for a new one in the Ledger Desk app.");
		return;
	}

	const member = await deps.links.lookup(phoneHash);
	if (!member) {
		await deps.send(m.from, `This number is not linked to Ledger Desk. To use it, sign up and link your number: ${deps.inviteUrl}`);
		return;
	}
	const role = await deps.membership(member.companyId, member.userId);
	if (!role) {
		await deps.links.unlink(phoneHash);
		await deps.send(m.from, "This number is no longer linked to a Ledger Desk shop.");
		return;
	}

	let photo: ChannelMessage["photo"];
	if (m.type === "image" && m.image) {
		if (later) return later({ message: { from: m.from, id: m.id, type: m.type, image: { id: m.image.id } }, at, approvalWords: LOOKS_LIKE_APPROVAL.test(text) });
		const media = await deps.fetchMedia(m.image.id);
		const contentType = PHOTO_TYPES.find((t) => t === media.contentType);
		if (!contentType) {
			await deps.send(m.from, "Please send the page as a photo (JPEG, PNG or WebP).");
			return;
		}
		photo = { sha256: await bytesSha256(media.base64), contentType, base64: media.base64 };
	}

	const reply = await deps.handoff({ ...member, role }, { id: m.id, text, at, ...(photo ? { photo } : {}) });
	const note = approvalWords || LOOKS_LIKE_APPROVAL.test(text) ? "\n\nApprovals are never taken from chat. Use the signed link sent to you." : "";
	await deps.send(m.from, `${reply}${note}`);
}

/** Phone links in memory, for tests. */
export function memoryPhoneLinks(): PhoneLinkStore {
	const codes = new Map<string, LinkedMember & { exp: number }>();
	const links = new Map<string, LinkedMember>();
	const tries = new Map<string, { since: number; n: number }>();
	return {
		async mayTry(phoneHash, now) {
			const old = tries.get(phoneHash);
			const t = old && now - old.since < LINK_WINDOW_MS ? old : { since: now, n: 0 };
			tries.set(phoneHash, { since: t.since, n: t.n + 1 });
			return t.n < LINK_TRIES;
		},
		async issueCode(companyId, userId, now) {
			const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, "0");
			codes.set(code, { companyId, userId, exp: now + CODE_TTL_MS });
			return code;
		},
		async consume(code, phoneHash, now) {
			const found = codes.get(code);
			codes.delete(code);
			if (!found || found.exp <= now) return null;
			const member = { companyId: found.companyId, userId: found.userId };
			// One number per member and one member per number: an older link of either is replaced.
			for (const [hash, m] of links) if (m.companyId === member.companyId && m.userId === member.userId) links.delete(hash);
			links.set(phoneHash, member);
			return member;
		},
		async lookup(phoneHash) {
			return links.get(phoneHash) ?? null;
		},
		async unlink(phoneHash) {
			links.delete(phoneHash);
		},
	};
}
