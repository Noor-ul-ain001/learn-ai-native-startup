// The nightly page tools (spec.md): send a page photo, see its check, confirm the day or report
// no udhaar. Every read and write goes through the door; nothing here touches a database.
import { z } from "zod";
import type { ConfirmedEntryInput, DayCheck, Entry } from "../dsor/port.ts";
import { buildDayCheck, ExtractionTimeout, parseExtraction, type ModelUse, type ParsedExtraction } from "../extraction.ts";
import { MoneyError, pkr } from "../money.ts";
import { photoSha256 } from "../evidence.ts";
import { pageJob } from "../platform/usage.ts";
import { proposeAndWait } from "./approval-wait.ts";
import { refusal, result, type LedgerTool } from "./runner.ts";

const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const SubmitInput = z.object({
	day: Day,
	photo: z.object({
		sha256: z.string().regex(/^[0-9a-f]{64}$/),
		contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
		// About 6 MB of photo, above what WhatsApp sends (5 MB).
		base64: z.base64().min(1).max(8_000_000),
	}),
});

/** True when the day has neither a record nor a check. Anything unclear counts as read. */
async function neverRead(ctx: Parameters<LedgerTool["execute"]>[1], day: string): Promise<boolean> {
	const recorded = await ctx.door.run(ctx.tenant, "read_day", { day });
	if (recorded.status !== "COMMITTED" || recorded.result.status !== "missing") return false;
	const read = await ctx.door.run(ctx.tenant, "read_day_check", { day });
	return read.status === "COMMITTED" && !read.result.check;
}

export const submitPagePhoto: LedgerTool<z.infer<typeof SubmitInput>> = {
	name: "submit_page_photo",
	title: "Send tonight's udhaar page",
	description:
		"Store the owner's photo of one day's handwritten udhaar page as evidence and read it into a check: entries beside the page, flags for anything unclear, questions for repeated lines. Nothing is recorded until the owner confirms the day.",
	input: SubmitInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "propose",
	async execute({ day, photo }, ctx) {
		// The hash is what recognizes a page sent twice, so it must be the photo's own, whoever sent it.
		if ((await photoSha256(photo.base64)) !== photo.sha256) return refusal("PHOTO_MISMATCH", { message: "The photo does not match its hash." });
		const found = await ctx.door.run(ctx.tenant, "find_photos", { day });
		if (found.status !== "COMMITTED") return refusal(found.code ?? found.status);
		const photos = found.result.photos as { photoRef: string; sha256: string }[];
		const same = photos.find((p) => p.sha256 === photo.sha256);
		// Stored but never read: the server stopped in between. Reading goes on, or the page would be lost.
		if (same && !(await neverRead(ctx, day))) return result({ status: "duplicate_photo", day, photoRef: same.photoRef, note: "This page was already received; nothing new was created." });
		if (!same && photos.length > 0) {
			return result({ status: "which_photo", day, photos: photos.map((p) => p.photoRef), question: `A page for ${day} was already sent. Which photo is that day's page?` });
		}
		// With an evidence store (R2), the photo goes there first under the signed-in company's key and the
		// door keeps only its reference; the put is content-addressed, so a replay rewrites the same object.
		const bytes = ctx.evidence ? await ctx.evidence.putPagePhoto(ctx.tenant.companyId, day, photo) : photo.base64;
		const stored = await ctx.door.run(ctx.tenant, "store_page_photo", { day, sha256: photo.sha256, contentType: photo.contentType, bytes }, { idempotencyKey: `photo:${day}:${photo.sha256}` });
		if (stored.status !== "COMMITTED") return refusal(stored.code ?? stored.status, { detail: stored.detail });
		const photoRef = stored.result.photoRef as string;

		// The model call, memoized: a rerun after a crash reuses the reading instead of paying for it again.
		let parsed = await ctx.memo.get<ParsedExtraction>(`extraction.${photo.sha256}`);
		if (!parsed) {
			let used: ModelUse | undefined;
			try {
				parsed = parseExtraction(await ctx.extractor.extract({ photoRef, contentType: photo.contentType, base64: photo.base64, ...(ctx.learning ? { hints: (await ctx.learning.hintsFor(ctx.tenant.companyId, pageJob(day))).hints } : {}) }, (u) => (used = u)));
			} catch (error) {
				parsed = { ok: false, reason: error instanceof ExtractionTimeout ? error.message : "the extraction model was unavailable" };
			}
			// One row per call, a failed one too: it may have cost something the provider didn't report.
			await ctx.usage?.record(ctx.tenant.companyId, { job: pageJob(day), kind: "page_read", key: `read:${crypto.randomUUID()}`, at: ctx.now(), ...(used ?? { model: "unknown" }), ...(ctx.worker ? { worker: ctx.worker } : {}), ...(parsed.ok ? {} : { outcome: "failed" as const }) });
			parsed = await ctx.memo.set(`extraction.${photo.sha256}`, parsed);
		}
		const check: DayCheck = parsed.ok
			? buildDayCheck(day, photoRef, parsed.value)
			: { day, status: "failed", photoRef, reason: parsed.reason, lines: [], flags: [], duplicates: [] };
		const saved = await ctx.door.run(ctx.tenant, "save_day_check", check, { idempotencyKey: `check:${day}:${photo.sha256}` });
		if (saved.status !== "COMMITTED") return refusal(saved.code ?? saved.status);
		if (!parsed.ok) return result({ status: "extraction_failed", day, photoRef, reason: parsed.reason, next: "The photo is kept. Ask the owner to resend the page or read the lines out." });
		return result({ status: "check_ready", day, photoRef, entries: check.lines.filter((l) => l.sure).length, flags: check.flags.length, duplicates: check.duplicates.length });
	},
};

