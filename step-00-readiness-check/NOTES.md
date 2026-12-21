# Step 00: Readiness Check — Notes

## The four founder checks

### A. Time for real people

- **Hours each week:** 10, which puts me on the academy's pace of about a year.
- **Hours in my customers' working day:** weekday mornings in my customers' time zone, kept free for interviews and calls.

### B. Accounts and money

- **AI tool:** a Claude plan that includes Claude Code.
- **GitHub:** account ready, GitHub Desktop installed.
- **Monthly budget:** 0 USD while I build. The company will invest money only once real users arrive.
- **How I build at zero cost:** the free plans of Cloudflare, Neon and GitHub, a free AI API for the product's model calls, and Stripe in test mode, following [the Quratulain Zero-Cost AI Workflow](../docs/quratulain-zero-cost-ai-workflow.md).
- **When the budget must change:** before the first real user's data goes through the product (around step 26), because live customer data needs a paid model key and a paid Cloudflare plan is likely at launch ([costs](../docs/costs.md)).
- **Currency:** USD for budgeting and payments.
- **Spending limits:** in steps 2 and 5, set every limit and alert that a provider allows to 0 USD, so nothing can spend by accident.

### C. Your venture

- **Venture:** Ledger Desk, the academy's default venture, built through all 51 steps, then switched to my own domain or a client's problem with a [Domain Switch Fork](../docs/domain-switch-fork.md).
- **The work, and for whom:** Ledger Desk keeps the accounting books for small businesses and retailers and closes them every month. Owners tell it an expense, with a photo of the receipt, and ask questions about their finances, and an AI Worker does the work under a qualified accountant's rules.
- **Who chose it:** I chose the recommended path; step 7 screens it with eight tests.

### D. Your partner or committed expert

- **My role:** builder.
- **Expert:** AI expert for now, still looking for a qualified accountant.
- **How I work without a human expert yet** ([the four rules](../docs/one-person-unicorn.md#no-human-expert-yet-interview-ai-as-your-domain-expert)): I interview my AI as the expert on real-looking cases; I verify every key claim against a primary source (law, a regulator's guidance, a professional standard), never another AI, a blog or a forum; I record each such rule as "AI expert, verified against [source]", with me as the person who checked it; and a qualified person signs anything high-stakes before a customer relies on it.
- **Solo or founding pair:** solo.

## The seven toolkit tests

### 1. Direct Claude Code or Codex from a spec and failure tests

Not taken: I chose to do the toolkit. Result: do step 3.

### 2. Read a short TypeScript file

Not taken: I chose to do the toolkit. Result: do step 3.

### 3. Branch, commit and push in GitHub Desktop

Not taken: I chose to do the toolkit. Result: do step 1.

### 4. Deploy a Worker that reads a Neon table

Not taken: I chose to do the toolkit. Result: do step 5.

### 5. Explain an agent loop, a tool and an MCP server

Not taken: I chose to do the toolkit. Result: do step 2.

### 6. Write an Agent Skill that Claude picks at the right time

Not taken: I chose to do the toolkit. Result: do step 4.

### 7. Build a golden set and price a model call

Not taken: I chose to do the toolkit. Result: do step 6.

## Result

I chose not to take the toolkit tests, so **I start at step 1** and do the whole Founder's Toolkit (steps 1 to 6).

## The academy skills' self-tests

Rechecked on 15 December 2026 (step 5): on this Windows machine neither
academy skill passes its self-test. work-checker passes 47 of 51 (the
failures come from Windows writing paths with backslashes), and
practice-questions stops on a missing file in its self-test. It's a bug in
the skills, not in my work; I reported it on the academy repo on 20 December
2026: [issue #2, "Step 00: Native Windows self-test failures in work-checker
(47/51) and practice-questions (crash)"](https://github.com/panaversity/learn-ai-native-startup/issues/2).
The issue records the five failures, their causes and a GitHub Actions run
where the same unmodified scripts pass on Ubuntu. Until it is fixed I run the
checks by hand and don't rely on work-checker's report.

## Reflection

- **What I learned:** I learned how to assess my readiness, understand my responsibilities, and identify what I need to learn before starting my venture.
- **What was hard, and how I got past it:** Deciding my budget and defining my role was challenging. I decided to start with zero budget, work independently as the builder, and bring in a qualified accountant when needed.
- **What I will learn next:** How to set up my Founder Workspace, organize venture files, and maintain a decision log.
