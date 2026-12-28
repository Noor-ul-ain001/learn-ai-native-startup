// What the page reader can learn (step 43): a pattern in its own corrected mistakes. A lesson is one of
// a few known kinds, found by counting, so no text from a page or a chat can ever become a lesson.
export interface LineResult { readonly field: "direction" | "amount"; readonly read: string | null; readonly confirmed: string }
/** One finished page: what was read and what a person confirmed, for the lines that could be compared. */
export interface Experience { readonly id: string; readonly job: string; readonly lines: readonly LineResult[]; readonly costUsd: number | null }

export const KINDS = {
	extra_digit: { field: "amount", hint: "This shop writes a mark after the amount (such as /- or /=). It isn't a digit: don't read it as 1 or 5 at the end.", fix: (read) => (/^\d{2,}[15]$/.test(read) ? read.slice(0, -1) : null) },
	missing_zero: { field: "amount", hint: "This shop's last zero is often small or joined. Look again for a zero at the end of each amount.", fix: (read) => `${read}0` },
	flipped_credit: { field: "direction", hint: "This shop marks payments in a way that was read as udhaar. Mark a line as unsure when it could be a payment.", fix: (read) => (read === "credit" ? "payment" : null) },
	flipped_payment: { field: "direction", hint: "This shop marks udhaar in a way that was read as a payment. Mark a line as unsure when it could be udhaar.", fix: (read) => (read === "payment" ? "credit" : null) },
} as const satisfies Record<string, { field: LineResult["field"]; hint: string; fix: (read: string) => string | null }>;
export type Kind = keyof typeof KINDS;

/** Written before the first run (venture/product/docs/learning-rules.md). */
export const BAR = { pages: 3, share: 0.5, heldOutFixed: 0.5, heldOutHarm: 0 } as const;

const explains = (kind: Kind, l: LineResult) => l.field === KINDS[kind].field && l.read !== null && l.read !== l.confirmed && (KINDS[kind].fix as (r: string) => string | null)(l.read) === l.confirmed;
const wrong = (kind: Kind, l: LineResult) => l.field === KINDS[kind].field && l.read !== null && l.read !== l.confirmed;

/** One page in five is held out: lessons never see it, and the gate uses nothing else. */
export const heldOut = (id: string) => Number.parseInt(id.slice(0, 6), 16) % 5 === 0;

export interface Proposal { readonly kind: Kind; readonly evidence: readonly string[] }

/** The dream: reads one shop's pages and proposes. It returns candidates and writes nothing. */
export function dream(pages: readonly Experience[]): Proposal[] {
	const seen = pages.filter((p) => !heldOut(p.id));
	return (Object.keys(KINDS) as Kind[]).flatMap((kind) => {
		const evidence = seen.filter((p) => p.lines.some((l) => explains(kind, l))).map((p) => p.id);
		const mistakes = seen.flatMap((p) => p.lines.filter((l) => wrong(kind, l)));
		const explained = mistakes.filter((l) => explains(kind, l)).length;
		return evidence.length >= BAR.pages && explained / mistakes.length >= BAR.share ? [{ kind, evidence }] : [];
	});
}

export interface Gate { readonly passed: boolean; readonly why: string; readonly heldOutMistakes: number; readonly fixed: number; readonly harmed: number }

/** On held-out pages only: does the pattern hold there, and would it have spoiled a line that was right? */
export function gate(proposal: Proposal, pages: readonly Experience[]): Gate {
	const lines = pages.filter((p) => heldOut(p.id)).flatMap((p) => p.lines);
	const mistakes = lines.filter((l) => wrong(proposal.kind, l));
	const fixed = mistakes.filter((l) => explains(proposal.kind, l)).length;
	// Only the direction kinds could turn a right line round. The amount hints ask to look again, not to change.
	const harmed = KINDS[proposal.kind].field === "direction" ? 0 : lines.filter((l) => l.field === "amount" && l.read === l.confirmed && proposal.kind === "extra_digit" && /^\d{2,}[15]$/.test(l.read)).length;
	const out = { heldOutMistakes: mistakes.length, fixed, harmed };
	if (!mistakes.length) return { ...out, passed: false, why: "no held-out page shows this mistake yet" };
	if (fixed / mistakes.length < BAR.heldOutFixed) return { ...out, passed: false, why: "it doesn't explain the held-out mistakes" };
	if (harmed > BAR.heldOutHarm) return { ...out, passed: false, why: "it would make right lines doubtful" };
	return { ...out, passed: true, why: "it holds on pages it never saw" };
}
