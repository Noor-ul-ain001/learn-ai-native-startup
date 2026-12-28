// The UdhaarBookPort: the one interface to a shop's own records (architecture.md, "DSoR acts").
// Tools never see it; only the door calls it. Every method takes the tenant scope the door built
// from the verified session, so an adapter can only ever reach the signed-in company's records.
import type { Pkr } from "../money.ts";
import type { Role } from "../tenant.ts";

export interface TenantScope {
	readonly companyId: string;
}

export type Direction = "credit" | "payment";
export type DayStatus = "confirmed" | "no_udhaar";

/** One owner-confirmed line, as the owner reported it (rule 18). `account: null` asks the adapter
 * to find the account by the exact label, or open the shop's next one; it never matches by similarity. */
export interface ConfirmedEntryInput {
	readonly account: string | null;
	readonly label: string;
	readonly amount: Pkr;
	readonly direction: Direction;
	readonly collectedBy?: string;
	readonly sourceLine?: number;
}

export interface Entry {
	readonly entryId: string;
	readonly day: string;
	readonly account: string;
	readonly label: string;
	readonly amount: Pkr;
	readonly direction: Direction;
	readonly collectedBy?: string;
	readonly sourceLine?: number;
}

export interface StoredPhoto {
	readonly photoRef: string;
	readonly sha256: string;
	readonly day: string;
}

/** The extraction proposal for one day, before the owner confirms it (never a record). */
export interface DayCheck {
	readonly day: string;
	readonly status: "pending" | "failed";
	readonly photoRef: string;
	readonly reason?: string;
	readonly lines: readonly ProposedLine[];
	readonly flags: readonly { line: number; reason: string; cropRef: string }[];
	readonly duplicates: readonly { lines: [number, number]; question: string }[];
}

export interface ProposedLine {
	readonly line: number;
	readonly label: string | null;
	readonly amount: string | null;
	readonly direction: Direction | null;
	readonly sure: boolean;
	readonly note?: string;
}

export interface StatementDraftInput {
	readonly month: string;
	readonly account: string;
	readonly label: string;
	readonly opening: string;
	readonly credits: string;
	readonly payments: string;
	readonly closing: string;
	readonly entryIds: readonly string[];
}

export type StatementStatus = "draft" | "approved" | "rejected";

export interface Statement extends StatementDraftInput {
	readonly statementId: string;
	readonly version: number;
	readonly status: StatementStatus;
	readonly reason?: string;
	readonly decisionId?: string;
}

export interface Period {
	readonly month: string;
	readonly status: "closed";
	readonly totals: Record<string, string>;
}

/**
 * What each customer owed when a month began: the last closed month's totals, or for a shop's first
 * month the balances its owner brought in. While an earlier month is still open it can't be known.
 */
export type Opening =
	| { readonly state: "known"; readonly balances: readonly { account: string; label: string; amount: string }[] }
	| { readonly state: "earlier_month_open"; readonly month: string };

export interface UdhaarBookPort {
	openingFor(scope: TenantScope, month: string): Promise<Opening>;
	/** Once for each shop, before its first close. */
	importOpening(scope: TenantScope, input: { month: string; balances: readonly { label: string; amount: string }[] }, key: string): Promise<{ imported: boolean; customers: number }>;
	membership(scope: TenantScope, userId: string): Promise<Role | null>;
	openAssignment(scope: TenantScope, input: { conversation: string; startedAt: number }, key: string): Promise<{ created: boolean }>;
	storePagePhoto(scope: TenantScope, input: { day: string; sha256: string; contentType: string; bytes: string }, key: string): Promise<{ photoRef: string; created: boolean }>;
	findPhotos(scope: TenantScope, day: string): Promise<StoredPhoto[]>;
	saveDayCheck(scope: TenantScope, check: DayCheck): Promise<void>;
	readDayCheck(scope: TenantScope, day: string): Promise<DayCheck | null>;
	readMonth(scope: TenantScope, month: string): Promise<{ days: Record<string, DayStatus>; entries: Entry[] }>;
	postConfirmedDay(scope: TenantScope, input: { day: string; entries: readonly ConfirmedEntryInput[] }, key: string): Promise<{ posted: boolean; entryIds: string[] }>;
	markNoUdhaar(scope: TenantScope, input: { day: string }, key: string): Promise<{ marked: boolean }>;
	saveStatementDraft(scope: TenantScope, draft: StatementDraftInput): Promise<Statement>;
	listStatements(scope: TenantScope, month: string): Promise<Statement[]>;
	setStatementStatus(scope: TenantScope, input: { statementId: string; version: number; status: StatementStatus; reason?: string; decisionId: string }, key: string): Promise<{ changed: boolean }>;
	recordHold(scope: TenantScope, input: { kind: string; subject: string; reason: string; detail: unknown }, key: string): Promise<{ holdId: string }>;
	closeMonth(scope: TenantScope, input: { month: string; totals: Record<string, string> }, key: string): Promise<{ closed: boolean }>;
	readPeriod(scope: TenantScope, month: string): Promise<Period | null>;
}
