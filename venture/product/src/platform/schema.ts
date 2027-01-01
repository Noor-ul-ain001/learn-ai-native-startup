// Every company table added after step 20, in one place: the migration script, the isolation tests and
// the deletion scripts all read this list, so a new table can't be forgotten by one of them.
import { eventFeedSql } from "../mcp/events.ts";
import { SCHEMA_SQL } from "../dsor/adapters/native-neon.ts";
import { caseFileSql } from "../ssor/neon-case-store.ts";
import { apiKeysSql } from "./api-keys.ts";
import { limitsSql } from "./limits.ts";
import { webhooksSql } from "./webhooks.ts";
import { workersSql } from "./workers.ts";
import { erasuresSql } from "./deletion.ts";
import { departuresSql } from "./leaving.ts";
import { feedbackSql } from "./feedback.ts";
import { usageSql } from "./usage.ts";
import { activitySql } from "./activity-log.ts";
import { billingSql } from "./billing.ts";
import { skillsSql } from "./skills.ts";
import { learningSql } from "../learning/store.ts";
import { placeholdersSql } from "../privacy/index.ts";
import { searchSql } from "../search/index.ts";

export const PLATFORM_SCHEMAS: Record<string, string> = { "the books": SCHEMA_SQL, "the case file": caseFileSql(), mcp_events: eventFeedSql, usage: usageSql, feedback: feedbackSql, workers: workersSql, limits: limitsSql, api_keys: apiKeysSql, webhooks: webhooksSql, erasures: erasuresSql, departures: departuresSql, privacy_placeholders: placeholdersSql, search: searchSql, activity: activitySql, billing: billingSql, skills: skillsSql, learning: learningSql };

/** Every table in one transaction, so a failed run leaves nothing half made (step 28, D14). */
export const migrateAll = (schemas: Record<string, string>, atOnce: (all: readonly string[]) => Promise<void>): Promise<void> => atOnce(Object.values(schemas).flatMap(statements));

/** One statement at a time, for Neon over HTTPS. A `$$ … $$` or `$f$ … $f$` body holds semicolons of its own. */
export function statements(sql: string): string[] {
	const text = sql.replace(/^\s*--.*$/gm, "");
	const out: string[] = [];
	let from = 0;
	for (let i = 0; i < text.length; i++) {
		const tag = text[i] === "$" ? /^\$[a-z_]*\$/.exec(text.slice(i, i + 20))?.[0] : undefined;
		if (tag) {
			const end = text.indexOf(tag, i + tag.length);
			if (end < 0) throw new Error(`unterminated ${tag}`);
			i = end + tag.length - 1;
		} else if (text[i] === ";") {
			out.push(text.slice(from, i).trim());
			from = i + 1;
		}
	}
	out.push(text.slice(from).trim());
	return out.filter(Boolean);
}
