# Step 1 notes: Your founder workspace

**Done when:** Claude Code reads my rules from `venture/CLAUDE.md` in every session and can't commit or push, my first decision (Ledger Desk) is in the decision log, my founder bio scores at least 9 in each area after Dr. Gilsdorf rounds, and the work is committed, tagged `step-01-done` and pushed.

## What I did

- Created the `venture/` skeleton: `CLAUDE.md`, `AGENTS.md`, `docs/decision-log.md` and `evidence/`.
- Chose Ledger Desk (working name), the academy's default venture, and recorded it as the first decision in the decision log.
- Wrote a four-part brief for my founder bio and improved `venture/founder-bio.md` in three Dr. Gilsdorf rounds.

## Founder bio: Dr. Gilsdorf rounds

The brief: a bio for my academy fork that shows who I am, why I'm building Ledger Desk and what I'm still learning; three short sections, first person, under 300 words; no hype, no invented achievements, open about my lack of accounting experience, no private details.

Before writing, Claude said the weakest part of my brief was **Context**: it listed skills but no concrete project and no personal reason for choosing small businesses.

| Round | Clear | Specific | Honest about what I haven't done | What changed |
| --- | --- | --- | --- | --- |
| 1 | 8.5 | 6 | 9 | First draft from the brief alone. Clear structure, but "worked on AI-powered applications" named nothing, and the reason for Ledger Desk was one anyone could give. |
| 2 | 9 | 8.5 | 9.5 | I added PromptToInvoice: what it does, its stack and main features. "Why Ledger Desk" now links it to the bookkeeping that comes after invoicing. Left out a client name from my example and any claim about users. |
| 3 | 9.5 | 9 | 9.5 | I added my own reason for small businesses. It's framed as a belief I'll test with real owners, not a fact. Shortened the feature list to stay under 300 words. |

**Evidence for the final grades:**

- **Clear (9.5):** each section answers its heading, and the line from my skills to PromptToInvoice to Ledger Desk is easy to follow.
- **Specific (9):** a named project with concrete features, my own reason and the exact gap between invoicing and the monthly close. Going higher needs real evidence (users of PromptToInvoice, conversations with owners), not rewording.
- **Honest (9.5):** the accounting gap is stated plainly, and my view of owners is a belief I still have to test.

### Second review: Codex

Codex (CLI, model `gpt-6-luna`, read-only sandbox) reviewed the round 3 bio in a fresh session. It saw only the bio and my brief: no grades, no notes and none of the Claude conversation.

| Area | Codex | Claude (round 3) |
| --- | --- | --- |
| Clear | 9 | 9.5 |
| Specific | 8 | 9 |
| Honest about what I haven't done | 9 | 9.5 |

Main points:

- "PromptToInvoice showed me how AI can simplify a financial task and save time" implies a time saving the bio gives no evidence for. Claude's rounds missed this.
- Biggest weakness: the bio doesn't say plainly whether I've spoken with any small-business owners yet.
- No hype found; "a good fit for an AI Worker" reads as reasoning.
- The tool list and PromptToInvoice's features are claims a reader may ask me to show.

What I decided: I accepted both main points. I softened the time-saving sentence to "PromptToInvoice showed me how AI could simplify a financial task", and added "I haven't spoken with any small-business owners yet, so I'll test my belief by talking to real ones." I kept the tool list and features, because they're true and I can show them.

### Re-grading the final bio (2026-12-14)

The text after those edits had never been graded, so I had Codex review it again, blind each time: a fresh, read-only session that saw only the brief and the bio. Claude made the edits between rounds; I decide whether to keep them.

