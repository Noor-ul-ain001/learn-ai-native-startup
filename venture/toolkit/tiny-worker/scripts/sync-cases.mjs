// Copies golden/cases.jsonl into the Promptfoo test files:
//   golden/cases.promptfoo.jsonl  all cases (25 since 2026-12-18)
//   golden/cases.eval.jsonl       cases with held_out false (promptfooconfig.yaml)
//   golden/cases.heldout.jsonl    cases with held_out true (promptfooconfig.heldout.yaml)
// Edit only golden/cases.jsonl, then run: node scripts/sync-cases.mjs
import { readFileSync, writeFileSync } from "node:fs";

const src = "golden/cases.jsonl";
const cases = readFileSync(src, "utf8")
  .trim()
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line));

// Promptfoo turns an array var into one test per value (c20 ran twice on 2026-12-18), so
// arrays are written as comma strings. assertions/category-check.mjs reads either form.
const flat = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v]));

const write = (file, list) => {
  writeFileSync(file, list.map((c) => JSON.stringify({ vars: flat(c) })).join("\n") + "\n");
  console.log(`synced ${list.length} cases -> ${file}`);
};

write("golden/cases.promptfoo.jsonl", cases);
write("golden/cases.eval.jsonl", cases.filter((c) => c.held_out !== true));
write("golden/cases.heldout.jsonl", cases.filter((c) => c.held_out === true));
