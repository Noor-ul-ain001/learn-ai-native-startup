// What one closed month leaves when an assumption changes (step 36). The base is first-price.md.
export interface Job { readonly price: number; readonly reviewMinutes: number; readonly reviewerPerHour: number; readonly model: number; readonly runtime: number }
export const BASE: Job = { price: 1000, reviewMinutes: 30, reviewerPerHour: 500, model: 100, runtime: 50 };

export const costOf = (j: Job) => (j.reviewMinutes / 60) * j.reviewerPerHour + j.model + j.runtime;
export const leaves = (j: Job) => j.price - costOf(j);
/** The lowest price that leaves this share of itself: cost ÷ (1 − margin), rounded up to a whole rupee. */
export const priceFloor = (j: Job, margin: number) => Math.ceil(costOf(j) / (1 - margin) - 1e-9);
/** Review minutes at which a month leaves nothing. */
export const breakEvenMinutes = (j: Job) => ((j.price - j.model - j.runtime) / j.reviewerPerHour) * 60;

export const sensitivity = (base: Job = BASE) =>
	(Object.keys(base) as (keyof Job)[]).map((assumption) => {
		const at = (factor: number) => leaves({ ...base, [assumption]: base[assumption] * factor });
		return { assumption, half: at(0.5), base: leaves(base), double: at(2) };
	});

/** Paying customers' worth against what winning them cost. Null when there is no customer to divide by. */
export function unitEconomics(i: { outreachPkr: number; customersWon: number; contributionPerMonth: number; monthsStayed: number }) {
	const cac = i.customersWon > 0 ? i.outreachPkr / i.customersWon : null;
	const ltv = i.contributionPerMonth * i.monthsStayed;
	return { cac, ltv, paybackMonths: cac !== null && i.contributionPerMonth > 0 ? cac / i.contributionPerMonth : null, ltvToCac: cac ? ltv / cac : null };
}
