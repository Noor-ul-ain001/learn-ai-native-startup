// What pilot shops tell us (step 26): one structured item for each thing said. It stays in the
// database, never in Git. A text that looks like it holds a number, an email or an amount somebody
// owes is sent back to be reworded, so contact details don't settle in a table meant for reading.
import { z } from "zod";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";
import { correlationId } from "./usage.ts";

export const FeedbackInput = z.object({
	kind: z.enum(["bug", "request", "praise", "confusion"]),
	description: z.string().trim().min(3).max(500),
	/** The job it is about: a day's page or a month's close. */
	job: z.string().regex(/^(page:\d{4}-\d{2}-\d{2}|close:\d{4}-\d{2})$/).optional(),
});
export type FeedbackInput = z.infer<typeof FeedbackInput>;
export interface FeedbackItem extends FeedbackInput {
	readonly at: number;
	readonly correlationId: string | null;
}

/** Best effort: it catches numbers and emails, not names. The form asks people to leave names out. */
export const holdsContactDetails = (text: string): boolean => /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text) || /\+?\d(?:[\s-]?\d){6,}/.test(text);

export const feedbackSql = tenantTablesSql(
	`create table if not exists feedback (seq bigserial primary key, company_id text not null, at bigint not null, kind text not null check (kind in ('bug','request','praise','confusion')), description text not null, job text, correlation_id text);`,
	{ feedback: "select, insert" },
);

export interface FeedbackStore {
	add(companyId: string, item: FeedbackInput, at: number): Promise<void>;
	list(companyId: string): Promise<FeedbackItem[]>;
}

export function neonFeedback(db: TenantDb): FeedbackStore {
	return {
		async add(companyId, f, at) {
			const correlation = f.job ? await correlationId(companyId, f.job) : null;
			await db.in(companyId, (q) => q("insert into feedback (company_id, at, kind, description, job, correlation_id) values ($1,$2,$3,$4,$5,$6)", [companyId, at, f.kind, f.description, f.job ?? null, correlation]));
		},
		list: (companyId) =>
			db.in(companyId, async (q) => (await q("select * from feedback order by seq")).rows.map((r) => ({ at: Number(r.at), kind: r.kind as FeedbackInput["kind"], description: String(r.description), ...(r.job ? { job: String(r.job) } : {}), correlationId: (r.correlation_id as string | null) ?? null }))),
	};
}

export function memoryFeedback(): FeedbackStore {
	const rows: (FeedbackItem & { companyId: string })[] = [];
	return {
		add: async (companyId, f, at) => void rows.push({ companyId, ...f, at, correlationId: f.job ? await correlationId(companyId, f.job) : null }),
		list: async (companyId) => rows.filter((r) => r.companyId === companyId).map(({ companyId: _c, ...item }) => item),
	};
}