const DayInput = z.object({ day: Day });

/** Lines the owner must answer before the day can be confirmed: flags and both lines of a repeat. */
const blockedLines = (check: DayCheck) => new Set([...check.flags.map((f) => f.line), ...check.duplicates.flatMap((d) => d.lines)]);

export const getDayCheck: LedgerTool<z.infer<typeof DayInput>> = {
	name: "get_day_check",
	title: "See a day's check",
	description: "Show one day's page check: the entries read from the page, each flag with a crop of its line, repeated-line questions, and whether the day is pending, confirmed or reported as no udhaar.",
	input: DayInput,
	annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "read",
	async execute({ day }, ctx) {
		const recorded = await ctx.door.run(ctx.tenant, "read_day", { day });
		if (recorded.status !== "COMMITTED") return refusal(recorded.code ?? recorded.status);
		if (recorded.result.status !== "missing") {
			const entries = (recorded.result.entries as Entry[]).map((e) => ({ line: e.sourceLine ?? null, account: e.account, label: e.label, amount: e.amount, direction: e.direction, status: "confirmed" }));
			return result({ day, state: recorded.result.status, entries, flags: [], duplicates: [] });
		}
		const read = await ctx.door.run(ctx.tenant, "read_day_check", { day });
		if (read.status !== "COMMITTED") return refusal(read.code ?? read.status);
		const check = read.result.check as DayCheck | null;
		if (!check) return result({ day, state: "missing", entries: [], flags: [], duplicates: [], note: "No page has been received for this day." });
		const blocked = blockedLines(check);
		const entries = check.lines
			.filter((l) => l.sure && !blocked.has(l.line))
			.map((l) => ({ line: l.line, label: l.label, amount: { amount: l.amount, currency: "PKR" }, direction: l.direction, status: "proposed" }));
		return result({ day, state: check.status, photoRef: check.photoRef, entries, flags: check.flags, duplicates: check.duplicates, ...(check.reason ? { reason: check.reason } : {}) });
	},
};

const ConfirmInput = z.object({
	day: Day,
	corrections: z
		.array(
			z.object({
				line: z.number().int().positive(),
				account: z.string().min(1).optional(),
				// A correction names only what changed; the rest of the line is kept from the page check.
				label: z.string().min(1).max(120).optional(),
				amount: z.string().trim().min(1).max(40).optional(),
				// Checked in code below, so a wrong direction gets a clear INVALID_CORRECTION, not a schema error.
				direction: z.string().min(1).max(40).optional(),
				collectedBy: z.string().min(1).max(120).optional(),
			}),
		)
		.max(200)
		.default([]),
	duplicateAnswers: z
		.array(z.object({ lines: z.tuple([z.number().int(), z.number().int()]), answer: z.enum(["keep_both", "remove_second"]) }))
		.max(100)
		.default([]),
});

const sameLines = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1];