| Round | Clear | Specific | Honest | Words | What changed |
| --- | --- | --- | --- | --- | --- |
| Post-Codex text (never graded until now) | 8 | 8 | 9 | under 300 | Codex: "a good fit for an AI Worker" is a judgment without evidence; "helps small businesses keep their books" reads as if Ledger Desk already works |
| 4 | 8 | 8 | 9 | 349 | Said Ledger Desk doesn't do its job yet, named the one piece built (the step 3 matcher), explained "AI Worker". Went over 300 words |
| 5 | 9 | 8.5 | 9.5 | 320 | Rewrote the AI Worker reason as an untested belief and the accountant review as a plan not yet arranged; cut MCP, RAG and Express.js from the lists |
| 6 | 8 | 9 | 9.5 | 300 | Gave the matcher a concrete boundary (amount, direction, currency, payee, 3 days); cut PromptToInvoice's extra features |
| 7 (final) | 8 | 9 | 9.5 | 287 | Shortened the matcher sentence and the monthly-close sentence |
| 8 (reverted) | 8 | 8 | 9 | 257 | Rewrote "Why Ledger Desk" in short, plain sentences, as Codex asked. Clear didn't move and the other two dropped, so I went back to round 7 |

Word counts are mine (`wc -w` without headings); Codex's own counts were wrong twice (it said 244 and 302).

**Final Gilsdorf grades (round 7, Codex, out of 10):** Clear 8/10, Specific 9/10, Honest 9.5/10.

**Where it stands:** Specific and Honest now meet my "at least 9" bar from an outside reviewer. **Clear is 8/10 from Codex, below my bar.** Its reason, every round, is that the middle section explaining the product is dense. Claude's own round 3 grade was 9.5, but that was the AI that wrote the bio grading itself. I count the stricter, independent grade, so my "Done when" bar for Clear is not met from an outside review. Going higher on Specific needs real evidence (owners I've spoken with, a demo of PromptToInvoice), not more rewording.

**My decision (2026-12-14):** I'm stopping at round 7 and leaving the Clear part of my bar unmet, rather than changing the bar after seeing the grades. Round 8 showed that more rewording lowers the other scores. Recorded in the decision log.

**The tag:** `step-01-done` first pointed at `c1222ce`, the bio before any outside review. I moved it to the commit that holds this re-grading, so the tagged snapshot matches these notes. Moving a pushed tag rewrites published history; I did it on purpose, and this line records it.

## What Claude may run without asking

My Claude Code permissions are in `.claude/settings.local.json`, which Git ignores, so it stays on my machine.

- **Allowed without asking:** reading and editing files, running tests, `git status`, `git diff`, `git log` and `git check-ignore`.
- **Asks me first:** deleting files, `git reset --hard`, `git clean`, installing or removing packages, every `wrangler` and `cf` command, and every `gh` (GitHub CLI) command.
- **Denied:** `git commit` and `git push`, including the forms `git -C <folder> commit/push` and `git -c <setting> commit/push`, in both Bash and PowerShell.

Claude Code has no permission to commit or push. I review every diff and commit, tag and push myself in GitHub Desktop.

## What I would do differently

- **Write a stronger brief from the start.** My first bio draft scored 6 for being specific, because my brief listed skills but no project and no personal reason. Next time I'll put my best evidence (a named project, why I care) into the Context part before asking for a draft.
- **Set up permissions before the first session, not at the end.** I only checked my permission settings after the work was done, and found three gaps (`git -C`, `git -c` and `gh`). Next time I'll set them up and test them first.
- **Ask for a second AI review.** My bio was graded only by the AI that wrote it. Next time I'll have Codex or another company's AI review the final version without seeing the grades.

## Practice questions

Score: 8 / 11, answered on my own without AI help. Missed Q4, Q5 and Q8, all in Domain 1, The AI-Native Founder's Toolkit (1.1 Working with an AI Teammate Under Human Control).

Practice: 8 of 11

Missed: 4, 5 and 8, all Domain 1, The AI-Native Founder's Toolkit (1.1)

- **Q4:** an independent review by another company's AI catches invented figures; giving the agent the records doesn't check its output.
- **Q5:** partners work on separate branches and meet in a reviewed pull request; an instruction can't stop two people editing one branch.
- **Q8:** base64 is encoding, not encryption; keys stay in a git-ignored file, with a placeholder example committed and the host's secret store in production.

Re-read: Key concepts in step 1's README.

## Reflection

- **What I learned:** I learned how to set up my Founder Workspace, work with AI tools, and keep my company's work organized and secure.
- **What was hard, and how I got past it:** Understanding Git, permissions, and the workspace setup was challenging, but I followed the steps and practised using the tools.
- **What I will learn next:** I will explore how AI workers operate and how to use them effectively in building my venture.
