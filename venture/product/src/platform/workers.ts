// The control plane (step 29): the workers a shop has, what each may do, and whether it is working.
// A definition is code, with a version; its status for one shop is a row. No row means "active on the
// current version". Every tool call and every Workflow start asks here first; the door checks again.
import type { Activity, DataClass } from "./models.ts";
import { tenantTablesSql, type TenantDb } from "./tenant-db.ts";

export interface WorkerDefinition {
	readonly id: string;
	readonly version: string;
	readonly job: string;
	readonly tools: readonly string[];
	readonly processes: readonly string[];
	readonly activities: readonly Activity[];
	readonly dataClasses: readonly DataClass[];
}

const CLASSES: readonly DataClass[] = ["personal", "customer-financial"];
export const WORKERS: readonly WorkerDefinition[] = [
	{ id: "page-reader", version: "1.0.0", job: "Reads the day's page and prepares it for the owner to confirm", tools: ["submit_page_photo", "confirm_day", "mark_no_udhaar"], processes: [], activities: ["read_page"], dataClasses: CLASSES },
	{ id: "month-closer", version: "1.0.0", job: "Prepares statements and the month's close for approval", tools: ["draft_statements", "request_approval", "close_month"], processes: ["monthly-close"], activities: [], dataClasses: CLASSES },
	{ id: "books-answerer", version: "1.2.0", job: "Answers questions from the confirmed books, the shop's documents and the approved rules", tools: ["get_day_check", "get_month_summary", "ask_books", "search_documents", "show_dashboard"], processes: [], activities: [], dataClasses: CLASSES },
];

export type WorkerStatus = "active" | "suspended" | "retired";
export class WorkerRefusal extends Error {
	constructor(readonly code: "WORKER_SUSPENDED" | "WORKER_RETIRED" | "OUTSIDE_CONTRACT" | "PAYMENT_NEEDED") {
		super(code);
		this.name = "WorkerRefusal";
	}
}

/** What a person reads when the shop's plan is unpaid, the same from every tool. */
export const PAYMENT_NEEDED = "The shop's plan needs a payment before new work can start. Everything already in the books can still be read.";

export const workersSql = tenantTablesSql(
	`create table if not exists worker_status (company_id text not null, worker_id text not null, status text not null check (status in ('active','suspended','retired')), changed_by text not null, at bigint not null, primary key (company_id, worker_id));`,
	{ worker_status: "select, insert, update" },
);

export interface Crew {
	/** The worker that takes this tool call, or a refusal. Naming a worker holds it to its own contract. */
	forTool(companyId: string, tool: string, workerId?: string): Promise<WorkerDefinition>;
	forProcess(companyId: string, process: string): Promise<WorkerDefinition>;
	list(companyId: string): Promise<{ id: string; version: string; job: string; status: WorkerStatus }[]>;
	/** Suspend, resume or retire. A retired worker stays retired. */
	set(companyId: string, workerId: string, status: WorkerStatus, by: string, at: number): Promise<boolean>;
}

export function neonCrew(db: TenantDb): Crew {
	const statuses = (companyId: string) => db.in(companyId, async (q) => new Map((await q("select worker_id, status from worker_status")).rows.map((r) => [String(r.worker_id), r.status as WorkerStatus])));
	const take = async (companyId: string, worker: WorkerDefinition | undefined): Promise<WorkerDefinition> => {
		if (!worker) throw new WorkerRefusal("OUTSIDE_CONTRACT");
		const status = (await statuses(companyId)).get(worker.id) ?? "active";
		if (status !== "active") throw new WorkerRefusal(status === "suspended" ? "WORKER_SUSPENDED" : "WORKER_RETIRED");
		return worker;
	};
	return {
		forTool: (companyId, tool, workerId) => take(companyId, WORKERS.find((w) => w.tools.includes(tool) && (!workerId || w.id === workerId))),
		forProcess: (companyId, process) => take(companyId, WORKERS.find((w) => w.processes.includes(process))),
		async list(companyId) {
			const now = await statuses(companyId);
			return WORKERS.map(({ id, version, job }) => ({ id, version, job, status: now.get(id) ?? "active" }));
		},
		async set(companyId, workerId, status, by, at) {
			if (!WORKERS.some((w) => w.id === workerId)) return false;
			return db.in(companyId, async (q) => {
				const { rows } = await q(
					`insert into worker_status (company_id, worker_id, status, changed_by, at) values ($1,$2,$3,$4,$5)
					 on conflict (company_id, worker_id) do update set status = excluded.status, changed_by = excluded.changed_by, at = excluded.at where worker_status.status <> 'retired' returning worker_id`,
					[companyId, workerId, status, by, at],
				);
				return rows.length === 1;
			});
		},
	};
}
