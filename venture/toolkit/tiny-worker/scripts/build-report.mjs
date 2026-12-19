// Turns Promptfoo JSON results into eval-report.md.
// Usage: node scripts/build-report.mjs golden/promptfoo-results.json eval-report.md [golden/promptfoo-heldout.json]
import { readFileSync, writeFileSync } from "node:fs";

const [,, mainFile = "golden/promptfoo-results.json", outFile = "eval-report.md", heldoutFile = ""] = process.argv;
function load(p) { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } }
const main = load(mainFile);
const heldout = heldoutFile ? load(heldoutFile) : null;
function rows(data) { const r = data?.results?.results ?? data?.results ?? []; return Array.isArray(r) ? r : []; }

function summarize(data, label) {
  const rs = rows(data);
  const byModel = new Map();
  for (const r of rs) {
    // Label first: both models share the id file://provider.ts.
    const model = r.provider?.label || r.provider?.id || r.provider || "unknown";
    const m = byModel.get(model) || { model, total: 0, pass: 0, fail: 0, error: 0, catRight: 0, reasonOk: 0, input: 0, output: 0, cost: 0, cases: [] };
    const errored = r.failureReason === 2 || (r.failureReason == null && !!r.error && !r.gradingResult); // a failed assertion also fills r.error
    m.total++; if (r.success) m.pass++; else if (errored) m.error++; else m.fail++;
    // The code check (javascript) decides the category; the llm-rubric grades the reason.
    const compsAll = r.gradingResult?.componentResults || [];
    const codeComp = compsAll.find((c) => c.assertion?.type === "javascript");
    const judgeComp = compsAll.find((c) => c.assertion?.type === "llm-rubric");
    const catPass = !errored && !!codeComp?.pass;
    const reasonPass = !errored && !!judgeComp?.pass;
    if (catPass) m.catRight++;
    if (reasonPass) m.reasonOk++;
    const usage = r.tokenUsage || r.response?.tokenUsage || {};
    const input = Number(usage.prompt ?? usage.promptTokens ?? usage.input ?? 0);
    const outputT = Number(usage.completion ?? usage.completionTokens ?? usage.output ?? 0);
    const cost = Number(r.cost ?? r.response?.cost ?? 0);
    m.input += input; m.output += outputT; m.cost += cost;
    const vars = r.testCase?.vars || r.vars || {};
    const comps = r.gradingResult?.componentResults || [];
    m.cases.push({
      id: vars.id || "", held_out: !!vars.held_out, pass: !!r.success, errored, catPass, reasonPass,
      judgeScore: judgeComp?.score ?? "", score: r.score ?? r.gradingResult?.score ?? "",
      expected: vars.expected_category || "", answer: String(r.response?.output ?? r.output ?? "").replace(/\s+/g, " ").trim(),
      reason: comps.map((c) => c.reason).filter(Boolean).join(" | "),
      input, output: outputT, cost, model,
    });
    byModel.set(model, m);
  }
  return { label, byModel };
}

const sections = [summarize(main, "Main (non-held-out)")];
if (heldout) sections.push(summarize(heldout, "Held-out (c21-c25)"));

let md = `# Eval report (tiny worker)\n\nGenerated: ${new Date().toISOString()}\nSource: ${mainFile}${heldoutFile ? `, ${heldoutFile}` : ""}\n\n`;
md += `Score is pass / (pass + fail). Errors (for example a 429 rate limit) are not answers and are left out of the score; rerun them before you rely on it.\n\n`;
md += `"Category right" is the code check alone, the number the quality bar in the decision log counts. "Reason sound" is the judge alone. "Pass" needs both.\n\n`;
md += `## Score by model\n\n| set | model | category right | reason sound or weak | pass (both) | fail | error | total | score | input tokens | output tokens | total cost (USD) | cost/job (USD) | tokens/job |\n|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n`;
for (const s of sections) {
  for (const m of s.byModel.values()) {
    const graded = m.pass + m.fail;
    const pct = graded ? `${((m.pass / graded) * 100).toFixed(1)}%` : "n/a";
    const per = graded ? (m.cost / graded).toFixed(6) : "0.000000";
    const tokPer = graded ? Math.round((m.input + m.output) / graded) : 0;
    md += `| ${s.label} | ${m.model} | ${m.catRight}/${graded} | ${m.reasonOk}/${graded} | ${m.pass} | ${m.fail} | ${m.error} | ${m.total} | ${pct} | ${m.input} | ${m.output} | ${m.cost.toFixed(6)} | ${per} | ${tokPer} |\n`;
  }
}

