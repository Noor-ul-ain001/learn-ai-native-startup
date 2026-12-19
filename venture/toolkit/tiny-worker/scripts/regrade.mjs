// Re-applies the current code check (assertions/category-check.mjs) to saved run files, with no
// model call: the worker's answers and the judge's grades stay as they were.
// Usage: node scripts/regrade.mjs golden/runs/main-A.json [more run files ...]
//
// - The case fields come from golden/cases.jsonl by case id, not from the run file, so a run made
//   with an older case file (c20's must_mention split into two tests) is graded on today's rules.
// - The first time a file is regraded, the original is kept beside it as <name>.orig-check.json.
// - A row passes only if every assertion passes (the code check and the judge), as in Promptfoo.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import categoryCheck from "../assertions/category-check.mjs";

const cases = new Map(
  readFileSync("golden/cases.jsonl", "utf8").trim().split(/\r?\n/).filter(Boolean)
    .map((l) => JSON.parse(l)).map((c) => [c.id, c]),
);

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("usage: node scripts/regrade.mjs <run.json> [more ...]");
  process.exit(1);
}

for (const file of files) {
  const backup = file.replace(/\.json$/, ".orig-check.json");
  if (!existsSync(backup)) copyFileSync(file, backup);
  const data = JSON.parse(readFileSync(file, "utf8"));
  const rows = data.results?.results ?? [];
  const changes = [];
  for (const r of rows) {
    const g = r.gradingResult;
    const output = r.response?.output;
    if (!g?.componentResults || output == null) continue; // errored rows stay errored
    const id = r.testCase?.vars?.id ?? r.vars?.id;
    // Before 2026-12-18 an API failure came back as the answer text; mark those rows as errors (failureReason 2)
    // so they are left out of the score and a rerun can replace them.
    if (String(output).startsWith("[no answer] stop=api_error")) {
      if (r.failureReason !== 2) changes.push(`${id}: API error, now counted as an error, not an answer`);
      r.success = false; r.failureReason = 2; r.error = String(output);
      continue;
    }
    const vars = cases.get(id);
    if (!vars) { console.warn(`${file}: no case ${id} in golden/cases.jsonl, left as is`); continue; }
    const code = g.componentResults.find((c) => c.assertion?.type === "javascript");
    if (!code) continue;
    const before = r.success;
    const now = categoryCheck(output, { vars });
    Object.assign(code, { pass: now.pass, score: now.score, reason: now.reason });
    const all = g.componentResults;
    g.pass = all.every((c) => c.pass);
    g.score = all.reduce((s, c) => s + (c.score ?? 0), 0) / all.length;
    g.reason = all.filter((c) => !c.pass).map((c) => c.reason).join("; ") || "All assertions passed";
    r.success = g.pass;
    r.score = g.score;
    // Keep Promptfoo's own fields in step: failureReason 0 = pass, 1 = failed an assertion.
    r.failureReason = g.pass ? 0 : 1;
    if (g.pass) delete r.error; else r.error = g.reason;
    if (before !== r.success) changes.push(`${id}: ${before ? "pass" : "fail"} -> ${r.success ? "pass" : "fail"} (${now.reason})`);
  }
  if (data.results?.stats) {
    data.results.stats.successes = rows.filter((r) => r.success).length;
    data.results.stats.failures = rows.filter((r) => !r.success && !r.error).length;
  }
  writeFileSync(file, JSON.stringify(data, null, 2));
  console.log(`${file}: ${rows.filter((r) => r.success).length} of ${rows.length} rows pass`);
  for (const c of changes) console.log(`  ${c}`);
}
