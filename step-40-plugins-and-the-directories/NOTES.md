Done when: the plugin installs and does nothing without a paid shop's sign-in, each directory's rules are checked and dated, and somebody followed the set-up page.

# Step 40 notes: Plugins and the Directories

Drafted by my co-founder on 2026-12-31, including the "Done when" sentence. I tagged it on 2027-01-02, with parts still open, named below. I accepted its grades and decided to tag it; I haven't said that I reviewed every line.

## What is ready

- Added 2026-12-31: `venture/plugin/` (three commands, two skills, the connector), a script that copies the skills from the source, `distribution.md`, `customer-setup.md`.
- 3 tests: same skills, no code or keys inside, only real tools named. `claude plugin validate` passed with warnings: no author, no icon, no privacy address.

## What isn't, and what we found

- An unpaid shop is refused new work through the connector, which is all the plugin uses (tested 2026-12-31).
- **Run against the live dev copy without a sign-in, 2027-01-02** (by my co-founder, Claude Code 2.1.358, loaded with `--plugin-dir`, not installed from a marketplace): the three commands and two skills load, the connector says it needs a sign-in, and `/ledger-desk:whats-left 2026-12` gives no data and says why. **With a sign-in, the same day:** I made a new made-up shop, typed its password myself and allowed the connector. My co-founder ran the command again: the plugin's own connector answered for December 2026, 31 days still open and 0 entries, which is right for an empty shop. Only this reading command was tried, not `read-page` or `close-month`.
- **Found on the way:** my Claude account already has the Ledger Desk connector. With it on, the plugin's own connector wasn't in the list, and the command answered through the old one (a made-up shop, December empty). So the first try proved nothing about the plugin; it was repeated with the account's connectors off.
- Both directories' rules were read on 2027-01-02 by my co-founder, with a draft listing (`venture/docs/listing/README.md`). Nothing can be submitted yet: no production address, no published privacy policy.
- **ChatGPT's rules let plugins sell physical goods only.** Payment for a close stays outside ChatGPT.
- **No submission, and the reason:** no owner in my interviews mentioned using Claude or ChatGPT, and the plugin is built and tested. I haven't asked them directly yet; N03 is the first I will ask. If a paying owner uses one of these apps, I submit.
- **Decided on 2027-01-01 by my co-founder, at my request ("as a founder act krk complete kro"). I have not reviewed it one by one:** submit to no directory now.
- **My own choice, later on 2027-01-01** (from options, after my co-founder's proposal): no directory now.

## Gilsdorf grades (proposed by my co-founder, accepted by me on 2027-01-02)

| Area | Grade | Evidence |
| --- | --- | --- |
| Correctness | 6.5/10 | The plugin passes its check and names only real tools. |
| Completeness | 4/10 | Never installed against a live copy. Both directories' rules are read and a listing is drafted, after this grade was given. |

## What I would do differently

Proposed by my co-founder, agreed by me on 2027-01-02: ask owners first if they use Claude or ChatGPT at all.

## Practice

Practice: 11 of 11

As I reported it in chat on 2027-01-02: all correct.

## Reflection

My co-founder drafted these lines from this step's files, and I agreed to them in chat on 2027-01-02.

- **What I learned:** directory mein jane se pehle dekhna chahiye ke owners Claude ya ChatGPT chalate bhi hain ya nahi.
- **What was hard, and how I got past it:** plugin bana, lekin kisi chalti copy par laga kar nahi dekha. Yeh abhi hal nahi hui. (Added by my co-founder later on 2027-01-02: it was then run on the dev copy, see above.)
- **What I will learn next on my own:** kal (2027-01-03) N03 se poochna ke woh ChatGPT chalata hai ya nahi.

## What only I can do

1. Review the decision not to submit.
2. Done on 2027-01-02, on the dev copy: run it with a made-up shop.
3. Before submitting, read the rules again: they change.
4. Main decision in the decision log, commit, tag `step-40-done`, push.
