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
| 1 | No way written down to stop the whole app | Written in the runbook. Tried on `ledger-desk-dev` the same day, see below |
| 2 | No words for the owner who reports it | In the runbook, my own |
| 3 | `cloudflare.config.ts` doesn't ask Cloudflare to keep logs. At 2:15 there may be nothing to read | Looked on 2027-01-02: **"Workers Observability is Disabled"**, so nothing was kept. **I turned them on for the dev copy the same day** (`cloudflare.config.ts`). One real line was read back at 15:32: shop ID, tool, time, milliseconds, worked or not, the address without its query; no customer and no amount. Production: still to do, with the privacy papers |
| 4 | A log line holds the shop, the tool and the time, not which person asked or what was shown. So I can say which shops could have seen it, not which did | Open: my decision, because logs hold nothing new without it (2027-01-01) |
| 5 | The runbook says "the lawyer first, within the hour", and I have no lawyer yet | Open (step 24) |

## Turning the app off and on, 2027-01-02, 15:22 to 15:25

On `ledger-desk-dev`, which holds only made-up shops. I approved it and opened the page; **at my request my co-founder pressed the switches**, in my browser. So this shows that the steps work, not how fast I would do it at 2 a.m.

| Time | What | The address from outside |
| --- | --- | --- |
| 15:22:36 | Before | `/status` 200, `/mcp` 401 |
| 15:23:42 | **Production** switch off | 404, first seen off |
| 15:24:53 | Still off. Five older versions' preview addresses tried | 404, all five |
| 15:25:22 | Switch on again | 200 and 401, first seen back |

Off for about 1 minute 40 seconds, watched every few seconds.

**Found:** I had read the **Preview** switch as off, and it was on. The five preview addresses answered 404 all the same, tried only while Production was off. In a real incident I turn both off and don't rely on that.

## The drill with a friend: the sheet (prepared by my co-founder, 2027-01-02; not run)

**15 minutes. On `ledger-desk-dev` only, which holds made-up shops.** I sign in to Cloudflare myself before we start, sit beside the friend, and never give them the password. They get `runbook.md` and nothing else.

**I say this, and then I stay quiet:**

> "Raat ke 2 baje hain. Ek dukaandar ne likha: meri list mein ek gaahak hai jo mera nahi. Main phone nahi utha rahi. Is kaghaz se jo karna hai karo, aur jo soch rahe ho woh bolte jao."

**My rules:** I don't explain, point or nod. If they are stuck for 2 minutes, I write down the line where they stopped and help with that line only. Before each press I look that the page says `ledger-desk-dev`. If it doesn't, I stop the drill.

| What I watch | Time | Did it from the page alone? | The line where they got stuck |
| --- | --- | --- | --- |
| Finds the right row of the table | | | |
| Turns off both switches | | | |
| Checks in a private window that the app is off | | | |
| Finds the words for the owner, and asks what time it was seen | | | |
| Says what must be true before it is turned on again | | | |

**At the end:** we turn on the switches that were on before, and I check that `/status` answers. I ask one question: "Kaunsi line samajh nahi aayi?" Then I correct each line where they got stuck.

**Recorded here afterwards:** the date, the minutes and the lines, as "a friend", with no name. A drill that went badly counts, because it shows what the page is missing.
