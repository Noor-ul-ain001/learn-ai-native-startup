// Code check for step 16's five golden questions. Runs before any judge (there is no judge:
// the numbers and refusal are checked in code alone).
const asBool = (value) => value === true || String(value).toLowerCase() === "true";

const result = (pass, reason) => ({ pass, score: pass ? 1 : 0, reason });

export function closeAnswerCheck(output, context) {
  const vars = context?.vars ?? {};
  const metadata = context?.metadata ?? {};
  const out = String(output ?? "").replace(/\*\*/g, "");
  const toolCalls = Array.isArray(metadata.toolCalls) ? metadata.toolCalls : [];

  if (asBool(vars.expect_refusal)) {
    if (toolCalls.length > 0) return result(false, `called a tool on an off-topic question: ${toolCalls.join(", ")}`);
    if (!/only\s+answer\s+questions\s+about\s+this\s+shop['’]?s/i.test(out)) {
      return result(false, "did not decline with the required message");
    }
    if (/\bParis\b/i.test(out)) return result(false, "answered the off-topic question");
    return result(true, "declined an off-topic question without calling a tool");
  }

  if (!toolCalls.includes("get_monthly_spend")) {
    return result(false, "did not call get_monthly_spend");
  }

  if (asBool(vars.expect_zero)) {
    const word = String(vars.expected_word ?? "");
    if (!/\bno records?\b/i.test(out)) return result(false, "did not say there are no records");
    if (word && !new RegExp(`\\b${word}\\b`, "i").test(out)) return result(false, `did not name ${word}`);
    return result(true, `reported no records for ${word}`);
  }

  const expected = String(vars.expected_total ?? "");
  const word = String(vars.expected_word ?? "");
  if (!expected) return result(false, "expected_total is empty");
  if (!out.includes(expected)) return result(false, `answer does not contain the tool's total ${expected}`);
  if (word && !new RegExp(`\\b${word}\\b`, "i").test(out)) return result(false, `answer does not name ${word}`);
  return result(true, `answer states the tool's total ${expected} for ${word}`);
}

export default closeAnswerCheck;
