import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { drawDiagnostic, renderDiagnostic } from "./diagnostic.ts";
import { parseMyAnswers, parseStep, questionId, type Question } from "./parse.ts";
import { scoreDiagnostic, scoreSteps } from "./score.ts";

const Seed = z.string().regex(/^[a-z0-9-]{1,40}$/, "a seed is small letters, digits and hyphens, such as jan-20");
const Args = z.union([
	z.tuple([z.literal("score")]),
	z.tuple([z.enum(["draw", "score-diagnostic"]), Seed]),
]);
const Drawn = z.object({ seed: Seed, questions: z.array(z.string().regex(/^\d+\.\d+$/)).length(35) });

const exam = resolve(import.meta.dirname, "../..");
// Another folder for the output, to try the tool without touching my files.
const out = process.env.SCORER_OUT ? resolve(process.env.SCORER_OUT) : exam;
const repo = resolve(exam, "../..");
const percent = (right: number, of: number) => `${Math.round((100 * right) / of)}%`;
const table = (head: string[], rows: (string | number)[][]) =>
	[head, head.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");
const problemList = (problems: string[]) =>
	problems.length ? `\n## Lines to fix (not counted)\n\n${problems.map((p) => `- ${p}`).join("\n")}\n` : "";
const write = (name: string, text: string) => {
	writeFileSync(join(out, name), text);
	console.log(`Written: ${join(out, name)}`);
};
const writeNew = (name: string, text: string) => {
	if (existsSync(join(out, name))) throw new Error(`${name} is already there. Choose another seed.`);
	write(name, text);
};

function allQuestions(): Question[] {
	const folders = readdirSync(repo).filter((name) => /^step-\d\d-/.test(name));
	return Array.from({ length: 51 }, (_, i) => i + 1).flatMap((step) => {
		const folder = folders.find((name) => name.startsWith(`step-${String(step).padStart(2, "0")}-`));
		if (!folder) throw new Error(`No folder for step ${step}`);
		return parseStep(step, readFileSync(join(repo, folder, "README.md"), "utf8"));
	});
}

function score() {
	const result = scoreSteps(
		allQuestions(),
		parseMyAnswers(readFileSync(join(out, "my-answers.md"), "utf8")),
		Array.from({ length: 51 }, (_, i) => i + 1),
	);
	const groups = (rows: typeof result.domains) =>
		rows.map((r) => [r.id, r.right, r.answered, percent(r.right, r.answered)]);
	write(
		"readiness.md",
		`# My practice scores\n\nWritten by the scorer from \`my-answers.md\`. Percentages count only the questions I answered.\n\n## By domain\n\n${table(["Domain", "Right", "Answered", "Score"], groups(result.domains))}\n\n## By objective\n\n${table(["Objective", "Right", "Answered", "Score"], groups(result.objectives))}\n\n## By step\n\n${table(
			["Step", "Right", "Answered", "Questions", "Score"],
			result.steps.map((s) =>
				s.missing
					? [s.step, "missing", 0, s.questions, "missing"]
					: [s.step, s.right, s.answered, s.questions, percent(s.right, s.answered)],
			),
		)}\n${problemList(result.problems)}`,
	);
	if (result.problems.length) console.log(`${result.problems.length} lines to fix: see the end of readiness.md`);
}

function draw(seed: string) {
	const drawn = drawDiagnostic(allQuestions(), seed);
	writeNew(`diagnostic-${seed}-questions.md`, renderDiagnostic(drawn, seed));
	// Which questions were drawn, without their keys, so that scoring doesn't depend on a later draw.
	writeNew(`diagnostic-${seed}-drawn.json`, `${JSON.stringify({ seed, questions: drawn.map(questionId) }, null, "\t")}\n`);
	writeNew(`diagnostic-${seed}-answers.md`, `# My answers to the diagnostic, seed ${seed}\n\nHow I write them: \`1: A\` or \`2: B, D\`, one line for each question.\n\n## Answers\n\n`);
}

function scoreDrawn(seed: string) {
	const saved = Drawn.parse(JSON.parse(readFileSync(join(out, `diagnostic-${seed}-drawn.json`), "utf8")));
	const bank = new Map(allQuestions().map((q) => [questionId(q), q]));
	const drawn = saved.questions.map((id) => {
		const q = bank.get(id);
		if (!q) throw new Error(`Question ${id} is no longer in its step`);
		return q;
	});
	const result = scoreDiagnostic(
		drawn,
		parseMyAnswers(readFileSync(join(out, `diagnostic-${seed}-answers.md`), "utf8"), "diagnostic"),
	);
	const right = result.domains.reduce((sum, d) => sum + d.right, 0);
	write(
		`diagnostic-${seed}-score.md`,
		`# Score of the diagnostic, seed ${seed}\n\n**${right} of ${drawn.length} (${percent(right, drawn.length)}).** A question without an answer counts as wrong.\n\n${table(
			["Domain", "Right", "Questions", "Score"],
			result.domains.map((d) => [d.id, d.right, d.questions, percent(d.right, d.questions)]),
		)}\n\n## Missed\n\n${table(
			["Question", "From step and question", "Objective"],
			result.missed.map((m) => [m.number, m.from, m.objective]),
		)}\n${problemList(result.problems)}`,
	);
}

const args = Args.safeParse(process.argv.slice(2));
if (!args.success) {
	console.error("Use: npm run score | npm run draw -- <seed> | npm run score-diagnostic -- <seed>\nA seed is small letters, digits and hyphens, such as jan-20.");
	process.exit(1);
}
try {
	if (args.data[0] === "score") score();
	else if (args.data[0] === "draw") draw(args.data[1]);
	else scoreDrawn(args.data[1]);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}
