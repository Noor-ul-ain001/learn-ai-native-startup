// The made-up November 2026 records from spec.md: one shop, six rows, no real data anywhere.
// This is the spec's table in code so the tests and the read-only tool read the same rows.
// The tool itself (get_monthly_spend) comes in instruction 4, with the workers.
export const NOVEMBER = [
	{ date: "2026-11-01", category: "rent", amount: 35_000 },
	{ date: "2026-11-03", category: "supplies", amount: 12_450 },
	{ date: "2026-11-05", category: "utilities", amount: 7_200 },
	{ date: "2026-11-11", category: "supplies", amount: 18_900 },
	{ date: "2026-11-24", category: "supplies", amount: 11_000 },
	{ date: "2026-11-30", category: "wages", amount: 28_000 },
] as const;
