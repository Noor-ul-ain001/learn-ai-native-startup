# Step 1 notes: Your Founder Workspace

**Done when:** my fork is cloned and open in Claude Code, Claude cannot commit or push, `venture/` has its `CLAUDE.md`, decision log and founder bio, and I have read the diff, committed it myself and tagged `step-01-done`.

## What I did
1. Cloned my fork (`Noor-ul-ain001/learn-ai-native-startup`) and opened it in Claude Code.
2. Set least access in `.claude/settings.json` (below), and tested it: Claude's `git commit --dry-run` was denied.
3. Chose the default venture, Ledger Desk, and created `venture/` with `CLAUDE.md`, `AGENTS.md`, `docs/decision-log.md` and `evidence/.gitkeep`.
4. Wrote my founder bio in `venture/founder-bio.md` and improved it in graded rounds.
5. Did a ten-question interview with my AI co-founder and added the agreed summary, three unknowns and two fears to the decision log.

## What Claude may run (`.claude/settings.json`)
| Without asking | Asks me first | Never |
| --- | --- | --- |
| Read, edit and write files; search; run tests (`npm test`, `npx vitest`) | Delete files (`rm`, `Remove-Item`, `del`), install packages (`npm install`), deploy (`wrangler deploy`) | `git commit`, `git push` |

## Founder bio: Dr. Gilsdorf rounds
My brief gave the facts (the context) but not the outcome, the format or the constraints. Claude said those were the parts it would otherwise have to guess, and assumed: outcome = why I am a credible founder for Ledger Desk and what I haven't done yet; format = one page in English; constraints = no invented achievement and no contact details.

| Round | Clear | Specific | Honest | Average | What changed, and the evidence for the grade |
| --- | --- | --- | --- | --- | --- |
| 1 | 9 | 8 | 7.5 | 8.2 | First draft from my facts. Specific: no example of what I built. Honest: "Why Ledger Desk" and "What I haven't done yet" were Claude's guesses |
| 2 | 9 | 8.5 | 7.5 | 8.3 | Added a real client project: a CCTV website |
| 3 | 9 | 8.5 | 9.5 | 9.0 | I confirmed I have no accounting experience, and gave my real reason for Ledger Desk |
| 4 | 9.5 | 9.5 | 9.5 | 9.5 | Added the CCTV site's real features (live view of several cameras, playback, movement alerts). Admin login left out because it wasn't there |

The step allows at most three rounds; I did four, because the fourth only added facts I gave.

## What I would do differently
I would write all four parts of the bio's brief myself (outcome, context, format and constraints) before asking Claude. This time I only gave the facts, so Claude had to guess the other three parts, and it took four rounds instead of three.

## Practice questions
Score **6/10** on my first attempt. Claude read each question out and recorded my letters without hints or feedback; I answered all ten myself, then checked them against the answers. Missed questions 4, 7, 8 and 10. After reading the answers, I retook the four I missed and got two more right (8 and 10), so 8 of 10 now make sense to me. 4 and 7 are what I re-read next. Domains of misses: Domain 1, The AI-Native Founder's Toolkit (1.1 Working with an AI Teammate Under Human Control). Re-read: [Key concepts](README.md#key-concepts).

## Reflection
- **What I learned:** A diff shows exactly what changed, line by line, before I commit. An instruction in `CLAUDE.md` is only a request, while a permission rule actually stops Claude from committing. A good brief has four parts. And from my practice misses: base64 is not encryption, and the most independent reviewer is another company's AI in a fresh session.
- **What was hard and how I got past it:** At first I didn't understand anything: the terms and the steps were new to me. I asked Claude to explain in simple Roman Urdu and to go in small chunks, and to ask me short questions one at a time instead of asking me to write a whole brief.
- **What I will learn next on my own:** Selling. It is the gap I named in my co-founder interview: I can build the product, but I don't yet know how to sell it.

_The first two reflection lines were drafted by Claude from what happened in this session, at my request, and I confirmed them._
