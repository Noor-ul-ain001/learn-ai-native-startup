// The outbox's other half (book lesson 34.5): a relay sends events written with their change to a
// Queue (at least once: a sweep re-sends anything not confirmed), and a consumer handles each event
// once by its ID. Delivery happens before the event is marked handled, with the event's ID as its
// idempotency key, so a crash in between re-delivers to a sender that recognises the key.
import type { CaseStore, PendingOutboxEvent } from "../ssor/case-file.ts";

export interface QueueLike {
	send(message: PendingOutboxEvent): Promise<void>;
}

/** Sends unsent events, and events sent more than `resendAfterMs` ago that may have been lost. */
export async function relayOutbox(store: CaseStore, queue: QueueLike, now: number, resendAfterMs: number, limit = 100): Promise<number> {
	const pending = await store.pendingOutbox(now - resendAfterMs, limit);
	for (const event of pending) {
		await queue.send(event);
		await store.markSent(event.companyId, [event.eventId], now);
	}
	return pending.length;
}

export type Deliver = (event: PendingOutboxEvent) => Promise<void>;

/** Handles one queue message once. Returns what happened, for the consumer's ack and logs. */
export async function consumeOutboxEvent(deps: { store: CaseStore; deliver: Deliver; now: () => number }, message: PendingOutboxEvent): Promise<"handled" | "duplicate"> {
	const consumer = "outbox-consumer";
	if (await deps.store.wasAccepted(message.companyId, message.eventId, consumer)) return "duplicate";
	await deps.deliver(message);
	const first = await deps.store.acceptOnce(message.companyId, message.eventId, consumer, deps.now());
	return first ? "handled" : "duplicate";
}
