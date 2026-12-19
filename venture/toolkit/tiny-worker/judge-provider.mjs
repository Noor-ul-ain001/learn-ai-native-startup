// Judge provider for the model-graded rubric (reason: sound / weak / wrong).
// Runs Claude through Claude Code's headless mode (`claude -p`) on the founder's
// Claude subscription login, so judge calls use plan limits, not a paid API key.
//
// Cost guards (it refuses to run rather than risk a bill):
//   1. Before the first call it checks `claude auth status`: the login must be the
//      claude.ai subscription (authMethod "claude.ai"), never an API key or a cloud provider.
//   2. Every call runs with ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN and the Bedrock /
//      Vertex / Foundry switches removed from its environment, so a key added later
//      can never be picked up.
//   3. Never add --bare: in bare mode Claude Code uses ANTHROPIC_API_KEY only.
//
// No tools, no MCP servers, no saved session, and it runs from the system temp folder
// so the repo's CLAUDE.md is not loaded into the judge's context.
//
// `notionalApiCostUsd` in metadata is what the same tokens would cost on the API.
// It is not charged; the judge's cost is not part of the worker's cost per job.
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

const SYSTEM_PROMPT =
  "You are a strict grader for a bookkeeping AI's answers. Follow the rubric you are given exactly. " +
  "Reply with only the JSON object the rubric asks for: no code fences, no other text.";

const BLOCKED_ENV = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "CLAUDE_CODE_USE_BEDROCK",
  "CLAUDE_CODE_USE_VERTEX",
  "CLAUDE_CODE_USE_FOUNDRY",
];

const safeEnv = () => {
  const env = { ...process.env };
  for (const k of BLOCKED_ENV) delete env[k];
  return env;
};

let authChecked = null;
const checkSubscriptionLogin = () => {
  if (!authChecked) {
    authChecked = (async () => {
      const raw = execFileSync("claude", ["auth", "status"], { env: safeEnv(), encoding: "utf8" });
      const s = JSON.parse(raw);
      const ok = s.loggedIn && s.authMethod === "claude.ai" && s.apiProvider === "firstParty";
      if (!ok) {
        throw new Error(
          `Judge refused to run: Claude Code is not on a claude.ai subscription login ` +
            `(authMethod=${s.authMethod}, apiProvider=${s.apiProvider}). It would not be free.`,
        );
      }
      return s.subscriptionType;
    })();
  }
  return authChecked;
};

const runClaude = (prompt, model, timeoutMs) =>
  new Promise((resolve, reject) => {
    const args = [
      "-p",
      "--output-format", "json",
      "--model", model,
      "--system-prompt", SYSTEM_PROMPT,
      "--tools", "",
      "--strict-mcp-config",
      "--no-session-persistence",
    ];
    const child = spawn("claude", args, { cwd: tmpdir(), env: safeEnv(), windowsHide: true });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`claude -p timed out after ${timeoutMs} ms`));
    }, timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`claude -p exited ${code}: ${err.trim() || out.trim()}`));
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(new Error(`claude -p returned non-JSON: ${out.slice(0, 300)}`));
      }
    });
    child.stdin.end(prompt);
  });

export default class ClaudeSubscriptionJudge {
  constructor(options) {
    this.model = options?.config?.model || "haiku";
    this.timeoutMs = options?.config?.timeoutMs || 120000;
  }

  id() {
    return `claude-subscription-judge:${this.model}`;
  }

  async callApi(prompt) {
    try {
      const plan = await checkSubscriptionLogin();
      const r = await runClaude(String(prompt), this.model, this.timeoutMs);
      if (r.is_error) return { error: `claude -p error: ${r.result ?? r.subtype ?? "unknown"}` };
      const u = r.usage || {};
      const input = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      const output = u.output_tokens || 0;
      return {
        output: r.result ?? "",
        tokenUsage: { total: input + output, prompt: input, completion: output, numRequests: 1 },
        cost: 0,
        metadata: { judge: "claude -p", plan, model: this.model, notionalApiCostUsd: r.total_cost_usd ?? null },
      };
    } catch (e) {
      return { error: String(e?.message || e) };
    }
  }
}
