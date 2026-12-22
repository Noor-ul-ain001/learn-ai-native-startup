// The case file (the book's SSoR, State System of Record), a small version of the core rules of the
// SSoR design (github.com/panaversity/ssor, idea stage: no spec or package to depend on):
// - one matter per business case (for Ledger Desk, one shop's month: `company:<id>:close:<yyyy-mm>`);
// - append-only records: an episode (something that happened), a claim (where things stand) or a
//   decision (what the worker decided, written BEFORE it acts, with the KSoR versions it relied on);
// - two times on each: when it was true (validAt) and when we recorded it (recordedAt, the server's);
// - an origin the SERVER assigns from the source, never the writer: observed, confirmed, reported, inferred;
// - corrections are new records that supersede old ones; nothing is ever edited;
// - DSoR evidence is referenced by its ID (decision, proposal, entry), never retyped.
// The case file records; it never authorizes a DSoR action (the door does that).
import type { Role } from "../tenant.ts";

export type Origin = "observed" | "confirmed" | "reported" | "inferred";

/** Who or what a record came from. The server turns this into the origin. */
export type Source =
	| { readonly kind: "system"; readonly system: string } // the authority for the fact: the door, the Workflow, the payments provider
	| { readonly kind: "person"; readonly userId: string; readonly role: Role | null } // the owner confirms; anyone else reports
	| { readonly kind: "message"; readonly channel: string } // an email or chat message: reported
	| { readonly kind: "model"; readonly model: string }; // a model's reading or guess: inferred

export function originOf(source: Source): Origin {
	switch (source.kind) {
		case "system":
			return "observed";
		case "person":
			return source.role === "shop_owner" ? "confirmed" : "reported";
		case "message":
			return "reported";
		case "model":
			return "inferred";
	}
}

export type RecordKind = "episode" | "claim" | "decision";

export interface CaseRecordInput {
	readonly kind: RecordKind;
	readonly summary: string;
	/** When it was true (or happened), in ms. */
	readonly validAt: number;
	readonly source: Source;
	readonly data?: Record<string, unknown>;
	/** DSoR IDs (decision, proposal, entry, statement): referenced, never copied. */
	readonly evidence?: readonly string[];
	/** For decisions: the KSoR documents and versions relied on, as `rules/NN-….md@<version>`. */
	readonly ksor?: readonly string[];
	readonly supersedes?: string;
	/** Makes a repeated append (a retried step) one record. */
	readonly idempotencyKey?: string;
}

export interface CaseRecord {
	readonly recordId: string;
	readonly matterId: string;
	readonly companyId: string;
	readonly seq: number;
	readonly kind: RecordKind;
	readonly summary: string;
	readonly origin: Origin;
	readonly source: Source;
	readonly validAt: number;
	readonly recordedAt: number;
	readonly data?: Record<string, unknown>;
	readonly evidence?: readonly string[];
	readonly ksor?: readonly string[];
	readonly supersedes?: string;
}

export interface Matter {
	readonly matterId: string;
	readonly companyId: string;
	readonly kind: string;
	readonly period: string;
	readonly openedAt: number;
}

export interface OutboxEvent {
	readonly eventId: string;
	readonly type: string;
	readonly payload: Record<string, unknown>;
}

export interface PendingOutboxEvent extends OutboxEvent {
	readonly companyId: string;
	readonly createdAt: number;
}

/** Storage behind the case file: in memory for tests, Neon (forced RLS) for the product. */
export interface CaseStore {
	openMatter(companyId: string, matter: Matter): Promise<{ created: boolean }>;
	getMatter(companyId: string, matterId: string): Promise<Matter | null>;
	/**
	 * One transaction: the inbox claim (if given), the record and its outbox events, or none of them.
	 * A repeated idempotency key or an already-accepted inbox event returns the earlier record and writes nothing.
	 */
	append(
		companyId: string,
		record: Omit<CaseRecord, "seq">,
		options: { idempotencyKey?: string; outbox?: readonly OutboxEvent[]; accept?: { eventId: string; consumer: string } },
	): Promise<{ record: CaseRecord | null; created: boolean; duplicate: boolean }>;
	records(companyId: string, matterId: string): Promise<CaseRecord[]>;
	/** True if this consumer already handled the event. */
	wasAccepted(companyId: string, eventId: string, consumer: string): Promise<boolean>;
	/** Marks the event handled by this consumer; false if it already was. */
	acceptOnce(companyId: string, eventId: string, consumer: string, at: number): Promise<boolean>;
	/** The system relay's read: unsent events, or events sent before `sentBefore` (a sweep re-sends them). */
	pendingOutbox(sentBefore: number, limit: number): Promise<PendingOutboxEvent[]>;
	markSent(companyId: string, eventIds: readonly string[], at: number): Promise<void>;
	/** Test only: tries to edit a record, which the store must refuse. */
	tryRewrite(companyId: string, recordId: string): Promise<void>;
}

