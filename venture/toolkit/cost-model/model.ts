export type AssumptionLabel = "measured" | "quoted" | "guessed";

export interface NumericAssumption {
  readonly value: number;
  readonly label: AssumptionLabel;
  readonly source: string;
}

export interface TextAssumption {
  readonly value: string;
  readonly label: AssumptionLabel;
  readonly source: string;
}

export interface WorkKind {
  readonly name: string;
  readonly itemsPerJob: NumericAssumption;
  readonly mode: "model" | "plain-code";
  readonly tokensInPerItem: NumericAssumption;
  readonly tokensOutPerItem: NumericAssumption;
  readonly model: TextAssumption | null;
  readonly reviewedByPerson: string;
}

/**
 * Prices and unit-cost assumptions in one place, with the date they were read.
 * Everything here is a founder planning hypothesis unless stated otherwise.
 */
export const PRICES = {
  readOn: "2026-12-20",
  proposedMonthlyPricePkr: {
    value: 1_000,
    label: "guessed",
    source:
      "SPEC.md prices: first price to test, PKR 1,000 per closed month (time-anchored to INT-03 1-2 hours at a guessed PKR 500/hour; founder decision 2026-12-20; not yet validated with paying customers)",
  },
  modelUsageCostPkr: {
    value: 100,
    label: "guessed",
    source: "SPEC.md other costs: model usage cost placeholder per job",
  },
  runtimeCostPkr: {
    value: 50,
    label: "guessed",
    source: "SPEC.md other costs: runtime/infrastructure cost placeholder per job",
  },
  reviewerHourlyRatePkr: {
    value: 500,
    label: "guessed",
    source: "SPEC.md other costs: reviewer's hourly cost",
  },
} as const;

const STEP_6_EVAL_MAIN_A =
  "Step 6 eval report (tiny-worker), main set, Model A (nemotron-ultra-free): 20 jobs, 38,936 input tokens and 9,320 output tokens";

export const WORK_KINDS: readonly WorkKind[] = [
  {
    name: "Transaction entry and categorisation",
    itemsPerJob: {
      value: 20,
      label: "guessed",
      source: "SPEC.md parts of a job: 20 exception/unclear entries per job",
    },
    mode: "model",
    tokensInPerItem: {
      value: 1_946.8,
      label: "measured",
      source: `${STEP_6_EVAL_MAIN_A}; per item: 38,936 / 20 = 1,946.8 input tokens`,
    },
    tokensOutPerItem: {
      value: 466,
      label: "measured",
      source: `${STEP_6_EVAL_MAIN_A}; per item: 9,320 / 20 = 466 output tokens`,
    },
    model: {
      value: "nvidia/nemotron-3-ultra-550b-a55b:free",
      label: "measured",
      source: "Step 6 eval report Model A (main set, 19/20 right), OpenRouter free tier",
    },
    reviewedByPerson: "Yes, exceptions",
  },
  {
    name: "Recording transactions and updating balances",
    itemsPerJob: {
      value: 200,
      label: "guessed",
      source: "SPEC.md parts of a job: approximately 200 entries per month (estimated)",
    },
    mode: "plain-code",
    tokensInPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    tokensOutPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    model: null,
    reviewedByPerson: "Exception checks",
  },
  {
    name: "Monthly reconciliation and total calculation",
    itemsPerJob: {
      value: 1,
      label: "guessed",
      source: "SPEC.md parts of a job: one monthly close",
    },
    mode: "plain-code",
    tokensInPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    tokensOutPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    model: null,
    reviewedByPerson: "Yes",
  },
  {
    name: "Preparing customer statements",
    itemsPerJob: {
      value: 25,
      label: "guessed",
      source:
        "SPEC.md parts of a job: 20-30 customer statements per month; midpoint 25 used for the model",
    },
    mode: "plain-code",
    tokensInPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    tokensOutPerItem: {
      value: 0,
      label: "guessed",
      source: "SPEC.md parts of a job: plain code uses no model tokens",
    },
    model: null,
    reviewedByPerson: "Spot-check",
  },
  {
    name: "Explaining unusual transactions and producing a closing summary",
    itemsPerJob: {
      value: 1,
      label: "guessed",
      source: "SPEC.md parts of a job: one closing report",
    },
    mode: "model",
    tokensInPerItem: {
      value: 2_000,
      label: "guessed",
      source: "SPEC.md parts of a job: initial planning assumption",
    },
    tokensOutPerItem: {
      value: 500,
      label: "guessed",
      source: "SPEC.md parts of a job: initial planning assumption",
    },
    model: {
      value: "OpenRouter model (to be finalised)",
      label: "guessed",
      source: "SPEC.md parts of a job",
    },
    reviewedByPerson: "Yes",
  },
];

