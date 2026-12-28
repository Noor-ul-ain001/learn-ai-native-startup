// MCP Events (step 23, `io.modelcontextprotocol/events`, in Beta): two short notices about a month-end
// close, by poll. An event is written with the case record that caused it (the outbox), goes through
// the Queue, and lands once in its own company's feed. It says that something waits, never what is in
// a record: no customer, no amount, no question text.
import type { TenantDb } from "../platform/tenant-db.ts";
import { tenantTablesSql } from "../platform/tenant-db.ts";

export const EVENTS_EXTENSION = "io.modelcontextprotocol/events";

export const EVENT_TYPES = {
	"close.waiting_for_you": "The month-end close has stopped until a person resolves days or approves statements.",
	"close.ready_to_approve": "Every statement is approved and the month's close itself waits for a person's approval.",
} as const;
export type EventName = keyof typeof EVENT_TYPES;
export const isEventName = (name: string): name is EventName => Object.hasOwn(EVENT_TYPES, name);

export interface FeedEvent {
	readonly seq: number;
	readonly eventId: string;
	readonly name: EventName;
	readonly at: number;
	readonly data: { readonly month: string; readonly waitingFor: "days" | "statements" | "close" };
}

export interface EventFeed {
	append(companyId: string, event: Omit<FeedEvent, "seq">): Promise<void>;
	/** Events after a position, oldest first, for one company. */
	read(companyId: string, name: EventName, after: number, limit: number): Promise<FeedEvent[]>;
	/** The company's newest position: where a new subscription starts. */
	latest(companyId: string): Promise<number>;
}

export const eventFeedSql = tenantTablesSql(
	`create table if not exists mcp_events (seq bigserial primary key, company_id text not null, event_id text not null, name text not null, at bigint not null, data jsonb not null, unique (company_id, event_id));`,
	{ mcp_events: "select, insert" },
);

export function neonEventFeed(db: TenantDb): EventFeed {
	return {
		append: (companyId, e) =>
			db.in(companyId, async (q) => void (await q("insert into mcp_events (company_id, event_id, name, at, data) values ($1, $2, $3, $4, $5::jsonb) on conflict do nothing", [companyId, e.eventId, e.name, e.at, JSON.stringify(e.data)]))),
		read: (companyId, name, after, limit) =>
			db.in(companyId, async (q) => {
				const { rows } = await q("select * from mcp_events where name = $1 and seq > $2 order by seq limit $3", [name, after, limit]);
				return rows.map((r) => ({ seq: Number(r.seq), eventId: String(r.event_id), name: r.name as EventName, at: Number(r.at), data: r.data as FeedEvent["data"] }));
			}),
		latest: (companyId) => db.in(companyId, async (q) => Number((await q("select coalesce(max(seq), 0) as n from mcp_events")).rows[0]!.n)),
	};
}

export function memoryEventFeed(): EventFeed {
	const rows: (FeedEvent & { companyId: string })[] = [];
	return {
		async append(companyId, e) {
			if (rows.some((r) => r.companyId === companyId && r.eventId === e.eventId)) return;
			rows.push({ ...structuredClone(e), companyId, seq: rows.length + 1 });
		},
		read: async (companyId, name, after, limit) => rows.filter((r) => r.companyId === companyId && r.name === name && r.seq > after).slice(0, limit).map(({ companyId: _c, ...e }) => structuredClone(e)),
		latest: async (companyId) => Math.max(0, ...rows.filter((r) => r.companyId === companyId).map((r) => r.seq)),
	};
}

/** The Queue consumer's part: an outbox event of a known type goes to its own company's feed, by allow-list. */
export async function deliverToFeed(feed: EventFeed, event: { companyId: string; eventId: string; type: string; payload: Record<string, unknown>; createdAt: number }): Promise<boolean> {
	if (!isEventName(event.type)) return false;
	const { month, waitingFor } = event.payload;
	if (typeof month !== "string" || !/^\d{4}-\d{2}$/.test(month) || (waitingFor !== "days" && waitingFor !== "statements" && waitingFor !== "close")) return false;
	await feed.append(event.companyId, { eventId: event.eventId, name: event.type, at: event.createdAt, data: { month, waitingFor } });
	return true;
}
