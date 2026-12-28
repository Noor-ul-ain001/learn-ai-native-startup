// The one place that decides what may leave as text, and hides the rest (step 31). A measured layer:
// it misses some names (docs/privacy-filter-eval.md), so it is never called anonymization.
import { z } from "zod";
import { tenantTablesSql, type TenantDb } from "../platform/tenant-db.ts";
import { fixedFormats, type Span } from "./rules.ts";

export type { Span } from "./rules.ts";
export type Action = "mask" | "mask_and_restore" | "refuse";

/**
 * Each flow of docs/personal-data-flows.md that this module handles. `minScore` is the operating point.
 * The co-founder's defaults, waiting for the founder's own choice.
 */
export const FLOWS = {
	search_index: { action: "mask", minScore: 0.5 },
	search_question: { action: "mask", minScore: 0.5 },
	experience: { action: "mask", minScore: 0.5 },
	support: { action: "mask", minScore: 0.5 },
	chat_turn: { action: "mask_and_restore", minScore: 0.5 },
	public_report: { action: "refuse", minScore: 0.3 },
} as const satisfies Record<string, { action: Action; minScore: number }>;
export type Flow = keyof typeof FLOWS;

/** Only what says who somebody is. A date or a web address stays: the work needs dates. */
const HIDDEN = new Set(["private_person", "private_phone", "private_email", "private_address", "account_number", "secret"]);
export const PLACEHOLDER_TTL_MS = 24 * 3_600_000;

/** The filter service: text in, spans out. It throws when it can't answer. */
export type Detector = (text: string) => Promise<readonly Span[]>;

export class PrivacyRefusal extends Error {
	constructor(readonly code: "FILTER_NOT_AVAILABLE" | "PERSONAL_DATA_FOUND") {
		super(code);
		this.name = "PrivacyRefusal";
	}
}

const Answer = z.object({ spans: z.array(z.object({ label: z.string(), start: z.int().min(0), end: z.int().min(0), score: z.number() })) });

/** The service in privacy-filter/, over HTTP. */
export function httpDetector(url: string, fetcher: typeof fetch = fetch): Detector {
	return async (text) => {
		const res = await fetcher(`${url}/detect`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(20_000) });
		if (!res.ok) throw new Error(`the filter answered ${res.status}`);
		return Answer.parse(await res.json()).spans;
	};
}
/** The detector for this copy of the Worker: the service; on made-up data without it, fixed formats; else it refuses. */
export function detectorFor(options: { url: string; madeUp: boolean }): Detector {
	if (options.url) return httpDetector(options.url);
	if (options.madeUp) return formatsOnly;
	return async () => {
		throw new Error("the filter is not set up");
	};
}
/** Made-up data only (dev and staging without the service): fixed formats and nothing else. */
export const formatsOnly: Detector = async () => [];

export const placeholdersSql = tenantTablesSql(
	`create table if not exists privacy_placeholders (company_id text not null, job text not null, placeholder text not null, value text not null, expires_at bigint not null, primary key (company_id, job, placeholder));`,
	{ privacy_placeholders: "select, insert, delete" },
);

export interface Privacy {
	/** The text with personal details replaced by labels. Throws a refusal rather than return it unfiltered. */
	mask(flow: Flow, text: string): Promise<string>;
	/** Hides, lets `work` see only placeholders, and puts the real values back in its answer. */
	maskAndRestore(companyId: string, job: string, flow: Flow, text: string, work: (masked: string) => Promise<string>): Promise<string>;
}

export function privacy(detect: Detector, db: TenantDb, now: () => number): Privacy {
	const spansOf = async (flow: Flow, text: string): Promise<Span[]> => {
		let model: readonly Span[];
		try {
			model = await detect(text);
			if (model.some((s) => s.end > text.length || s.end <= s.start)) throw new Error("a span is outside the text");
		} catch {
			throw new PrivacyRefusal("FILTER_NOT_AVAILABLE");
		}
		const all = [...fixedFormats(text), ...model.filter((s) => HIDDEN.has(s.label) && s.score >= FLOWS[flow].minScore)].sort((a, b) => a.start - b.start || b.end - a.end);
		const merged: Span[] = [];
		for (const s of all) {
			const last = merged.at(-1);
			if (last && s.start < last.end) merged[merged.length - 1] = { ...last, end: Math.max(last.end, s.end) };
			else merged.push(s);
		}
		if (FLOWS[flow].action === "refuse" && merged.length) throw new PrivacyRefusal("PERSONAL_DATA_FOUND");
		return merged;
	};
	const replace = (text: string, spans: readonly Span[], by: (s: Span, value: string) => string) => {
		let out = "";
		let from = 0;
		for (const s of spans) {
			out += text.slice(from, s.start) + by(s, text.slice(s.start, s.end));
			from = s.end;
		}
		return out + text.slice(from);
	};
	return {
		mask: async (flow, text) => replace(text, await spansOf(flow, text), (s) => `[${s.label.toUpperCase()}]`),
		async maskAndRestore(companyId, job, flow, text, work) {
			const names = new Map<string, string>();
			const masked = replace(text, await spansOf(flow, text), (s, value) => {
				const known = [...names].find(([, v]) => v === value)?.[0];
				if (known) return known;
				const name = `[${s.label.toUpperCase()}_${names.size + 1}]`;
				names.set(name, value);
				return name;
			});
			await db.in(companyId, async (q) => {
				await q("delete from privacy_placeholders where job = $1", [job]);
				for (const [name, value] of names) await q("insert into privacy_placeholders (company_id, job, placeholder, value, expires_at) values ($1,$2,$3,$4,$5)", [companyId, job, name, value, now() + PLACEHOLDER_TTL_MS]);
			});
			const answer = await work(masked);
			const { rows } = await db.in(companyId, (q) => q("select placeholder, value from privacy_placeholders where job = $1 and expires_at > $2", [job, now()]));
			return rows.reduce((t, r) => t.replaceAll(String(r.placeholder), String(r.value)), answer);
		},
	};
}

export const forgetPlaceholders = (db: TenantDb, now: number) => db.system((q) => q("delete from privacy_placeholders where expires_at <= $1", [now]));
