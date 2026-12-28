// The approved parts of a generated screen (step 38, docs/parts.md). The model picks parts and one of
// each part's fixed questions. It never sends a value, a title or a piece of HTML: the server fills those.
import { z } from "zod";

export const FIGURES = ["outstanding", "credits", "payments", "entries", "days_left"] as const;
export const PartInput = z.discriminatedUnion("part", [
	z.object({ part: z.literal("figure"), data: z.enum(FIGURES).describe("outstanding: what all customers owe now; credits: udhaar given this month; payments: money received this month; entries: how many entries; days_left: days not settled") }),
	z.object({ part: z.literal("status_board"), data: z.literal("days").describe("every day of the month: confirmed, no udhaar, or not settled") }),
	z.object({ part: z.literal("trend"), data: z.enum(["credits_by_day", "payments_by_day"]) }),
	z.object({ part: z.literal("comparison"), data: z.enum(["udhaar_and_payments", "largest_balances"]).describe("udhaar_and_payments: given against received; largest_balances: the customers who owe most") }),
	z.object({ part: z.literal("action_list"), data: z.literal("days_to_settle").describe("the days that still need the owner, each opens its review") }),
]);
export const DashboardInput = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), parts: z.array(PartInput).min(1).max(4) });
export type DashboardInput = z.infer<typeof DashboardInput>;

export interface Point { readonly label: string; readonly rupees: string }
export type FilledPart =
	| { readonly part: "figure"; readonly title: string; readonly value: string }
	| { readonly part: "status_board"; readonly title: string; readonly days: { day: string; status: "confirmed" | "no_udhaar" | "open" | "later" }[] }
	| { readonly part: "trend" | "comparison"; readonly title: string; readonly points: Point[]; readonly more?: number }
	| { readonly part: "action_list"; readonly title: string; readonly days: string[]; readonly more?: number };
export interface DashboardPayload { readonly month: string; readonly asOf: string; readonly complete: boolean; readonly parts: FilledPart[] }

const STATUS = { confirmed: "confirmed", no_udhaar: "no udhaar", open: "not settled", later: "still to come" } as const;
export const statusWord = (s: keyof typeof STATUS) => STATUS[s];

/** The same screen in words, complete: for an app that shows no screens, and for the model. */
export function dashboardAsText(d: DashboardPayload): string {
	const out = [`${d.month}, as of ${d.asOf}.${d.complete ? "" : " Some days are not settled yet, so the totals can still change."}`];
	for (const p of d.parts) {
		if (p.part === "figure") out.push(`${p.title}: ${p.value}`);
		else if (p.part === "status_board") out.push(`${p.title}: ${(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((s) => [s, p.days.filter((x) => x.status === s).map((x) => Number(x.day.slice(8)))] as const).filter(([, days]) => days.length).map(([s, days]) => `${STATUS[s]}: ${days.join(", ")}`).join("; ")}`);
		else if (p.part === "action_list") out.push(`${p.title}: ${p.days.join(", ") || "nothing"}${p.more ? `, and ${p.more} more` : ""}. Open one with review_open_questions.`);
		else out.push(`${p.title}: ${p.points.map((x) => `${JSON.stringify(x.label)} Rs ${x.rupees}`).join("; ") || "nothing yet"}${p.more ? `; and ${p.more} more` : ""}`);
	}
	return out.join("\n");
}
