// The control plane's parts over one database connection.
import { neonLearning, type Learning } from "../learning/store.ts";
import type { Search } from "../search/index.ts";
import { neonActivityLog, type ActivityLog } from "./activity-log.ts";
import { neonApiKeys, type ApiKeys } from "./api-keys.ts";
import { neonBilling, paidCrew, type Billing, type PayPage } from "./billing.ts";
import { neonLimits, type Limits } from "./limits.ts";
import { neonSkills, type CompanySkills } from "./skills.ts";
import type { TenantDb } from "./tenant-db.ts";
import { neonWebhooks, type Webhooks } from "./webhooks.ts";
import { neonCrew, type Crew } from "./workers.ts";

export interface Platform {
	readonly crew: Crew;
	readonly keys: ApiKeys;
	readonly limits: Limits;
	readonly webhooks: Webhooks;
	readonly activity: ActivityLog;
	readonly billing: Billing;
	/** Where an owner pays (step 37). Absent until the processor's keys are set. */
	readonly payPage?: PayPage;
	readonly skills: CompanySkills;
	readonly learning: Learning;
	/** Absent until an embedding model is set up. */
	readonly search?: Search;
}
export interface PlatformOptions {
	readonly search?: Search;
	readonly payPage?: PayPage;
	/** Holds new work back for a shop that hasn't paid (step 37). Off until the founder has agreed prices. */
	readonly paidCheck?: () => number;
}
export function neonPlatform(db: TenantDb, webhookRoot: string, options: PlatformOptions = {}): Platform {
	const billing = neonBilling(db);
	const crew = neonCrew(db);
	return {
		crew: options.paidCheck ? paidCrew(crew, billing, options.paidCheck) : crew,
		keys: neonApiKeys(db),
		limits: neonLimits(db),
		webhooks: neonWebhooks(db, webhookRoot),
		activity: neonActivityLog(db),
		billing,
		skills: neonSkills(db),
		learning: neonLearning(db),
		...(options.search ? { search: options.search } : {}),
		...(options.payPage ? { payPage: options.payPage } : {}),
	};
}

/** What every face hands to a tool call. One place, so no face forgets the limits or the worker's contract. */
export const toolParts = (p: Platform | undefined) => (p ? { crew: p.crew, limits: p.limits, learning: p.learning, ...(p.search ? { search: p.search } : {}) } : {});
