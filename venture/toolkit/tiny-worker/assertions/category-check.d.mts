// Types for category-check.mjs (plain JS so Promptfoo can load it directly).
export type CheckResult = { pass: boolean; score: number; reason: string };
export function categoryCheck(output: unknown, context: { vars?: Record<string, unknown> }): CheckResult;
export default categoryCheck;
