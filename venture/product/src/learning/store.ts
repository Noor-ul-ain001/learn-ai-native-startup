// Experience, candidates, releases and memory (steps 43 and 44), one shop at a time. A dream writes only
// candidates. Only a person's approval makes a release, and a release never changes once made.
import type { DayCheck } from "../dsor/port.ts";
import { sha256Hex } from "../crypto.ts";
import { pkr } from "../money.ts";
import { pageJob, type Settled, type UsageLog } from "../platform/usage.ts";
import { fixedFormats } from "../privacy/rules.ts";
import { tenantTablesSql, type TenantDb } from "../platform/tenant-db.ts";
import { dream, gate, KINDS, type Experience, type Gate, type Kind, type LineResult } from "./lessons.ts";

/** The co-founder's defaults, waiting for the founder. */
export const LEARNING = { canaryShare: 0.1, dreamsPerMonth: 5, emptyDreamsBeforeStop: 3, canaryPages: 5, worseBy: 0.1 } as const;

export const learningSql = tenantTablesSql(
	`create table if not exists experience (company_id text not null, experience_id text not null, job text not null, correlation_id text not null, at bigint not null, read_at bigint not null, lines jsonb not null, corrected int not null, cost_usd numeric(14,8), release_id int, primary key (company_id, experience_id));
create table if not exists dreams (company_id text not null, dream_id text not null, at bigint not null, pages int not null, passed int not null, primary key (company_id, dream_id));
create table if not exists candidates (company_id text not null, candidate_id text not null, kind text not null, evidence jsonb not null, gate jsonb not null, state text not null check (state in ('gated','rejected','approved')), at bigint not null, decided_by text, decided_at bigint, primary key (company_id, candidate_id));
create table if not exists releases (company_id text not null, release_id int not null, manifest jsonb not null, sha256 text not null, made_at bigint not null, primary key (company_id, release_id));
create table if not exists release_state (company_id text primary key, current_id int, canary_id int, changed_at bigint not null, why text not null);`,
	{ experience: "select, insert", dreams: "select, insert", candidates: "select, insert, update", releases: "select, insert", release_state: "select, insert, update" },
);

export interface Manifest { readonly lessons: { kind: Kind; candidate: string }[]; readonly approvedBy: string; readonly replaces: number | null }
/** The privacy check before a promotion (step 44): only fixed lessons and IDs, no personal detail, unchanged since it was made. */
export async function releaseIsClean(manifest: Manifest, sha256: string): Promise<boolean> {
	const only = (o: object, ...keys: string[]) => Object.keys(o).sort().join() === keys.sort().join();
	if (!only(manifest, "lessons", "approvedBy", "replaces")) return false;
	if (!manifest.lessons.every((l) => only(l, "kind", "candidate") && Object.hasOwn(KINDS, l.kind) && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(l.candidate))) return false;
	if ([manifest.approvedBy, ...manifest.lessons.map((l) => KINDS[l.kind].hint)].some((t) => fixedFormats(t).length)) return false;
	// The database may give the keys back in another order, so the text is made again in ours.
	return sha256 === (await sha256Hex(JSON.stringify({ lessons: manifest.lessons.map(({ kind, candidate }) => ({ kind, candidate })), approvedBy: manifest.approvedBy, replaces: manifest.replaces })));
}
export interface Learning {
	record(companyId: string, page: { proposalId: string; job: string; correlationId: string; at: number; readAt: number; lines: LineResult[]; costUsd: number | null }): Promise<void>;
	/** Reads this shop's pages, proposes, gates. Refuses when the shop's learning budget is spent. */
	dream(companyId: string, at: number): Promise<{ status: "dreamed" | "stopped"; why?: string; passed: number }>;
	candidates(companyId: string): Promise<{ id: string; kind: Kind; state: string; gate: Gate; evidence: string[]; hint: string }[]>;
	/** A person's yes or no. A yes makes a new release and starts it as a canary. */
	decide(companyId: string, candidateId: string, yes: boolean, by: string, at: number): Promise<{ releaseId: number } | null>;
	/** The hints for one page of this shop: the canary's for about one page in ten, otherwise the current release's. */
	hintsFor(companyId: string, job: string): Promise<{ releaseId: number | null; hints: string[] }>;
	/** Checks the canary for personal details, compares it with the current release, and promotes or rolls it back. */
	settleCanary(companyId: string, at: number): Promise<"none" | "waiting" | "promoted" | "rolled_back">;
	rollBack(companyId: string, at: number): Promise<number | null>;
	report(companyId: string): Promise<{ release: number | null; pages: number; acceptedAsRead: number; costUsd: number | null }[]>;
}

