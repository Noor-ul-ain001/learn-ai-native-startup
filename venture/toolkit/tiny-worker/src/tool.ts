// The worker's one tool: look up the made-up bakery's chart of accounts.
// All data here is invented: no real business, person or customer.

// The five kinds of account in double-entry bookkeeping. The model may only ask for one of these.
export const ACCOUNT_TYPES = ["income", "expense", "asset", "liability", "equity"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

type Account = { code: string; name: string; type: AccountType; description: string };

// Made-up chart of accounts for "Sunrise Crumb Bakery". The model must pick from this list, not invent a category.
const CHART: Account[] = [
  { code: "4000", name: "Sales - Bread", type: "income", description: "Loaves sold over the counter and wholesale" },
  { code: "4010", name: "Sales - Cakes and Pastries", type: "income", description: "Cakes, pastries and custom orders, once delivered" },
  { code: "4090", name: "Sales Returns and Refunds", type: "income", description: "Refunds paid back to customers for sales already delivered; reduces sales, not an expense. A refund of a deposit for an order never delivered reduces 2100 Customer Advances instead, so if the bank line doesn't say which, ask the owner" },
  { code: "5000", name: "Flour and Ingredients", type: "expense", description: "Flour, sugar, butter, yeast and other baking ingredients" },
  { code: "5010", name: "Packaging", type: "expense", description: "Boxes, bags and labels" },
  { code: "6000", name: "Rent", type: "expense", description: "Shop and kitchen rent" },
  { code: "6010", name: "Utilities", type: "expense", description: "Electricity, gas and water" },
  { code: "6020", name: "Oven Repairs and Maintenance", type: "expense", description: "Servicing and repairing kitchen equipment" },
  { code: "6030", name: "Wages", type: "expense", description: "Staff pay" },
  { code: "1000", name: "Bank - Current Account", type: "asset", description: "The bakery's main bank account" },
  { code: "1010", name: "Bank - Savings Account", type: "asset", description: "The bakery's own savings account; a transfer here from the current account is not an expense. A bank line alone doesn't show whether the savings account is the bakery's or the owner's personal one (owner's drawings), so confirm with the owner or the statement before booking it here" },
  { code: "1020", name: "Cash on Hand", type: "asset", description: "Petty cash the bakery keeps; withdrawing it is not an expense until it is spent, with a receipt" },
  { code: "1200", name: "Kitchen Equipment", type: "asset", description: "Ovens, mixers and other equipment owned" },
  { code: "2000", name: "Accounts Payable", type: "liability", description: "Bills owed to suppliers" },
  { code: "2100", name: "Customer Advances", type: "liability", description: "Deposits customers paid for orders not yet delivered. Refunding such a deposit reduces this account, not sales (4090)" },
  { code: "3000", name: "Owner's Equity", type: "equity", description: "Money the owner has put into the business" },
  { code: "3100", name: "Owner's Drawings", type: "equity", description: "Money or goods the owner took out for personal use; not a business expense" },
];

// The tool's description, in the OpenAI-style format OpenRouter uses. The model reads this to decide when and how to call it.
export const lookupCategoriesTool = {
  type: "function",
  function: {
    name: "lookupCategories",
    description: "List the bakery's chart of accounts. Use it before suggesting a category, so the category is a real account. Ask for all accounts (the default) unless you are sure which type the line belongs to: a line can belong to an income, asset, liability or equity account, not only an expense.",
    parameters: {
      type: "object",
      properties: { type: { type: "string", enum: ["all", ...ACCOUNT_TYPES], description: "Which type of account to list; \"all\" (the default) lists the whole chart" } },
      required: [],
      additionalProperties: false,
    },
  },
} as const;

// Runs the tool. The model's arguments arrive as a JSON string, so we parse and check them
// instead of trusting them: a bad request becomes an error message the model can read, not a crash.
export function lookupCategories(argsJson: string): { ok: boolean; result: string } {
  let args: unknown;
  try {
    args = JSON.parse(argsJson);
  } catch {
    return { ok: false, result: "Arguments were not valid JSON." };
  }
  // Founder decision 2026-12-18 (step 6): no type, or "all", lists the whole chart (17 accounts).
  const type = (args as { type?: unknown } | null)?.type ?? "all";
  if (type === "all") return { ok: true, result: JSON.stringify(CHART) };
  if (!ACCOUNT_TYPES.includes(type as AccountType)) {
    return { ok: false, result: `"type" must be one of: all, ${ACCOUNT_TYPES.join(", ")}.` };
  }
  return { ok: true, result: JSON.stringify(CHART.filter((a) => a.type === type)) };
}