export interface CostModelInputs {
  readonly workKinds: readonly WorkKind[];
  readonly runtimeMinutesPerJob: NumericAssumption;
  readonly reviewMinutesPerJob: NumericAssumption;
  readonly reviewerHourlyRatePkr: NumericAssumption;
  readonly modelUsageCostPkr: NumericAssumption;
  readonly runtimeCostPkr: NumericAssumption;
  readonly proposedPricePkr: NumericAssumption;
}

export const DEFAULT_INPUTS: CostModelInputs = {
  workKinds: WORK_KINDS,
  runtimeMinutesPerJob: {
    value: 5,
    label: "guessed",
    source: "SPEC.md other costs: 5 minutes of processing time per job",
  },
  reviewMinutesPerJob: {
    value: 30,
    label: "guessed",
    source: "SPEC.md other costs: 30 review minutes per job",
  },
  reviewerHourlyRatePkr: PRICES.reviewerHourlyRatePkr,
  modelUsageCostPkr: PRICES.modelUsageCostPkr,
  runtimeCostPkr: PRICES.runtimeCostPkr,
  proposedPricePkr: PRICES.proposedMonthlyPricePkr,
};

export interface JobCost {
  readonly humanReviewPkr: number;
  readonly modelUsagePkr: number;
  readonly runtimePkr: number;
  readonly totalCostPkr: number;
  readonly totalItems: number;
  readonly modelWorkItems: number;
  readonly totalTokensIn: number;
  readonly totalTokensOut: number;
  readonly totalTokens: number;
  readonly modelTokensInFromCategorisation: number;
  readonly modelTokensOutFromCategorisation: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateJobCost(inputs: CostModelInputs = DEFAULT_INPUTS): JobCost {
  const humanReviewPkr = round2(
    (inputs.reviewMinutesPerJob.value / 60) * inputs.reviewerHourlyRatePkr.value,
  );
  const modelUsagePkr = round2(inputs.modelUsageCostPkr.value);
  const runtimePkr = round2(inputs.runtimeCostPkr.value);
  const totalCostPkr = round2(humanReviewPkr + modelUsagePkr + runtimePkr);

  const totalItems = inputs.workKinds.reduce(
    (sum, work) => sum + work.itemsPerJob.value,
    0,
  );
  const modelWorkItems = inputs.workKinds
    .filter((work) => work.mode === "model")
    .reduce((sum, work) => sum + work.itemsPerJob.value, 0);
  const totalTokensIn = round2(
    inputs.workKinds.reduce(
      (sum, work) => sum + work.itemsPerJob.value * work.tokensInPerItem.value,
      0,
    ),
  );
  const totalTokensOut = round2(
    inputs.workKinds.reduce(
      (sum, work) => sum + work.itemsPerJob.value * work.tokensOutPerItem.value,
      0,
    ),
  );

  const categorisation = inputs.workKinds.find(
    (work) => work.name === "Transaction entry and categorisation",
  );
  const modelTokensInFromCategorisation = round2(
    categorisation ? categorisation.itemsPerJob.value * categorisation.tokensInPerItem.value : 0,
  );
  const modelTokensOutFromCategorisation = round2(
    categorisation ? categorisation.itemsPerJob.value * categorisation.tokensOutPerItem.value : 0,
  );

  return {
    humanReviewPkr,
    modelUsagePkr,
    runtimePkr,
    totalCostPkr,
    totalItems,
    modelWorkItems,
    totalTokensIn,
    totalTokensOut,
    totalTokens: round2(totalTokensIn + totalTokensOut),
    modelTokensInFromCategorisation,
    modelTokensOutFromCategorisation,
  };
}

export function calculateContribution(pricePkr: number, costPkr: number): number {
  return round2(pricePkr - costPkr);
}

export function withReviewMinutes(
  inputs: CostModelInputs,
  minutes: number,
): CostModelInputs {
  return {
    ...inputs,
    reviewMinutesPerJob: {
      ...inputs.reviewMinutesPerJob,
      value: minutes,
    },
  };
}
