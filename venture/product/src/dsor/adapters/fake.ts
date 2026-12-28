// The in-memory adapter, for tests and the local cost run. It keeps each company's records in its
// own bucket, keyed only by the scope the door passes, and behaves like native-neon under one
// contract suite (test/contract/). Not for customers: nothing survives the process.

import { monthAfter, monthBefore } from "../../opening-balances.ts";
import { rupees } from "../../money.ts";
import type { Role } from "../../tenant.ts";
import {
	TestHooks,
	type AuditRow,
	type ClaimInput,
	type ClaimRecord,
	type ClaimState,
	type LedgerAdapter,
	type Proposal,
	type ProposalStatus,
} from "../adapter.ts";
import type { ConfirmedEntryInput, DayCheck, DayStatus, Entry, Period, Statement, StatementDraftInput, StoredPhoto, TenantScope } from "../port.ts";

interface Company {
	members: Map<string, Role>;
	assignments: Map<string, { conversation: string; startedAt: number }>;
	photos: (StoredPhoto & { key: string; contentType: string; bytes: string })[];
	checks: Map<string, DayCheck>;
	days: Map<string, { status: DayStatus; key: string; entryIds: string[] }>;
	entries: (Entry & { key: string })[];
	accounts: Map<string, string>; // exact label -> account
	statements: Statement[];
	holds: { holdId: string; key: string }[];
	opening?: { month: string; key: string; balances: { account: string; label: string; amount: string }[] };
	periods: Map<string, Period & { key: string }>;
	claims: Map<string, { payloadHash: string; record?: ClaimRecord }>;
	proposals: Map<string, Proposal>;
	audit: AuditRow[];
}

const clone = <T>(value: T): T => structuredClone(value);

