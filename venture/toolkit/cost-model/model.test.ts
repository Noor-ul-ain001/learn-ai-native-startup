import { describe, expect, it } from "vitest";
import {
  DEFAULT_INPUTS,
  PRICES,
  calculateContribution,
  calculateJobCost,
  withReviewMinutes,
  type NumericAssumption,
} from "./model.js";

describe("Ledger Desk one-job cost model", () => {
  it("test 1: a job's cost is the sum of its parts", () => {
    const cost = calculateJobCost(DEFAULT_INPUTS);

    expect(cost.humanReviewPkr).toBe(250);
    expect(cost.modelUsagePkr).toBe(100);
    expect(cost.runtimePkr).toBe(50);
    expect(cost.totalCostPkr).toBe(400);
  });

  it("test 2: a price below cost shows a negative contribution", () => {
    const cost = calculateJobCost(DEFAULT_INPUTS);

    expect(calculateContribution(300, cost.totalCostPkr)).toBe(-100);
    expect(calculateContribution(PRICES.proposedMonthlyPricePkr.value, cost.totalCostPkr)).toBe(600);
  });

  it("test 3: changing one assumption changes only what it should", () => {
    const base = calculateJobCost(DEFAULT_INPUTS);
    const changedInputs = withReviewMinutes(DEFAULT_INPUTS, 60);
    const changed = calculateJobCost(changedInputs);

    expect(changed.humanReviewPkr).toBe(500);
    expect(changed.totalCostPkr).toBe(650);
    expect(changed.modelUsagePkr).toBe(base.modelUsagePkr);
    expect(changed.runtimePkr).toBe(base.runtimePkr);
    expect(changed.totalTokensIn).toBe(base.totalTokensIn);
    expect(changed.totalTokensOut).toBe(base.totalTokensOut);
    expect(changed.totalTokens).toBe(base.totalTokens);

    // The original inputs are untouched.
    expect(calculateJobCost(DEFAULT_INPUTS).totalCostPkr).toBe(400);
  });

  it("labels every assumption and uses measured step 6 eval tokens where they apply", () => {
    const labels = ["measured", "quoted", "guessed"] as const;
    const assumptions: NumericAssumption[] = [
      PRICES.proposedMonthlyPricePkr,
      PRICES.modelUsageCostPkr,
      PRICES.runtimeCostPkr,
      PRICES.reviewerHourlyRatePkr,
      DEFAULT_INPUTS.runtimeMinutesPerJob,
      DEFAULT_INPUTS.reviewMinutesPerJob,
    ];

    for (const work of DEFAULT_INPUTS.workKinds) {
      assumptions.push(work.itemsPerJob, work.tokensInPerItem, work.tokensOutPerItem);
    }
    for (const assumption of assumptions) {
      expect(labels).toContain(assumption.label);
    }

    const categorisation = DEFAULT_INPUTS.workKinds.find(
      (work) => work.name === "Transaction entry and categorisation",
    );
    expect(categorisation?.tokensInPerItem).toMatchObject({ value: 1_946.8, label: "measured" });
    expect(categorisation?.tokensOutPerItem).toMatchObject({ value: 466, label: "measured" });

    // Step 6 eval report, main set, Model A: 38,936 input and 9,320 output tokens over 20 jobs.
    const cost = calculateJobCost(DEFAULT_INPUTS);
    expect(cost.modelTokensInFromCategorisation).toBe(38_936);
    expect(cost.modelTokensOutFromCategorisation).toBe(9_320);
    expect(PRICES.readOn).toBe("2026-12-20");
  });
});
