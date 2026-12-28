// One person's half-finished reviews, in their own Durable Object `org:<orgId>:user:<userId>`.
import { DurableObject } from "cloudflare:workers";
import { draftsName, type OpenDrafts } from "./drafts.ts";
import type { ReviewDraft } from "./review.ts";

/** A draft nobody came back to is deleted after this long. */
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;

export class ReviewDrafts extends DurableObject<Env> {
	async read(day: string): Promise<ReviewDraft | null> {
		return (await this.ctx.storage.get<ReviewDraft>(`day:${day}`)) ?? null;
	}
	async write(day: string, draft: ReviewDraft): Promise<void> {
		await this.ctx.storage.put(`day:${day}`, draft);
		await this.ctx.storage.setAlarm(Date.now() + KEEP_MS);
	}
	async discard(day: string): Promise<void> {
		await this.ctx.storage.delete(`day:${day}`);
	}
	/** Deletes everything this person left (also used by company deletion, step 30). */
	async erase(): Promise<void> {
		await this.ctx.storage.deleteAlarm();
		await this.ctx.storage.deleteAll();
	}
	override async alarm(): Promise<void> {
		await this.ctx.storage.deleteAll();
	}
}

export function objectDrafts(ns: DurableObjectNamespace<ReviewDrafts>): OpenDrafts {
	return (who) => {
		const stub = ns.get(ns.idFromName(draftsName(who)));
		return {
			get: async (day) => (await stub.read(day)) as ReviewDraft | null,
			put: (day, draft) => stub.write(day, draft),
			remove: (day) => stub.discard(day),
		};
	};
}