export class CaseFileError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "CaseFileError";
	}
}

const KSOR_CITATION = /^rules\/\d\d-[a-z0-9-]+\.md@\S+$/;

/** The rules every writer goes through; the store only keeps what passes. */
export class CaseFile {
	constructor(
		readonly store: CaseStore,
		private readonly now: () => number,
	) {}

	async open(companyId: string, matterId: string, kind: string, period: string): Promise<{ created: boolean }> {
		// Tenant check on the process ID: a matter's ID carries its company, and must be this company's.
		if (!matterId.startsWith(`company:${companyId}:`)) throw new CaseFileError("the matter belongs to another company");
		return this.store.openMatter(companyId, { matterId, companyId, kind, period, openedAt: this.now() });
	}

	async append(companyId: string, matterId: string, input: CaseRecordInput, outbox: readonly OutboxEvent[] = []): Promise<CaseRecord> {
		const result = await this.#write(companyId, matterId, input, { outbox });
		return result.record!;
	}

	/** Accepts an outside event once: the inbox claim, the record and its outbox events in one transaction. */
	async appendOnce(
		companyId: string,
		matterId: string,
		accept: { eventId: string; consumer: string },
		input: CaseRecordInput,
		outbox: readonly OutboxEvent[] = [],
	): Promise<{ record: CaseRecord | null; duplicate: boolean }> {
		const result = await this.#write(companyId, matterId, input, { outbox, accept });
		return { record: result.record, duplicate: result.duplicate };
	}

	records(companyId: string, matterId: string): Promise<CaseRecord[]> {
		return this.store.records(companyId, matterId);
	}

	async #write(
		companyId: string,
		matterId: string,
		input: CaseRecordInput,
		options: { outbox: readonly OutboxEvent[]; accept?: { eventId: string; consumer: string } },
	) {
		if ("origin" in (input as object)) throw new CaseFileError("the origin is assigned by the server, never by the writer");
		if (!matterId.startsWith(`company:${companyId}:`)) throw new CaseFileError("the matter belongs to another company");
		const matter = await this.store.getMatter(companyId, matterId);
		if (!matter) throw new CaseFileError("no such matter");
		if (!input.summary.trim()) throw new CaseFileError("a record needs a summary");
		if (!Number.isFinite(input.validAt)) throw new CaseFileError("a record needs the time it was true");
		const recordedAt = this.now();
		if (input.validAt > recordedAt + 5 * 60_000) throw new CaseFileError("a record cannot be true in the future");
		if (input.kind === "decision") {
			if (!input.ksor || input.ksor.length === 0) throw new CaseFileError("a decision must name the KSoR documents and versions it relied on");
			for (const k of input.ksor) if (!KSOR_CITATION.test(k)) throw new CaseFileError(`not a KSoR citation: ${k}`);
		}
		if (input.supersedes) {
			const existing = await this.store.records(companyId, matterId);
			if (!existing.some((r) => r.recordId === input.supersedes)) throw new CaseFileError("can only supersede a record of this matter");
			if (existing.some((r) => r.supersedes === input.supersedes)) throw new CaseFileError("that record is already superseded; supersede the newer one");
		}
		const record: Omit<CaseRecord, "seq"> = {
			recordId: crypto.randomUUID(),
			matterId,
			companyId,
			kind: input.kind,
			summary: input.summary,
			origin: originOf(input.source),
			source: input.source,
			validAt: input.validAt,
			recordedAt,
			...(input.data ? { data: input.data } : {}),
			...(input.evidence ? { evidence: [...input.evidence] } : {}),
			...(input.ksor ? { ksor: [...input.ksor] } : {}),
			...(input.supersedes ? { supersedes: input.supersedes } : {}),
		};
		return this.store.append(companyId, record, {
			...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
			outbox: options.outbox,
			...(options.accept ? { accept: options.accept } : {}),
		});
	}
}

