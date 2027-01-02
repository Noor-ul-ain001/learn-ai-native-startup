import { questionId, type MyAnswers, type Question } from "./parse.ts";

const isRight = (q: Question, letters: string[] | undefined) =>
	letters !== undefined && letters.toSorted().join() === q.key.toSorted().join();

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id, "en", { numeric: true });

export function scoreSteps(questions: Question[], mine: MyAnswers, stepNumbers: number[]) {
	const problems = [...mine.problems];
	const known = new Set(questions.map(questionId));
	for (const id of mine.answers.keys()) if (!known.has(id)) problems.push(`There is no question ${id}`);

	const steps = stepNumbers.map((step) => {
		const all = questions.filter((q) => q.step === step);
		const answered = all.filter((q) => mine.answers.has(questionId(q)));
		return {
			step,
			missing: answered.length === 0,
			right: answered.filter((q) => isRight(q, mine.answers.get(questionId(q)))).length,
			answered: answered.length,
			questions: all.length,
		};
	});

	const group = (idOf: (q: Question) => string) => {
		const rows = new Map<string, { id: string; right: number; answered: number }>();
		for (const q of questions) {
			const letters = mine.answers.get(questionId(q));
			if (!letters) continue;
			const row = rows.get(idOf(q)) ?? { id: idOf(q), right: 0, answered: 0 };
			row.answered++;
			if (isRight(q, letters)) row.right++;
			rows.set(row.id, row);
		}
		return [...rows.values()].toSorted(byId);
	};
	return { steps, domains: group((q) => String(q.domain)), objectives: group((q) => q.objective), problems };
}

/** As in the exam, a question without an answer is wrong. */
export function scoreDiagnostic(drawn: Question[], mine: MyAnswers) {
	const rows = new Map<number, { id: string; right: number; questions: number }>();
	const missed: { number: number; from: string; objective: string }[] = [];
	drawn.forEach((q, i) => {
		const row = rows.get(q.domain) ?? { id: String(q.domain), right: 0, questions: 0 };
		row.questions++;
		if (isRight(q, mine.answers.get(String(i + 1)))) row.right++;
		else missed.push({ number: i + 1, from: questionId(q), objective: q.objective });
		rows.set(q.domain, row);
	});
	const problems = [...mine.problems];
	for (const id of mine.answers.keys())
		if (Number(id) < 1 || Number(id) > drawn.length) problems.push(`There is no question ${id}`);
	return { domains: [...rows.values()].toSorted(byId), missed, problems };
}
