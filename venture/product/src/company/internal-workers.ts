// Two of Ledger Desk's own jobs done by workers (step 46): sorting what shops report, and following up a
// closed month. They run on code, not a model. Neither sends anything or touches a shop's books.
import type { FeedbackItem } from "../platform/feedback.ts";

export type Who = "founder" | "udhaar expert" | "data-protection lawyer";
export interface Contract { readonly id: string; readonly version: string; readonly job: string; readonly mayAlone: readonly string[]; readonly mustEscalate: readonly string[] }
export const INTERNAL_WORKERS: readonly Contract[] = [
	{ id: "support-triage", version: "1.1.0", job: "Sorts what shops report by how serious it is", mayAlone: ["sort", "draft_reply"], mustEscalate: ["another shop's data was seen", "money back or a wrong charge", "a total is wrong", "a request to delete or copy data", "the shop can't work", "anything it can't sort"] },
	{ id: "renewal-tracker", version: "1.1.0", job: "Lists shops whose closed month needs a follow-up, never one that said not to ask again", mayAlone: ["list", "draft_message"], mustEscalate: ["an open dispute", "an unpaid month past its grace days"] },
];
/** Everything an internal worker may do. Sending, crediting and changing records aren't in it, for any worker. */
export function mayDo(workerId: string, action: string): boolean {
	return INTERNAL_WORKERS.find((w) => w.id === workerId)?.mayAlone.includes(action) ?? false;
}

export type Severity = 1 | 2 | 3 | 4;
export interface Ticket { readonly severity: Severity; readonly why: string; readonly to: Who; readonly withinHours: number; readonly alone: boolean }
// The order matters: the most serious reason wins. The words are matched in English and Roman Urdu.
const RULES: readonly { severity: Severity; why: string; to: Who; withinHours: number; words: RegExp }[] = [
	{ severity: 1, why: "another shop's data was seen", to: "founder", withinHours: 1, words: /(another|other|different|wrong|someone else'?s?|doosr[aei]|kisi aur)\s+(ki\s+|ka\s+|ke\s+)?(shop|dukaan|dukan|store|company|owner)/i },
	{ severity: 1, why: "money back or a wrong charge", to: "founder", withinHours: 1, words: /\brefund|\b(paise|paisa|paisay|paisey|money|payment|raqam)\b.*\b(back|wapas|wapis|waapas|twice|do dafa|do baar)\b|\b(charged|paid|do dafa|do baar)\b.*\b(twice|wrongly|by mistake|paise|paisay|paisey)\b/i },
	{ severity: 1, why: "a total is wrong", to: "founder", withinHours: 4, words: /\b(total|balance|raqam|hisaab|statement|amount)\b.*\b(wrong|galat|ghalat|incorrect|mismatch|farq)\b|\b(wrong|galat|ghalat|incorrect)\b.*\b(total|balance|raqam|hisaab|statement|amount)\b/i },
	{ severity: 2, why: "a request to delete or copy data", to: "data-protection lawyer", withinHours: 24, words: /\b(delete|erase|remove|mita|khatam|copy|export)\b.*\b(data|record|records|account|everything|sab)\b/i },
	{ severity: 2, why: "the shop can't work", to: "founder", withinHours: 4, words: /\b(can'?t|cannot|unable|nahi|nahin)\b.*\b(sign in|log ?in|open|send|khul|chal|bhej)/i },
];
export function triage(item: Pick<FeedbackItem, "kind" | "description">): Ticket {
	const rule = RULES.find((r) => r.words.test(item.description));
	if (rule) return { severity: rule.severity, why: rule.why, to: rule.to, withinHours: rule.withinHours, alone: false };
	if (item.kind === "bug") return { severity: 2, why: "anything it can't sort", to: "founder", withinHours: 24, alone: false };
	return { severity: item.kind === "confusion" ? 3 : 4, why: item.kind, to: "founder", withinHours: 168, alone: true };
}

export interface ShopState { readonly shop: string; readonly lastClosed: string | null; readonly openDispute: boolean; readonly unpaidDays: number | null; /** The owner said not to ask again. */ readonly saidNo: boolean }
export interface FollowUp { readonly shop: string; readonly next: "thank and ask" | "ask what stopped them" | "a person decides"; readonly why: string; readonly to: Who | null }
/** `month` is the month that has just ended. `graceDays` is the plan's. */
export function followUps(shops: readonly ShopState[], month: string, graceDays: number): FollowUp[] {
	return shops.flatMap((s): FollowUp[] => {
		if (s.openDispute) return [{ shop: s.shop, next: "a person decides", why: "an open dispute", to: "founder" }];
		if (s.unpaidDays !== null && s.unpaidDays > graceDays) return [{ shop: s.shop, next: "a person decides", why: "an unpaid month past its grace days", to: "founder" }];
		if (s.saidNo) return [];
		if (s.lastClosed === month) return [{ shop: s.shop, next: "thank and ask", why: `${month} is closed`, to: null }];
		return [{ shop: s.shop, next: "ask what stopped them", why: `${month} is not closed`, to: null }];
	});
}