export interface CaseView {
	/** Records not superseded by a later one, in order. */
	readonly live: CaseRecord[];
	/** The latest live observed claim's `data.state`. */
	readonly state: string | undefined;
	/** What the matter waits on, from the latest live claim. */
	readonly waitingOn: { kind: string; proposalId?: string; [k: string]: unknown } | undefined;
}

/** Where a matter stands, from its records alone: what a new worker with no chat history reads. */
export function currentView(records: readonly CaseRecord[]): CaseView {
	const superseded = new Set(records.flatMap((r) => (r.supersedes ? [r.supersedes] : [])));
	const live = [...records].sort((a, b) => a.seq - b.seq).filter((r) => !superseded.has(r.recordId));
	// Where the matter stands comes only from what a system observed (the Workflow, the door). A
	// reported or inferred claim (an email, a message, a model's reading) is kept and shown as what
	// it is, but never moves the matter's state: text is data, not an instruction.
	const claim = [...live].reverse().find((r) => r.kind === "claim" && r.origin === "observed" && typeof r.data?.state === "string");
	return {
		live,
		state: claim?.data?.state as string | undefined,
		waitingOn: claim?.data?.waitingOn as CaseView["waitingOn"],
	};
}

/** The case store in memory, for tests and the hermetic test runtime. Each company sees only its own rows. */
export function memoryCaseStore(): CaseStore {
	const matters = new Map<string, Matter>();
	const records: CaseRecord[] = [];
	const keys = new Map<string, string>();
	const inbox = new Set<string>();
	const outbox: (PendingOutboxEvent & { sentAt: number | null })[] = [];
	let seq = 0;
	const mk = (c: string, id: string) => `${c}\u0000${id}`;
	return {
		async openMatter(companyId, matter) {
			const k = mk(companyId, matter.matterId);
			if (matters.has(k)) return { created: false };
			matters.set(k, structuredClone(matter));
			return { created: true };
		},
		async getMatter(companyId, matterId) {
			return structuredClone(matters.get(mk(companyId, matterId)) ?? null);
		},
		async append(companyId, record, options) {
			if (record.companyId !== companyId) throw new CaseFileError("the record belongs to another company");
			const idem = options.idempotencyKey ? mk(companyId, `${record.matterId}\u0000${options.idempotencyKey}`) : undefined;
			if (idem && keys.has(idem)) {
				const earlier = records.find((r) => r.recordId === keys.get(idem))!;
				return { record: structuredClone(earlier), created: false, duplicate: false };
			}
			if (options.accept) {
				const ik = mk(companyId, `${options.accept.consumer}\u0000${options.accept.eventId}`);
				if (inbox.has(ik)) return { record: null, created: false, duplicate: true };
				inbox.add(ik);
			}
			const full: CaseRecord = { ...structuredClone(record), seq: ++seq };
			records.push(full);
			if (idem) keys.set(idem, full.recordId);
			for (const e of options.outbox ?? []) outbox.push({ ...structuredClone(e), companyId, createdAt: record.recordedAt, sentAt: null });
			return { record: structuredClone(full), created: true, duplicate: false };
		},
		async records(companyId, matterId) {
			return structuredClone(records.filter((r) => r.companyId === companyId && r.matterId === matterId));
		},
		async wasAccepted(companyId, eventId, consumer) {
			return inbox.has(mk(companyId, `${consumer}\u0000${eventId}`));
		},
		async acceptOnce(companyId, eventId, consumer) {
			const ik = mk(companyId, `${consumer}\u0000${eventId}`);
			if (inbox.has(ik)) return false;
			inbox.add(ik);
			return true;
		},
		async pendingOutbox(sentBefore, limit) {
			return structuredClone(
				outbox
					.filter((e) => e.sentAt === null || e.sentAt < sentBefore)
					.slice(0, limit)
					.map(({ sentAt: _s, ...e }) => e),
			);
		},
		async markSent(companyId, eventIds, at) {
			for (const e of outbox) if (e.companyId === companyId && eventIds.includes(e.eventId)) e.sentAt = at;
		},
		async tryRewrite() {
			throw new CaseFileError("the case file is append-only");
		},
	};
}
