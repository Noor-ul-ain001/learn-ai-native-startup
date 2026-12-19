// Runs the step 6 eval for one model at a time, so it fits OpenRouter's free daily quota
// (about 50 requests a day; one model on all 20 cases is about 40, two calls a job).
//
//   node scripts/run-eval.mjs A          day 1: model A, main (15) then held-out (5)
//   node scripts/run-eval.mjs B          day 2: model B, the same cases
//   node scripts/run-eval.mjs A retry    rerun only A's errored cases (for example a 429)
//   node scripts/run-eval.mjs report     merge every run into eval-report.md
//
// Results go to golden/runs/{main,heldout}-{A,B}[-retry-N].json. A retry only fills
// errored rows; it never replaces a real answer (see merge-runs.mjs).
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";

const MODELS = { A: "ultra", B: "gpt-oss-120b", C: "gpt-oss-20b" }; // regex on the provider id (tiny-worker:<model>)
const SETS = [
  { name: "main", config: "promptfooconfig.yaml" },
  { name: "heldout", config: "promptfooconfig.heldout.yaml" },
];
const RUNS = "golden/runs";

const run = (cmd, args) => {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  // Promptfoo exits non-zero when any test fails; that is a result, not a crash.
  return spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
};

const [, , what, mode] = process.argv;

if (what === "report") {
  const files = readdirSync(RUNS);
  // Grade every saved answer with today's code check first (no model call; see regrade.mjs).
  const runFiles = files.filter((f) => /^(main|heldout)-[ABC](-retry-\d+)?\.json$/.test(f)).map((f) => `${RUNS}/${f}`);
  if (runFiles.length) run("node", ["scripts/regrade.mjs", ...runFiles]);
  for (const set of SETS) {
    const mine = files.filter((f) => new RegExp(`^${set.name}-[ABC](-retry-\\d+)?\\.json$`).test(f)).sort();
    if (mine.length === 0) { console.log(`no ${set.name} runs yet`); continue; }
    const out = set.name === "main" ? "golden/promptfoo-results.json" : "golden/promptfoo-heldout.json";
    run("node", ["scripts/merge-runs.mjs", out, ...mine.map((f) => `${RUNS}/${f}`)]);
  }
  const heldout = existsSync("golden/promptfoo-heldout.json") ? ["golden/promptfoo-heldout.json"] : [];
  run("node", ["scripts/build-report.mjs", "golden/promptfoo-results.json", "eval-report.md", ...heldout]);
  process.exit(0);
}

const filter = MODELS[what];
if (!filter) {
  console.error("usage: node scripts/run-eval.mjs A|B [retry]  or  node scripts/run-eval.mjs report");
  process.exit(1);
}

for (const set of SETS) {
  const base = `${RUNS}/${set.name}-${what}.json`;
  const common = [
    "promptfoo", "eval", "-c", set.config,
    "--filter-providers", filter,
    "--env-file", ".env",
    "--max-concurrency", "1", "--delay", "4000",
    "--no-cache", "--no-progress-bar", "--no-table",
  ];
  if (mode === "retry") {
    if (!existsSync(base)) { console.log(`skip ${set.name}: no ${base} to retry from`); continue; }
    const done = readdirSync(RUNS).filter((f) => f.startsWith(`${set.name}-${what}-retry-`)).length;
    // Retry from the latest file: its errors are the ones still left.
    const from = done ? `${RUNS}/${set.name}-${what}-retry-${done}.json` : base;
    run("npx", [...common, "--filter-errors-only", from, "-o", `${RUNS}/${set.name}-${what}-retry-${done + 1}.json`]);
  } else {
    run("npx", [...common, "-o", base]);
  }
}
console.log(`\nDone. Next: node scripts/run-eval.mjs report  (then npx promptfoo view)`);
