# Incident drills (step 35)

**The drill with a friend who has only the runbook is not done yet.** What follows is a tabletop: on paper, with my co-founder asking the questions.

## Tabletop, 2027-01-02: one shop sees another shop's customer

Made up: 2:00 a.m. on the 1st of the month. An owner writes that a customer who isn't theirs is on their list, with a debt of 4,500. No system was stopped and no message was sent.

| Time | The question | My answer, in my words | What the runbook had |
| --- | --- | --- | --- |
| 2:00 | What do I do first, and why? | "system band karungi, taake aur dukaanon ka data na dikhe" | The same: stop first, then look |
| 2:03 | Does the runbook say how? | "nahi, saaf nahi likha ke band kaise karna hai" | **Missing.** It said "take the app offline" and not how |
| 2:10 | What do I write to the owner? | "ghalti hamari hai, system band kar diya, subah 9 baje bataungi". My co-founder said that one question was left unanswered (did others see my customers?), and I added: "Abhi mujhe nahi pata ke aap ke gaahak kisi aur ko dikhe ya nahi, subah 9 baje check karke jo sach hoga wohi bataungi." | **Missing.** No words for the owner |
| 2:15 | When do I start looking, and what do I ask the owner? | "abhi se shuru karungi, poochungi ke kis waqt dikha" | The same: the time |
| 8:30 | What must I see before I turn it on again? | "Do farzi dukaanon ke alag accounts se login karke har ek ki list check karungi ke doosri ka koi gaahak na dikhe, phir hi on karungi." | **Missing.** `scripts/check-walls-live.ts` does this check, and row 1 named it only as part of the fix |

My co-founder gave hints for the 2:10 message (what a good one holds) and wrote none of the answers.

## What we fix

| # | Gap | State |
| --- | --- | --- |
| 1 | No way written down to stop the whole app | Written in the runbook. **Not tried yet.** On 2027-01-02 I opened the Worker's page and saw the **Domains** tab it names, but the address wasn't turned off |
| 2 | No words for the owner who reports it | In the runbook, my own |
| 3 | `cloudflare.config.ts` doesn't ask Cloudflare to keep logs. At 2:15 there may be nothing to read | Open: look in the dashboard, then decide |
| 4 | A log line holds the shop, the tool and the time, not which person asked or what was shown. So I can say which shops could have seen it, not which did | Open: my decision, because logs hold nothing new without it (2027-01-01) |
| 5 | The runbook says "the lawyer first, within the hour", and I have no lawyer yet | Open (step 24) |
