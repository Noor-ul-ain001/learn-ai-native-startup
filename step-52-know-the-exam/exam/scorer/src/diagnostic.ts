import { createHash } from "node:crypto";
import { questionId, type Question } from "./parse.ts";

/** 35 questions in the guide's proportions (step 52, instruction 4). */
export const DIAGNOSTIC_COUNTS: Record<number, number> = { 1: 2, 2: 4, 3: 2, 4: 17, 5: 3, 6: 2, 7: 4, 8: 1 };

const order = (seed: string, name: string) => createHash("sha256").update(`${seed}|${name}`).digest("hex");
const caseKey = (q: Question) => (q.caseText ? `${q.step}|${q.caseText}` : questionId(q));

/** The same seed always draws the same questions. Questions on one case stand together. */
export function drawDiagnostic(questions: Question[], seed: string): Question[] {
	const shuffled = questions
		.map((q) => ({ q, at: order(seed, questionId(q)) }))
		.toSorted((a, b) => a.at.localeCompare(b.at))
		.map(({ q }) => q);
	const drawn = Object.entries(DIAGNOSTIC_COUNTS).flatMap(([domain, count]) => {
		const some = shuffled.filter((q) => q.domain === Number(domain)).slice(0, count);
		if (some.length < count) throw new Error(`Domain ${domain} has only ${some.length} of ${count} questions`);
		return some;
	});
	const place = (q: Question) => order(seed, `place|${caseKey(q)}`);
	return drawn.toSorted((a, b) => place(a).localeCompare(place(b)) || a.number - b.number);
}

export function renderDiagnostic(drawn: Question[], seed: string): string {
	const parts = [
		`# Diagnostic, seed ${seed}`,
		`${drawn.length} questions, 60 minutes, every AI app closed. Write your answers as \`1: A\` or \`2: B, D\`.`,
	];
	let last: Question | undefined;
	drawn.forEach((q, i) => {
		if (!last || caseKey(last) !== caseKey(q)) {
			if (q.caseText) parts.push(q.caseText);
			else if (!last || last.caseText) parts.push("#### Single questions");
		}
		parts.push(`**${i + 1}.** ${q.text}`);
		last = q;
	});
	return `${parts.join("\n\n")}\n`;
}
