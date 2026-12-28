// Half-finished reviews (step 22): one store per person per company, named only from the verified
// sign-in. In the Worker it is a Durable Object (drafts-object.ts); in tests, memory. A draft is
// never a record: nothing reaches the books until the day is sent for approval and approved.
import type { ReviewDraft } from "./review.ts";

export interface DraftStore {
	get(day: string): Promise<ReviewDraft | null>;
	put(day: string, draft: ReviewDraft): Promise<void>;
	remove(day: string): Promise<void>;
}

/** Opens the drafts of exactly one signed-in person. The argument is the resolved tenant, never input. */
export type OpenDrafts = (who: { companyId: string; userId: string }) => DraftStore;

export function draftsName(who: { companyId: string; userId: string }): string {
	// A colon inside an ID could make two people's names collide.
	if (!/^[A-Za-z0-9_-]{1,64}$/.test(who.companyId) || !/^[A-Za-z0-9_-]{1,64}$/.test(who.userId)) throw new Error("invalid company or user");
	return `org:${who.companyId}:user:${who.userId}`;
}

export function memoryDrafts(): OpenDrafts {
	const all = new Map<string, Map<string, ReviewDraft>>();
	return (who) => {
		const name = draftsName(who);
		const mine = all.get(name) ?? new Map<string, ReviewDraft>();
		all.set(name, mine);
		return {
			get: async (day) => structuredClone(mine.get(day) ?? null),
			put: async (day, draft) => void mine.set(day, structuredClone(draft)),
			remove: async (day) => void mine.delete(day),
		};
	};
}
