// Made-up questions only: no real question, key or answer of the academy is in this file.
import { describe, expect, it } from "vitest";
import { drawDiagnostic, DIAGNOSTIC_COUNTS, renderDiagnostic } from "../src/diagnostic.ts";
import { parseMyAnswers, parseStep } from "../src/parse.ts";
import { scoreDiagnostic, scoreSteps } from "../src/score.ts";

const options = ["- **A.** one", "- **B.** two", "- **C.** three", "- **D.** four"].join("\n");

const README = `# Step 7: Made up

## Practice questions

> a note

#### Case 1: A made-up bakery

> The bakery has two ovens.
>
> **Constraints**
>
> 1. One oven is broken.

**1.** What first? *Choose one.*

${options}

**2.** Which two? *Choose two.*

${options}

#### Single questions

**3.** A question alone? *Choose one.*

${options}

<details>
<summary>Answers</summary>

### Answers

**1. C.** Because. (A) is wrong. *Domain 2, Validation (2.1 Made Up).* Re-read: somewhere.

**2. B, D.** Because. *Domain 2, Validation (2.2 Made Up).* Re-read: somewhere.

**3. A.** Because. *Domain 4, Building (4.10 Made Up).* Re-read: somewhere.

</details>

## Submission checklist
`;

const mine = (...lines: string[]) => parseMyAnswers(["# My answers", "How I write them: `7.3: A`", "", "## Answers", "", ...lines].join("\n"));

describe("reading a step", () => {
	it("finds each question's key and objective", () => {
		const step = parseStep(7, README);
		expect(step.map((q) => [q.number, q.key, q.domain, q.objective])).toEqual([
			[1, ["C"], 2, "2.1"],
			[2, ["B", "D"], 2, "2.2"],
			[3, ["A"], 4, "4.10"],
		]);
	});

	it("keeps the whole case with its questions, and not with the single ones", () => {
		const [first, second, third] = parseStep(7, README);
		expect(first?.caseText).toContain("One oven is broken");
		expect(second?.caseText).toBe(first?.caseText);
		expect(third?.caseText).toBeUndefined();
	});

	it("never carries an answer in the question's text", () => {
		for (const q of parseStep(7, README)) expect(q.text).not.toMatch(/Because|Re-read|Domain/);
	});

	it("stops when a question has no answer, rather than leaving it out", () => {
		expect(() => parseStep(7, README.replace(/\*\*3\. A\.\*\*.*\n/, ""))).toThrow(/7\.3/);
	});

	it("stops when the domain and the objective disagree", () => {
		expect(() => parseStep(7, README.replace("*Domain 4, Building", "*Domain 5, Building"))).toThrow(/7\.3/);
	});
});

describe("scoring my answers", () => {
	const questions = parseStep(7, README);

	it("scores a choose-one key", () => {
		expect(scoreSteps(questions, mine("7.1: C"), [7]).steps[0]).toMatchObject({ right: 1, answered: 1, questions: 3 });
		expect(scoreSteps(questions, mine("7.1: A"), [7]).steps[0]).toMatchObject({ right: 0, answered: 1 });
	});

	it("scores a choose-two key in either order, and only when both match", () => {
		for (const [line, right] of [["7.2: B, D", 1], ["7.2: D, B", 1], ["7.2: B, C", 0], ["7.2: B", 0]] as const)
			expect(scoreSteps(questions, mine(line), [7]).steps[0]?.right, line).toBe(right);
	});

	it("marks a step without answers as missing, not as zero", () => {
		const result = scoreSteps(questions, mine("7.1: C"), [7, 8]);
		expect(result.steps.find((s) => s.step === 8)?.missing).toBe(true);
		expect(result.steps.find((s) => s.step === 7)?.missing).toBe(false);
	});

	it("adds up by domain and by objective", () => {
		const result = scoreSteps(questions, mine("7.1: C", "7.2: A, B", "7.3: A"), [7]);
		expect(result.domains).toEqual([
			{ id: "2", right: 1, answered: 2 },
			{ id: "4", right: 1, answered: 1 },
		]);
		expect(result.objectives.map((o) => o.id)).toEqual(["2.1", "2.2", "4.10"]);
	});

	it("reports a malformed line, and guesses nothing from it", () => {
		const answers = mine("7.1 C", "7.2: B D", "7.3: E", "7.1: C");
		expect(answers.problems).toHaveLength(3);
		expect([...answers.answers.keys()]).toEqual(["7.1"]);
	});

	it("reports the same question answered twice, and counts neither", () => {
		const answers = mine("7.1: C", "7.1: A");
		expect(answers.problems).toHaveLength(1);
		expect(answers.answers.size).toBe(0);
	});

	it("reports an answer to a question that doesn't exist", () => {
		expect(scoreSteps(questions, mine("7.9: A"), [7]).problems.join()).toMatch(/7\.9/);
	});
});

describe("the diagnostic", () => {
	const bank = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((domain) =>
		Array.from({ length: 20 }, (_, i) => ({
			step: domain,
			number: i + 1,
			key: ["A" as const],
			domain,
			objective: `${domain}.1`,
			text: `Question ${domain}-${i + 1}? *Choose one.*`,
			...(i < 4 ? { caseText: `#### Case 1: Case of ${domain}` } : {}),
		})),
	);

	it("has counts that add up to 35", () => {
		expect(Object.values(DIAGNOSTIC_COUNTS).reduce((a, b) => a + b, 0)).toBe(35);
	});

	it("draws 35 different questions in the guide's proportions", () => {
		const drawn = drawDiagnostic(bank, "seed");
		expect(new Set(drawn.map((q) => `${q.step}.${q.number}`)).size).toBe(35);
		for (const [domain, count] of Object.entries(DIAGNOSTIC_COUNTS))
			expect(drawn.filter((q) => q.domain === Number(domain))).toHaveLength(count);
	});

	it("draws the same set for the same seed, and another for another seed", () => {
		expect(drawDiagnostic(bank, "a")).toEqual(drawDiagnostic(bank, "a"));
		expect(drawDiagnostic(bank, "a")).not.toEqual(drawDiagnostic(bank, "b"));
	});

	it("copies the case above a question that comes from one", () => {
		const page = renderDiagnostic(parseStep(7, README).slice(1), "seed");
		expect(page.indexOf("One oven is broken")).toBeGreaterThan(-1);
		expect(page.indexOf("One oven is broken")).toBeLessThan(page.indexOf("Which two?"));
		expect(page).toContain("**1.** Which two?");
		expect(page).toContain("**2.** A question alone?");
		expect(page).not.toMatch(/Because|### Answers/);
	});

	it("marks where a case ends, so that a single question doesn't look like part of it", () => {
		const page = renderDiagnostic(parseStep(7, README).slice(1), "seed");
		const between = page.slice(page.indexOf("Which two?"), page.indexOf("A question alone?"));
		expect(between).toContain("#### Single question");
	});

	it("scores by domain, and counts an unanswered question as wrong", () => {
		const drawn = parseStep(7, README);
		const result = scoreDiagnostic(drawn, parseMyAnswers("## Answers\n\n1: C\n3: B", "diagnostic"));
		expect(result.domains).toEqual([
			{ id: "2", right: 1, questions: 2 },
			{ id: "4", right: 0, questions: 1 },
		]);
		expect(result.missed.map((m) => [m.number, m.objective])).toEqual([[2, "2.2"], [3, "4.10"]]);
	});
});
