// Merges batch runs (golden/runs/*.json) into one results file for build-report.mjs.
// Usage: node scripts/merge-runs.mjs <out.json> <run1.json> [run2.json ...]
// Keeps one row per (case id, model). A later batch replaces an earlier row for the
// same case and model only if the earlier one errored (for example a 429), so a rerun
// of errored cases fills the gaps without overwriting real answers.
import { readFileSync, writeFileSync } from "node:fs";

const [,, outFile, ...inFiles] = process.argv;
if (!outFile || inFiles.length === 0) {
  console.error("usage: node scripts/merge-runs.mjs <out.json> <run1.json> [run2.json ...]");
  process.exit(1);
}

const rowsOf = (d) => { const r = d?.results?.results ?? d?.results ?? []; return Array.isArray(r) ? r : []; };
const modelOf = (r) => r.provider?.label || r.provider?.id || String(r.provider ?? "unknown");
// Promptfoo puts a failed assertion's reason in r.error too; only failureReason 2 (or an error with no
// grading at all) is a real error such as a 429.
const isError = (r) => r.failureReason === 2 || (r.failureReason == null && !!r.error && !r.gradingResult);

const byKey = new Map();
for (const f of inFiles) {
  let data;
  try { data = JSON.parse(readFileSync(f, "utf8")); } catch (e) { console.error(`skip ${f}: ${e.message}`); continue; }
  for (const r of rowsOf(data)) {
    const id = r.testCase?.vars?.id || r.vars?.id || "";
    const key = `${id}::${modelOf(r)}`;
    const prev = byKey.get(key);
    if (!prev || isError(prev)) byKey.set(key, r);
  }
}

const rows = [...byKey.values()].sort((a, b) => {
  const ia = a.testCase?.vars?.id || a.vars?.id || "", ib = b.testCase?.vars?.id || b.vars?.id || "";
  return ia.localeCompare(ib) || modelOf(a).localeCompare(modelOf(b));
});
const stats = {
  successes: rows.filter((r) => r.success).length,
  failures: rows.filter((r) => !r.success && !isError(r)).length,
  errors: rows.filter(isError).length,
};
writeFileSync(outFile, JSON.stringify({ merged_from: inFiles, results: { stats, results: rows } }, null, 2));
console.log(`wrote ${outFile}: ${rows.length} rows (${stats.successes} pass, ${stats.failures} fail, ${stats.errors} error)`);
const ids = new Set(rows.map((r) => r.testCase?.vars?.id || r.vars?.id));
console.log(`cases covered: ${[...ids].sort().join(", ")}`);