export const confirmDay: LedgerTool<z.infer<typeof ConfirmInput>> = {
	name: "confirm_day",
	title: "Confirm a day",
	description:
		"Ask the owner to confirm one day's entries, with the corrections and answers the owner has just given. For a correction give the line and only what the owner changed, for example {\"line\":4,\"amount\":\"450\"} or {\"line\":2,\"label\":\"Customer 02\",\"amount\":\"100\",\"direction\":\"credit\"}; the rest of the line is kept. For a repeated line answer keep_both or remove_second. Use it when the owner says a day is right or gives such answers; don't call get_day_check first just to confirm. Sends the owner a signed link and waits; the entries are recorded only when the owner approves. Never fill in an answer the owner did not give.",
	input: ConfirmInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "propose",
	async execute(input, ctx) {
		const handlers = {
			approved: async (posted: unknown) => result({ dayStatus: "confirmed", day: input.day, entries: (posted as { entryIds: string[] }).entryIds.length }),
			rejected: async (signal: { reason?: string }) => result({ dayStatus: "pending", day: input.day, rejected: true, reason: signal.reason ?? null, note: "Nothing was recorded." }),
			expired: async () => result({ dayStatus: "pending", day: input.day, expired: true, note: "The link expired; nothing was recorded. A new link can be sent to the owner." }),
		};
		if (ctx.wake) return proposeAndWait(ctx, "post_confirmed_day", { day: input.day, entries: [] }, handlers);

		const recorded = await ctx.door.run(ctx.tenant, "read_day", { day: input.day });
		if (recorded.status !== "COMMITTED") return refusal(recorded.code ?? recorded.status);
		if (recorded.result.status !== "missing") {
			// Spec F8: a late correction never overwrites a confirmed day. It is held for a person (rules 4 and 7 are drafts).
			const hold = await ctx.door.run(
				ctx.tenant,
				"record_hold",
				{ kind: "late_correction", subject: input.day, reason: "A correction arrived for a day already confirmed", detail: input.corrections },
				{ idempotencyKey: await ctx.memo.set("hold-key", crypto.randomUUID()) },
			);
			return refusal("DAY_ALREADY_CONFIRMED", { day: input.day, held: hold.status === "COMMITTED", holdId: hold.status === "COMMITTED" ? hold.result.holdId : null });
		}
		const read = await ctx.door.run(ctx.tenant, "read_day_check", { day: input.day });
		const check = read.status === "COMMITTED" ? (read.result.check as DayCheck | null) : null;
		if (!check || check.status !== "pending") return refusal("NO_CHECK_TO_CONFIRM", { day: input.day, note: "There is no readable page for this day yet." });

		const lines = new Map(check.lines.map((l) => [l.line, l]));
		const corrections = new Map<number, ConfirmedEntryInput>();
		for (const c of input.corrections) {
			const page = lines.get(c.line);
			if (!page) return refusal("INVALID_CORRECTION", { line: c.line, detail: "there is no such line on the page" });
			const direction = c.direction ?? page.direction;
			if (direction !== "credit" && direction !== "payment") {
				return refusal("INVALID_CORRECTION", { line: c.line, detail: "an entry is a credit or a payment; interest and charges are not recorded" });
			}
			const label = c.label ?? page.label ?? undefined;
			if (!label) return refusal("INVALID_CORRECTION", { line: c.line, detail: "say which customer or what the line is for" });
			const rawAmount = c.amount ?? page.amount ?? undefined;
			if (rawAmount === undefined) return refusal("INVALID_CORRECTION", { line: c.line, detail: "say the amount in whole rupees, for example 450" });
			let amount;
			try {
				amount = pkr(rawAmount);
			} catch (error) {
				return refusal("INVALID_CORRECTION", { line: c.line, detail: error instanceof MoneyError ? `${error.code}: ${error.message}` : "invalid amount" });
			}
			corrections.set(c.line, { account: c.account ?? null, label, amount, direction, sourceLine: c.line, ...(c.collectedBy ? { collectedBy: c.collectedBy } : {}) });
		}
		const unanswered = check.flags.map((f) => f.line).filter((line) => !corrections.has(line));
		const unansweredDuplicates = check.duplicates.filter((d) => !input.duplicateAnswers.some((a) => sameLines(a.lines, d.lines))).map((d) => d.lines);
		if (unanswered.length > 0 || unansweredDuplicates.length > 0) {
			return refusal("NEEDS_ANSWERS", { day: input.day, unanswered, unansweredDuplicates, note: "Ask the owner about each one; never guess." });
		}

		const removed = new Set(input.duplicateAnswers.filter((a) => a.answer === "remove_second").map((a) => a.lines[1]));
		const entries: ConfirmedEntryInput[] = [];
		for (const line of check.lines) {
			const corrected = corrections.get(line.line);
			if (corrected) entries.push(corrected);
			else if (line.sure && !removed.has(line.line)) {
				entries.push({ account: null, label: line.label!, amount: pkr(line.amount!), direction: line.direction!, sourceLine: line.line });
			}
		}
		if (entries.length === 0) return refusal("NO_ENTRIES", { day: input.day, note: "Every line was removed. If the shop gave no udhaar that day, use mark_no_udhaar." });
		return proposeAndWait(ctx, "post_confirmed_day", { day: input.day, entries, photoRef: check.photoRef }, handlers);
	},
};

export const markNoUdhaar: LedgerTool<z.infer<typeof DayInput>> = {
	name: "mark_no_udhaar",
	title: "Report a day with no udhaar",
	description: "Ask the owner to confirm that a day had no udhaar at all. Sends a signed link and waits. Only the owner's explicit report resolves a day; a missing photo never does.",
	input: DayInput,
	annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
	action: "propose",
	async execute({ day }, ctx) {
		const handlers = {
			approved: async () => result({ dayStatus: "no_udhaar", day }),
			rejected: async (signal: { reason?: string }) => result({ dayStatus: "pending", day, rejected: true, reason: signal.reason ?? null }),
			expired: async () => result({ dayStatus: "pending", day, expired: true }),
		};
		if (!ctx.wake) {
			const recorded = await ctx.door.run(ctx.tenant, "read_day", { day });
			if (recorded.status === "COMMITTED" && recorded.result.status !== "missing") return refusal("DAY_ALREADY_CONFIRMED", { day });
		}
		return proposeAndWait(ctx, "mark_no_udhaar", { day }, handlers);
	},
};
