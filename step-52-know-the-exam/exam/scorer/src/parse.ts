import { z } from "zod";

const Letter = z.enum(["A", "B", "C", "D"]);

/** One letter, or two different ones. */
const Letters = z
	.string()
	.transform((s) => s.split(",").map((part) => part.trim()))
	.pipe(z.array(Letter).min(1).max(2))
	.refine((letters) => new Set(letters).size === letters.length, "the same letter twice")
	.transform((letters) => letters.toSorted());

const QuestionSchema = z.object({
	step: z.int().min(1).max(51),
	number: z.int().positive(),
	key: z.array(Letter).min(1).max(2),
	domain: z.int().min(1).max(9),
	objective: z.string().regex(/^\d\.\d+$/),
	text: z.string().min(1),
	caseText: z.string().optional(),
});
export type Question = z.infer<typeof QuestionSchema>;

type Letters = z.infer<typeof Letters>;
export type MyAnswers = { answers: Map<string, Letters>; problems: string[] };

export const questionId = (q: Pick<Question, "step" | "number">) => `${q.step}.${q.number}`;

const QUESTION_START = /^\*\*(\d+)\.\*\* /;
const ANSWER_START = /^\*\*(\d+)\. ([A-D](?:, [A-D])*)\.\*\*/;

/** The questions of one step's README, each with its key. Stops if anything doesn't fit. */
export function parseStep(step: number, readme: string): Question[] {
	const lines = readme.replaceAll("\r\n", "\n").split("\n");
	const from = lines.indexOf("## Practice questions");
	if (from === -1) throw new Error(`Step ${step}: no "## Practice questions" section`);
	const next = lines.findIndex((line, i) => i > from && line.startsWith("## "));
	const section = lines.slice(from + 1, next === -1 ? undefined : next);
	const answersAt = section.indexOf("### Answers");
	if (answersAt === -1) throw new Error(`Step ${step}: no "### Answers" section`);
	const detailsAt = section.findIndex((line) => line.startsWith("<details"));
	const questionsEnd = detailsAt === -1 ? answersAt : Math.min(detailsAt, answersAt);

	const texts = readQuestions(section.slice(0, questionsEnd));
	const answers = readAnswers(step, section.slice(answersAt + 1));
	for (const number of answers.keys())
		if (!texts.has(number)) throw new Error(`Question ${step}.${number} has an answer but no question`);
	return [...texts].map(([number, { text, caseText }]) => {
		const answer = answers.get(number);
		if (!answer) throw new Error(`Question ${step}.${number} has no answer that the scorer can read`);
		return QuestionSchema.parse({ step, number, ...answer, text, ...(caseText ? { caseText } : {}) });
	});
}

function readQuestions(lines: string[]) {
	const found = new Map<number, { text: string; caseText?: string }>();
	let caseLines: string[] | undefined;
	let current: { number: number; lines: string[] } | undefined;
	const close = () => {
		if (!current) return;
		if (found.has(current.number)) throw new Error(`Question ${current.number} stands twice`);
		const caseText = caseLines?.join("\n").trim();
		found.set(current.number, { text: current.lines.join("\n").trim(), ...(caseText ? { caseText } : {}) });
		current = undefined;
	};
	for (const line of lines) {
		const start = QUESTION_START.exec(line);
		if (start) {
			close();
			current = { number: Number(start[1]), lines: [line.replace(QUESTION_START, "")] };
		} else if (line.startsWith("#### ")) {
			close();
			caseLines = line.startsWith("#### Case") ? [line] : undefined;
		} else if (current) current.lines.push(line);
		else caseLines?.push(line);
	}
	close();
	return found;
}

function readAnswers(step: number, lines: string[]) {
	const blocks: string[] = [];
	for (const line of lines) {
		if (/^\*\*\d+\./.test(line)) blocks.push(line);
		else if (blocks.length) blocks[blocks.length - 1] += `\n${line}`;
	}
	const found = new Map<number, Pick<Question, "key" | "domain" | "objective">>();
	for (const block of blocks) {
		const start = ANSWER_START.exec(block);
		const where = /\*Domain (\d+), [^*]*\((\d+\.\d+) [^*]*\)\.?\*/.exec(block);
		const id = `${step}.${/^\*\*(\d+)/.exec(block)?.[1]}`;
		if (!start || !where) throw new Error(`The answer to question ${id} has a form that the scorer can't read`);
		const domain = Number(where[1]);
		const objective = where[2] ?? "";
		if (objective.split(".")[0] !== String(domain))
			throw new Error(`Question ${id}: domain ${domain} doesn't fit objective ${objective}`);
		if (found.has(Number(start[1]))) throw new Error(`Question ${id} has two answers`);
		found.set(Number(start[1]), { key: Letters.parse(start[2]), domain, objective });
	}
	return found;
}

/** My answers: the lines under "## Answers". A line that doesn't fit is reported, never guessed. */
export function parseMyAnswers(file: string, kind: "steps" | "diagnostic" = "steps"): MyAnswers {
	const lines = file.replaceAll("\r\n", "\n").split("\n");
	const from = lines.findIndex((line) => line.trim() === "## Answers");
	if (from === -1) return { answers: new Map(), problems: ['No "## Answers" heading in the file'] };
	const form = kind === "steps" ? /^(\d+\.\d+):(.*)$/ : /^(\d+):(.*)$/;
	const answers: MyAnswers["answers"] = new Map();
	const twice = new Set<string>();
	const problems: string[] = [];
	lines.slice(from + 1).forEach((raw, i) => {
		const line = raw.trim();
		if (!line || line.startsWith("#")) return;
		const at = `Line ${from + i + 2}`;
		const parts = form.exec(line);
		const letters = parts && Letters.safeParse(parts[2]);
		if (!parts?.[1] || !letters?.success) problems.push(`${at}: I can't read "${line}"`);
		else if (answers.has(parts[1]) || twice.has(parts[1])) {
			twice.add(parts[1]);
			answers.delete(parts[1]);
			problems.push(`${at}: ${parts[1]} is answered twice, so it isn't counted`);
		} else answers.set(parts[1], letters.data);
	});
	return { answers, problems };
}