const readable = (amount: string | null): string | null => {
	try {
		return amount === null ? null : pkr(amount).amount;
	} catch {
		return null;
	}
};
/** What was read against what a person confirmed, line by line. No names: only amounts and direction. */
export function compare(check: DayCheck | null, entries: readonly { sourceLine?: number; amount: { amount: string }; direction: string }[]): LineResult[] {
	if (!check || check.status === "failed") return [];
	return check.lines.flatMap((l) => {
		const e = entries.find((x) => x.sourceLine === l.line);
		if (!e) return [];
		return [
			{ field: "direction" as const, read: l.direction ?? null, confirmed: e.direction },
			{ field: "amount" as const, read: readable(l.amount), confirmed: pkr(e.amount.amount).amount },
		];
	});
}

/** Keeps a finished page as experience, beside the usage rows. */
export function settledToExperience(learning: Learning, usage: UsageLog, now: () => number): (e: Settled) => Promise<void> {
	return async (e) => {
		if (e.operation !== "post_confirmed_day" || e.decision !== "carried_out") return;
		const { day, entries } = e.payload as { day: string; entries: Parameters<typeof compare>[1] };
		const lines = compare(await e.dayCheck(day), entries);
		const job = pageJob(day);
		const reads = (await usage.forJob(e.companyId, job)).filter((r) => r.kind === "page_read");
		// No reading, no lesson. A cost the provider didn't report stays unknown.
		if (!lines.length || !reads.length) return;
		const costs = reads.map((r) => r.costUsd);
		await learning.record(e.companyId, { proposalId: e.proposalId, job, correlationId: reads[0]!.correlationId, at: now(), readAt: reads.at(-1)!.at, lines, costUsd: costs.includes(null) ? null : costs.reduce<number>((a, b) => a + b!, 0) });
	};
}

/** The same page always goes the same way, and one shop's choice says nothing about another's. */
export const inCanary = async (companyId: string, job: string, share: number = LEARNING.canaryShare) => Number.parseInt((await sha256Hex(`canary:${companyId}:${job}`)).slice(0, 8), 16) / 0xffffffff < share;

