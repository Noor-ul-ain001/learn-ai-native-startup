# The PCSF-F blueprint and my evidence (step 52)

Built by my co-founder on 2027-01-02 from the [exam guide](../../docs/pcsf-f-exam-guide.md) and the [skills map](../../docs/pcsf-f-skills-map.md). It checked that every file named is in Git. **Each file shows that I did the work, not that I can explain it.** I open every file, then fill in **My rating** myself: *confident* (I have done it and could explain every choice), *shaky* (I have done it but couldn't defend every choice), or *not practised*.

## Domain 1. The AI-Native Founder's Toolkit (7 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **1.1** Working with an AI Teammate Under Human Control | 1, 3, 4 | `CLAUDE.md`, `venture/CLAUDE.md`. The rules my AI works under | - | confident |
| **1.2** Directing Code You Did Not Write | 3, 16 to 24 | `venture/toolkit/match-bank-line/SPEC.md`. Spec, failing tests and my review in the same folder | - | shaky |
| **1.3** Measuring and Costing an AI Worker | 2, 6, 13 | `venture/toolkit/tiny-worker/eval-report.md`. Golden set with held-out cases; the cost model is in `venture/toolkit/cost-model/` | - | confident |

## Domain 2. Idea Validation and Customer Discovery (12 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **2.1** Vertical, Beachhead and Business Model | 7 | `venture/docs/vertical-decision.md` | - | confident |
| **2.2** The Founding Pair and the Expert's Judgment | 8 | `venture/docs/founders.md`. Rules and who checked them: `venture/ksor/knowledge/rules/`, `venture/docs/review-contract.md` | No human expert has signed the rules | confident |
| **2.3** Problem Hypotheses and Markets | 9, 10 | `venture/docs/problem.md`. Competitors and size: `venture/docs/market.md` | - | confident |
| **2.4** Customer Discovery and Prototypes | 11, 12, 14 | `venture/evidence/interviews/synthesis-2.md`. Prototype: `venture/evidence/prototype-sessions.md` | The price question wasn't asked in the ten interviews | shaky |
| **2.5** Gate Decisions from Evidence | 15 | `venture/docs/idea-gate.md` | - | confident |

## Domain 3. Market Entry and Defensibility (7 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **3.1** Market Entry with the PPP Strategy | 7, 41, 45 | `venture/docs/growth-and-platform-risk.md`. Entry choice: `venture/docs/vertical-decision.md` | - | shaky |
| **3.2** The Moat | 45 | `venture/docs/moat.md`. `venture/docs/integration-audit.md`, `venture/product/test/edge-cases/edge-cases.test.ts` | No outside system is connected | confident |

## Domain 4. Building Universal AI Applications (52 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **4.1** The Universal AI Application | 17, 21, 40, 51 | `venture/docs/universal-ai-application.md`. `venture/product/docs/architecture.md` | - | shaky |
| **4.2** How AI Workers, Skills and MCP Work | 2, 4, 21 | `venture/toolkit/tiny-worker/trace.json`. A skill of mine: `venture/skills/business-or-personal/SKILL.md` | - | confident |
| **4.3** Foundation, Architecture and Scope on the Reference Stack | 5, 16, 17, 28, 31 | `venture/docs/foundation-memo.md`. `venture/docs/scope.md` | - | confident |
| **4.4** Durable Workers on Pi Durable and Durable Objects | 16, 18 | `venture/product/test/worker/durable-worker.test.ts` | - | confident |
| **4.5** Business Processes on Workflows, Queues and Cron Triggers | 19, 42 | `venture/product/test/worker/monthly-close.test.ts`. `venture/product/src/process/outbox.ts` | Cron Triggers don't run on the deployed copy: the free slots are used | confident |
| **4.6** The Three Governed Records | 8, 17 to 19, 32, 45 | `venture/product/test/contract/case-file.contract.test.ts`. The door: `venture/product/test/node/door.test.ts`; approved rules: `venture/ksor/knowledge/rules/` | - | confident |
| **4.7** Multi-Tenant Data on Neon and Better Auth | 5, 20, 30 | `venture/product/test/tenant/cross-tenant.test.ts`. `venture/product/test/cross-tenant/stores.test.ts`, `venture/product/src/tenant-module.ts` | - | confident |
| **4.8** The Product as an MCP Connector | 21 | `venture/product/test/mcp/connector.test.ts`. `venture/product/docs/mcp-tools.md`, `venture/product/test/mcp/oauth-flow.test.ts` | - | confident |
| **4.9** MCP Apps and Generative UI | 22, 38 | `venture/product/test/screens/dashboard.test.ts`. `venture/product/docs/screens.md` | The step 38 screen hasn't been tried in a real AI app | confident |
| **4.10** Long Work and Confirmations in the Chat | 23 | `venture/product/test/long-work/long-work.test.ts`. `venture/product/docs/long-work.md` | - | confident |
| **4.11** Search with pgvector, Skills over MCP and Distribution | 32, 39, 40 | `venture/product/test/search/retrieval.test.ts`. `venture/product/docs/search.md`, `venture/docs/distribution.md`, `venture/plugin/` | The shared skills are drafts, not tried in an AI app | confident |
| **4.12** Running Workers as a Platform with AI Gateway | 29, 31 | `venture/product/src/platform/models.ts`. `venture/docs/model-trial.md`, `venture/product/test/platform/control-plane.test.ts` | AI Gateway isn't on yet; the model trial isn't finished | confident |
| **4.13** Improving the Worker Safely | 43, 44 | `venture/product/test/learning/learning.test.ts`. `venture/product/docs/learning-rules.md`, `venture/product/docs/typed-tools/` | No real corrections yet | shaky |
| **4.14** Production Readiness and Release Gates | 28, 34, 35 | `venture/product/docs/restore-drill.md`. `venture/product/docs/debt-audit.md`, `venture/product/docs/load-report.md`, `venture/product/docs/service-levels.md` | Steps 34 and 35 are still open | confident |

## Domain 5. Trust: Security, Compliance and Honest Evidence (8 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **5.1** Security Review and Threats | 24 | `venture/docs/security-review.md`. `venture/product/test/security/injection.test.ts` | No human has reviewed it | shaky |
| **5.2** Compliance and Enterprise Readiness | 31, 33, 47 | `venture/docs/security/framework-review.md`. `venture/docs/security/subprocessors.md`, `venture/docs/enterprise/gap-analysis.md` | - | confident |
| **5.3** Real People, Privacy and Honest Evidence | 11, 12, 26, 31, 50 | `venture/docs/discovery/consent.md`. `venture/product/docs/privacy-filter-eval.md`, `venture/product/test/privacy/privacy.test.ts` | - | confident |

## Domain 6. Product-Market Fit (6 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **6.1** Measures Before Launch | 25 | `venture/docs/metrics.md` | - | confident |
| **6.2** Pilots and the Product-Market Fit Verdict | 26, 27 | `venture/docs/contract-of-success.md`. `venture/docs/pmf-verdict.md` | **Templates only: no pilot has run, so there is no verdict** | not practised |

## Domain 7. Unit Economics, Pricing and Growth (9 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **7.1** Pricing per Result and Getting Paid | 13, 37 | `venture/docs/first-price.md`. Paid check: `venture/product/test/platform/unpaid-connector.test.ts` | Nobody has paid yet; the paid check is off | confident |
| **7.2** Unit Economics | 36 | `venture/docs/unit-economics.md` | **No real data behind it: no customers** | confident |
| **7.3** Channels and Go-to-Market | 41, 48 | `venture/evidence/channel/experiment-01.md`. `venture/docs/gtm/segments.md` | The first experiment is written and not run | confident |
| **7.4** The Financial Model and the Company Story | 49, 50, 51 | `venture/docs/finance/plan.md`. `venture/docs/finance/raising.md`, `venture/docs/story/memo.md` | The case study is empty: no client | shaky |

## Domain 8. Scaling a Company That Runs Without Its Founder (4 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **8.1** The Founder Bottleneck and Operations on Workers | 42, 46 | `venture/docs/operations/founder-audit.md`. `venture/docs/operations/internal-workers.md`, `venture/docs/operations/cadence.md` | The week away hasn't happened | confident |

## Domain 9. Ambient Workers and Model Independence (20 questions)

| Objective | Steps | Evidence | What the evidence doesn't show | My rating |
| --- | --- | --- | --- | --- |
| **9.1** Reading the Always-On Market | Part II steps 0, 1, 17 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.2** Keeping Commitments in the Business Record | Part II steps 1, 4, 9 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.3** Standing Duties and Once-Per-Event Triggers | Part II steps 5, 6 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.4** Interrupting Only When It Matters | Part II steps 7, 9 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.5** The Inbox and Approval Bound to a Revision | Part II steps 8, 9, 11 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.6** Surviving Hostile Input, Interruptions and Other Tenants | Part II steps 4, 12, 13 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.7** Switching Providers Without Changing the Worker | Part II steps 3, 15, 19 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.8** Choosing Models on Evidence | Part II steps 3, 16 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.9** Benchmarking and Pricing Honestly | Part II steps 2, 17, 18, 19 | not yet practised | It belongs to Part II, which I haven't started | not practised |
| **9.10** Giving the Worker Its Own Identity, Browser and Computer | Part II steps 10, 13, 14 | not yet practised | It belongs to Part II, which I haven't started | not practised |