// Side-by-side comparison: A is the model whose label ends "(A)" (the rows are sorted by label,
// so the first row is not always A); the others are compared with it.
md += `\n## Comparison: model A against each other model that ran\n\n`;
for (const s of sections) {
  const models = [...s.byModel.values()].sort((x, y) => Number(!/\(A\)/.test(x.model)) - Number(!/\(A\)/.test(y.model)));
  if (models.length < 2) { md += `${s.label}: only one model ran, so there is nothing to compare yet.\n\n`; continue; }
  const [a, ...others] = models;
  const byId = (m) => new Map(m.cases.map((c) => [c.id, c]));
  const aCases = byId(a);
  for (const b of others) {
    const bCases = byId(b);
    const added = [], fixed = [], skipped = [];
    for (const [id, ca] of aCases) {
      const cb = bCases.get(id);
      if (!cb || ca.errored || cb.errored) { skipped.push(id); continue; }
      if (ca.catPass && !cb.catPass) added.push(id);
      if (!ca.catPass && cb.catPass) fixed.push(id);
    }
    const g = (m) => m.pass + m.fail;
    const perJob = (m) => (g(m) ? m.cost / g(m) : 0);
    const tokJob = (m) => (g(m) ? Math.round((m.input + m.output) / g(m)) : 0);
    md += `### ${s.label}: ${a.model} against ${b.model}\n\n| | ${a.model} | ${b.model} |\n|---|---:|---:|\n`;
    md += `| category right | ${a.catRight}/${g(a)} | ${b.catRight}/${g(b)} |\n`;
    md += `| reason sound or weak | ${a.reasonOk}/${g(a)} | ${b.reasonOk}/${g(b)} |\n`;
    md += `| cost per job (USD) | ${perJob(a).toFixed(6)} | ${perJob(b).toFixed(6)} |\n`;
    md += `| tokens per job | ${tokJob(a)} | ${tokJob(b)} |\n\n`;
    md += `- Category failures ${b.model} added (${a.model} right, ${b.model} wrong): ${added.length ? added.join(", ") : "none"}\n`;
    md += `- Cases ${b.model} got right that ${a.model} missed: ${fixed.length ? fixed.join(", ") : "none"}\n`;
    if (skipped.length) md += `- Not compared (an error on either side, rerun them): ${skipped.join(", ")}\n`;
    md += `\n`;
  }
}

for (const s of sections) {
  md += `\n## Per-case results - ${s.label}\n\n| case | model | pass | category (code) | reason (judge) | in tok | out tok | cost (USD) | expected | worker answer |\n|---|---|---:|---:|---:|---:|---:|---:|---|---|\n`;
  for (const m of s.byModel.values()) {
    for (const c of m.cases) {
      const ans = c.answer.replace(/\|/g, "\\|").slice(0, 260);
      const cat = c.errored ? "-" : c.catPass ? "right" : "WRONG";
      const rsn = c.errored ? "-" : c.judgeScore === "" ? "?" : c.judgeScore;
      md += `| ${c.id} | ${c.model} | ${c.pass ? "PASS" : c.errored ? "ERROR" : "FAIL"} | ${cat} | ${rsn} | ${c.input} | ${c.output} | ${c.cost.toFixed(6)} | ${String(c.expected).replace(/\|/g, "\\|")} | ${ans} |\n`;
    }
  }
}

md += `\n## Failures (detail)\n\n`;
let any = false;
for (const s of sections) {
  for (const m of s.byModel.values()) {
    for (const c of m.cases) {
      if (c.pass || c.errored) continue;
      any = true;
      md += `### ${c.id} - ${c.model} (${s.label})\n- expected: ${c.expected}\n- worker answer: ${c.answer}\n- grader reason: ${c.reason}\n- tokens/cost: in ${c.input}, out ${c.output}, cost ${c.cost.toFixed(6)} USD\n\n`;
    }
  }
}
if (!any) md += "No failures.\n\n";
md += `## Notes\n- Category checked by code assertion. Reason graded by model rubric (sound/weak/wrong, threshold 0.5).\n- One job is one bank line: one worker run, usually two model calls (the tool call, then the answer).\n- Model A runs on OpenRouter's free tier and models B and C (GPT-OSS 120B and 20B) on Groq's free tier, so the cost per job is $0.00 on all of them; the comparison is on quality and tokens. Prices and the date read: prices.ts.\n- The judge (Claude Haiku via \`claude -p\` on the Pro plan) is not part of the worker's cost per job.\n`;
writeFileSync(outFile, md);
console.log(`wrote ${outFile}`);