export function createFakeAdapter(): LedgerAdapter {
	const companies = new Map<string, Company>();
	const hooks = new TestHooks();
	let seq = 0;

	const company = (scope: TenantScope | string): Company => {
		const id = typeof scope === "string" ? scope : scope.companyId;
		let c = companies.get(id);
		if (!c) {
			c = {
				members: new Map(),
				assignments: new Map(),
				photos: [],
				checks: new Map(),
				days: new Map(),
				entries: [],
				accounts: new Map(),
				statements: [],
				holds: [],
				periods: new Map(),
				claims: new Map(),
				proposals: new Map(),
				audit: [],
			};
			companies.set(id, c);
		}
		return c;
	};

	const accountFor = (c: Company, entry: Pick<ConfirmedEntryInput, "account" | "label">): string => {
		if (entry.account) {
			if (!c.accounts.has(entry.label)) c.accounts.set(entry.label, entry.account);
			return entry.account;
		}
		const known = c.accounts.get(entry.label);
		if (known) return known;
		// A code somebody typed for another customer is never handed out again: that would join two people's udhaar.
		const used = new Set(c.accounts.values());
		let n = c.accounts.size + 1;
		while (used.has(`C${String(n).padStart(2, "0")}`)) n++;
		const next = `C${String(n).padStart(2, "0")}`;
		c.accounts.set(entry.label, next);
		return next;
	};

	const adapter: LedgerAdapter = {
		name: "fake",

		async membership(scope, userId) {
			return company(scope).members.get(userId) ?? null;
		},

		async openAssignment(scope, input, key) {
			const c = company(scope);
			if (c.assignments.has(key)) return { created: false };
			c.assignments.set(key, { ...input });
			return { created: true };
		},

		async storePagePhoto(scope, input, key) {
			return hooks.around("store_page_photo", async () => {
				const c = company(scope);
				const existing = c.photos.find((p) => p.key === key || p.sha256 === input.sha256);
				if (existing) return { photoRef: existing.photoRef, created: false };
				const photoRef = `org:${scope.companyId}:pages/${input.day}/${input.sha256}`;
				c.photos.push({ ...input, photoRef, key });
				return { photoRef, created: true };
			});
		},

		async findPhotos(scope, day) {
			return company(scope)
				.photos.filter((p) => p.day === day)
				.map(({ photoRef, sha256, day: d }) => ({ photoRef, sha256, day: d }));
		},

		async saveDayCheck(scope, check) {
			company(scope).checks.set(check.day, clone(check));
		},

		async readDayCheck(scope, day) {
			const check = company(scope).checks.get(day);
			return check ? clone(check) : null;
		},

		async readMonth(scope, month) {
			const c = company(scope);
			const days: Record<string, DayStatus> = {};
			for (const [day, d] of [...c.days].sort(([a], [b]) => a.localeCompare(b))) if (day.startsWith(`${month}-`)) days[day] = d.status;
			const entries = c.entries.filter((e) => e.day.startsWith(`${month}-`)).map(({ key: _key, ...e }) => clone(e));
			return { days, entries };
		},

		async postConfirmedDay(scope, input, key) {
			return hooks.around("post_confirmed_day", async () => {
				const c = company(scope);
				const prior = c.days.get(input.day);
				if (prior && prior.key === key) return { posted: false, entryIds: [...prior.entryIds] };
				if (prior) throw new Error(`${input.day} is already confirmed`);
				for (const e of input.entries) if (rupees(e.amount.amount) <= 0n || e.amount.currency !== "PKR") throw new Error("amounts must be positive PKR");
				const entryIds: string[] = [];
				for (const e of input.entries) {
					const entryId = `e-${++seq}`;
					entryIds.push(entryId);
					c.entries.push({
						entryId,
						key,
						day: input.day,
						account: accountFor(c, e),
						label: e.label,
						amount: { amount: e.amount.amount, currency: "PKR" },
						direction: e.direction,
						...(e.collectedBy ? { collectedBy: e.collectedBy } : {}),
						...(e.sourceLine !== undefined ? { sourceLine: e.sourceLine } : {}),
					});
				}
				c.days.set(input.day, { status: "confirmed", key, entryIds });
				return { posted: true, entryIds };
			});
		},

		async markNoUdhaar(scope, input, key) {
			return hooks.around("mark_no_udhaar", async () => {
				const c = company(scope);
				const prior = c.days.get(input.day);
				if (prior && prior.key === key) return { marked: false };
				if (prior) throw new Error(`${input.day} is already resolved`);
				c.days.set(input.day, { status: "no_udhaar", key, entryIds: [] });
				return { marked: true };
			});
		},

		async saveStatementDraft(scope, draft: StatementDraftInput) {
			const c = company(scope);
			const statementId = `st-${draft.month}-${draft.account}`;
			const version = c.statements.filter((s) => s.statementId === statementId).length + 1;
			const statement: Statement = {
				month: draft.month,
				account: draft.account,
				label: draft.label,
				opening: draft.opening,
				credits: draft.credits,
				payments: draft.payments,
				closing: draft.closing,
				entryIds: [...draft.entryIds],
				statementId,
				version,
				status: "draft",
			};
			c.statements.push(statement);
			return clone(statement);
		},

		async listStatements(scope, month) {
			return company(scope)
				.statements.filter((s) => s.month === month)
				.sort((a, b) => a.statementId.localeCompare(b.statementId) || a.version - b.version)
				.map(clone);
		},

		async setStatementStatus(scope, input, key) {
			return hooks.around("set_statement_status", async () => {
				const c = company(scope);
				const index = c.statements.findIndex((s) => s.statementId === input.statementId && s.version === input.version);
				const current = c.statements[index];
				if (!current) throw new Error("no such statement version");
				if (current.status === input.status && current.decisionId === input.decisionId) return { changed: false };
				if (current.status !== "draft") throw new Error(`statement version is already ${current.status}`);
				void key;
				c.statements[index] = { ...current, status: input.status, decisionId: input.decisionId, ...(input.reason ? { reason: input.reason } : {}) };
				return { changed: true };
			});
		},

		async recordHold(scope, _input, key) {
			return hooks.around("record_hold", async () => {
				const c = company(scope);
				const existing = c.holds.find((h) => h.key === key);
				if (existing) return { holdId: existing.holdId };
				const holdId = `hold-${++seq}`;
				c.holds.push({ holdId, key });
				return { holdId };
			});
		},

		async closeMonth(scope, input, key) {
			return hooks.around("close_month", async () => {
				const c = company(scope);
				const prior = c.periods.get(input.month);
				if (prior && prior.key === key) return { closed: false };
				if (prior) throw new Error(`${input.month} is already closed`);
				c.periods.set(input.month, { month: input.month, status: "closed", totals: { ...input.totals }, key });
				return { closed: true };
			});
		},

		async openingFor(scope, month) {
			const c = company(scope);
			const last = [...c.periods.keys()].filter((m) => m < month).sort().at(-1);
			const openMonths = [...[...c.days.keys()].map((d) => d.slice(0, 7)), ...(c.opening ? [c.opening.month] : [])].filter((m) => m < month && (!last || m > last)).sort();
			if (openMonths[0]) return { state: "earlier_month_open", month: openMonths[0] };
			if (!last) return { state: "known", balances: c.opening?.month === month ? clone(c.opening.balances) : [] };
			if (last !== monthBefore(month)) return { state: "earlier_month_open", month: monthAfter(last) };
			const label = (account: string) => c.statements.filter((s) => s.month === last && s.account === account).at(-1)?.label ?? account;
			return { state: "known", balances: Object.entries(c.periods.get(last)!.totals).map(([account, amount]) => ({ account, label: label(account), amount })) };
		},

		async importOpening(scope, input, key) {
			return hooks.around("import_opening", async () => {
				const c = company(scope);
				if (c.opening?.key === key) return { imported: false, customers: c.opening.balances.length };
				if (c.opening) throw new Error("opening balances were already brought in");
				c.opening = { month: input.month, key, balances: input.balances.map((b) => ({ account: accountFor(c, { account: null, label: b.label }), label: b.label, amount: b.amount })) };
				return { imported: true, customers: input.balances.length };
			});
		},

		async readPeriod(scope, month) {
			const p = company(scope).periods.get(month);
			return p ? { month: p.month, status: p.status, totals: { ...p.totals } } : null;
		},

		// The door's control plane.
		async claim(scope, input: ClaimInput): Promise<ClaimState> {
			const c = company(scope);
			const id = `${input.principalId}|${input.operation}|${input.key}`;
			const existing = c.claims.get(id);
			if (!existing) {
				c.claims.set(id, { payloadHash: input.payloadHash });
				return { state: "claimed" };
			}
			if (existing.payloadHash !== input.payloadHash) return { state: "conflict" };
			return existing.record ? { state: "done", record: clone(existing.record) } : { state: "in_flight" };
		},

		async finishClaim(scope, input, record) {
			const c = company(scope);
			const id = `${input.principalId}|${input.operation}|${input.key}`;
			c.claims.set(id, { payloadHash: input.payloadHash, record: clone(record) });
		},

		async appendAudit(scope, row) {
			company(scope).audit.push(clone({ ...row, seq: ++seq }));
		},

		async createProposal(scope, input) {
			const proposal: Proposal = { ...clone(input), proposalId: crypto.randomUUID(), status: "pending" };
			company(scope).proposals.set(proposal.proposalId, proposal);
			return clone(proposal);
		},

		async getProposal(scope, proposalId) {
			const p = company(scope).proposals.get(proposalId);
			return p ? clone(p) : null;
		},

		async transitionProposal(scope, proposalId, from: ProposalStatus, to: ProposalStatus, by) {
			const c = company(scope);
			const p = c.proposals.get(proposalId);
			if (!p || p.status !== from) return false;
			c.proposals.set(proposalId, { ...p, status: to, decidedBy: by.by, ...(by.reason ? { reason: by.reason } : {}) });
			return true;
		},

		async findOpenProposal(scope, operation, exclusiveOver) {
			for (const p of company(scope).proposals.values()) {
				if (p.operation === operation && p.exclusiveOver === exclusiveOver && ["pending", "approved", "executing", "outcome_unknown"].includes(p.status)) return clone(p);
			}
			return null;
		},

		admin: {
			async migrate() {},
			async addMembership(companyId, userId, role) {
				company(companyId).members.set(userId, role);
			},
			async setRole(companyId, userId, role) {
				company(companyId).members.set(userId, role);
			},
			async removeMembership(companyId, userId) {
				company(companyId).members.delete(userId);
			},
			async audit(companyId) {
				return company(companyId).audit.map(clone);
			},
			async entryCount(companyId) {
				return company(companyId).entries.length;
			},
			async tryRewriteAudit() {
				// The fake has no update or delete path for audit rows at all: the same promise as the database.
				throw new Error("audit is append-only: the fake adapter has no way to update or delete a row");
			},
			async resolveRestOfMonth(companyId, month, except) {
				const c = company(companyId);
				const [y, m] = month.split("-").map(Number) as [number, number];
				const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
				for (let d = 1; d <= last; d++) {
					const day = `${month}-${String(d).padStart(2, "0")}`;
					if (!except.includes(day) && !c.days.has(day)) c.days.set(day, { status: "no_udhaar", key: `seed-${day}`, entryIds: [] });
				}
			},
			async tamperStatementClosing(companyId, statementId, closing) {
				const c = company(companyId);
				c.statements = c.statements.map((s) => (s.statementId === statementId ? { ...s, closing } : s));
			},
			async rawCountAs() {
				throw new Error("the fake adapter has no raw query path");
			},
			async rawInsertEntryAs() {
				throw new Error("the fake adapter has no raw query path");
			},
			failNext: (operation, error) => hooks.failNext(operation, error),
			crashAfterNext: (operation, hang) => hooks.crashAfterNext(operation, hang),
			calls: (operation) => hooks.calls(operation),
		},
	};

	return adapter;
}