export function neonLearning(db: TenantDb): Learning {
	type Q = Parameters<Parameters<TenantDb["in"]>[1]>[0];
	const pages = async (q: Q): Promise<Experience[]> => (await q("select * from experience order by at desc limit 500")).rows.map((r) => ({ id: String(r.experience_id), job: String(r.job), lines: r.lines as LineResult[], costUsd: r.cost_usd == null ? null : Number(r.cost_usd) }));
	const state = async (q: Q) => {
		const r = (await q("select current_id, canary_id, changed_at from release_state")).rows[0];
		return { current: r?.current_id == null ? null : Number(r.current_id), canary: r?.canary_id == null ? null : Number(r.canary_id), since: Number(r?.changed_at ?? 0) };
	};
	const setState = (q: Q, companyId: string, current: number | null, canary: number | null, at: number, why: string) =>
		q("insert into release_state (company_id, current_id, canary_id, changed_at, why) values ($1,$2,$3,$4,$5) on conflict (company_id) do update set current_id = $2, canary_id = $3, changed_at = $4, why = $5", [companyId, current, canary, at, why]);
	const manifestOf = async (q: Q, id: number | null): Promise<Manifest | null> => (id === null ? null : ((await q("select manifest from releases where release_id = $1", [id])).rows[0]?.manifest as Manifest | undefined) ?? null);
	return {
		async record(companyId, p) {
			const id = (await sha256Hex(`${companyId}:${p.proposalId}`)).slice(0, 32);
			const { releaseId } = await this.hintsFor(companyId, p.job);
			await db.in(companyId, (q) =>
				q("insert into experience (company_id, experience_id, job, correlation_id, at, lines, corrected, cost_usd, release_id, read_at) values ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10) on conflict do nothing", [companyId, id, p.job, p.correlationId, p.at, JSON.stringify(p.lines), p.lines.filter((l) => l.read !== l.confirmed).length, p.costUsd, releaseId, p.readAt]),
			);
		},
		dream: (companyId, at) =>
			db.in(companyId, async (q) => {
				const past = (await q("select at, passed from dreams order by at desc")).rows.map((r) => ({ at: Number(r.at), passed: Number(r.passed) }));
				const month = new Date(at).toISOString().slice(0, 7);
				if (past.filter((d) => new Date(d.at).toISOString().startsWith(month)).length >= LEARNING.dreamsPerMonth) return { status: "stopped" as const, why: "this month's learning budget is spent", passed: 0 };
				if (past.length >= LEARNING.emptyDreamsBeforeStop && past.slice(0, LEARNING.emptyDreamsBeforeStop).every((d) => d.passed === 0)) return { status: "stopped" as const, why: "three dreams in a row found nothing", passed: 0 };
				const seen = await pages(q);
				let passed = 0;
				for (const proposal of dream(seen)) {
					const result = gate(proposal, seen);
					const known = (await q("select 1 from candidates where kind = $1 and state in ('gated','approved')", [proposal.kind])).rows.length > 0;
					if (known) continue;
					if (result.passed) passed++;
					await q("insert into candidates (company_id, candidate_id, kind, evidence, gate, state, at) values ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7)", [companyId, crypto.randomUUID(), proposal.kind, JSON.stringify(proposal.evidence), JSON.stringify(result), result.passed ? "gated" : "rejected", at]);
				}
				await q("insert into dreams (company_id, dream_id, at, pages, passed) values ($1,$2,$3,$4,$5)", [companyId, crypto.randomUUID(), at, seen.length, passed]);
				return { status: "dreamed" as const, passed };
			}),
		candidates: (companyId) => db.in(companyId, async (q) => (await q("select * from candidates order by at desc")).rows.map((r) => ({ id: String(r.candidate_id), kind: r.kind as Kind, state: String(r.state), gate: r.gate as Gate, evidence: r.evidence as string[], hint: KINDS[r.kind as Kind].hint }))),
		decide: (companyId, candidateId, yes, by, at) =>
			db.in(companyId, async (q) => {
				const c = (await q("select kind from candidates where candidate_id = $1 and state = 'gated' for update", [candidateId])).rows[0];
				if (!c) return null;
				await q("update candidates set state = $2, decided_by = $3, decided_at = $4 where candidate_id = $1", [candidateId, yes ? "approved" : "rejected", by, at]);
				if (!yes) return null;
				const s = await state(q);
				const manifest: Manifest = { lessons: [...((await manifestOf(q, s.current))?.lessons ?? []), { kind: c.kind as Kind, candidate: candidateId }], approvedBy: by, replaces: s.current };
				const body = JSON.stringify(manifest);
				const releaseId = Number((await q("insert into releases (company_id, release_id, manifest, sha256, made_at) select $1, coalesce(max(release_id), 0) + 1, $2::jsonb, $3, $4 from releases returning release_id", [companyId, body, await sha256Hex(body), at])).rows[0]!.release_id);
				await setState(q, companyId, s.current, releaseId, at, "a person approved a lesson");
				return { releaseId };
			}),
		hintsFor: (companyId, job) =>
			db.in(companyId, async (q) => {
				const s = await state(q);
				const releaseId = s.canary !== null && (await inCanary(companyId, job)) ? s.canary : s.current;
				return { releaseId, hints: ((await manifestOf(q, releaseId))?.lessons ?? []).flatMap((l) => (Object.hasOwn(KINDS, l.kind) ? [KINDS[l.kind].hint] : [])) };
			}),
		settleCanary: (companyId, at) =>
			db.in(companyId, async (q) => {
				const s = await state(q);
				if (s.canary === null) return "none";
				const made = (await q("select manifest, sha256 from releases where release_id = $1", [s.canary])).rows[0];
				if (!made || !(await releaseIsClean(made.manifest as Manifest, String(made.sha256)))) {
					await setState(q, companyId, s.current, null, at, "the canary failed the privacy check");
					return "rolled_back";
				}
				// Only pages read since the canary began: an earlier page was read under the old release.
				const rate = async (id: number | null) => {
					const r = (await q("select count(*)::int as n, count(*) filter (where corrected = 0)::int as good from experience where read_at >= $1 and release_id is not distinct from $2::int", [s.since, id])).rows[0]!;
					return { n: Number(r.n), good: Number(r.n) ? Number(r.good) / Number(r.n) : 0 };
				};
				const [canary, current] = [await rate(s.canary), await rate(s.current)];
				if (canary.n < LEARNING.canaryPages || current.n < LEARNING.canaryPages) return "waiting";
				const worse = canary.good < current.good - LEARNING.worseBy;
				await setState(q, companyId, worse ? s.current : s.canary, null, at, worse ? "the canary did worse" : "the canary did as well or better");
				return worse ? "rolled_back" : "promoted";
			}),
		rollBack: (companyId, at) =>
			db.in(companyId, async (q) => {
				const s = await state(q);
				// Stopping a canary is the first way back; with none, the release before this one.
				const back = s.canary !== null ? s.current : ((await manifestOf(q, s.current))?.replaces ?? null);
				await setState(q, companyId, back, null, at, "rolled back by a person");
				return back;
			}),
		report: (companyId) =>
			db.in(companyId, async (q) =>
				(await q("select release_id, count(*)::int as n, count(*) filter (where corrected = 0)::int as good, sum(cost_usd)::text as cost from experience group by release_id order by release_id nulls first")).rows.map((r) => ({ release: r.release_id == null ? null : Number(r.release_id), pages: Number(r.n), acceptedAsRead: Number(r.good), costUsd: r.cost == null ? null : Number(r.cost) })),
			),
	};
}
