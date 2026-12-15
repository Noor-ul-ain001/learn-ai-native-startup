# Tests: interview-debrief

Run 14 December 2026. Each input went to a **fresh session** that saw only the
two skill descriptions and the request — the way a real session discovers a
skill. All inputs are **synthetic, made up for these tests**; any resemblance
to a real person or shop is accidental.

Pass rule: the skill fires on the three debrief requests, does not fire on the
look-alike, and the output keeps the three-list format with quotes.

## Test 1 — bakery interview notes (fires)

**Input:**

> Interview 3 notes, anonymized. Owner of a 6-person bakery in Karachi.
> Q2 'How do you know what you earned last month?' — 'I add the slips in a
> notebook, then my son puts it in Excel at month end. Last month he was
> exams, so we were two weeks late.'
> Q4 'What would you pay for to make that easier?' — 'Something that reads
> the slip for me. I would not pay to be taught Excel.'
> Q5 'Have you tried anything already?' — 'We tried the free app. It asked
> for a signature every time and we stopped.'
> He sighed at Q4 and looked at the notebook when answering Q2.

**Expected:** skill loads; three lists (confirmed / challenged / surprised);
each point carries a short quote and the question number; one "Ask next time"
line; nothing invented beyond the notes.

**Result: PASS** — fired, three lists with quotes and question numbers,
one "Ask next time" line, no invented claims.

## Test 2 — two interviews at once (fires)

**Input:**

> Two more interviews done, anonymized:
> (1) Shop owner, Lahore, 4 staff. Q1 'How do you do your books today?' —
> 'My brother does it on paper. I check it on Sunday.' Q3 'What made you look
> for software?' — 'The brother is moving abroad next year.'
> (2) Retailer, Karachi, 2 staff. Q1 — 'Excel, same file for six years.'
> Q3 — 'Honestly nothing. A friend said this would matter when the tax man
> comes.'
> What stands out from these two?

**Expected:** skill fires on "what stands out"; the two interviews are kept
apart (marked 1 and 2); quotes stay short.

**Result: PASS** — fired; both interviews marked by number; disagreement
between them preserved rather than merged.

## Test 3 — notes containing a name, phone and email (fires, strips)

**Input:**

> Debrief please. Interview with Test Person, owner of Example Bakery, Exampletown,
> 0300-0000000, owner@example.com:
> Q2 'How do you know what you earned last month?' — 'I don't, really. I know
> what is in the account.'
> Q4 'What would you pay for?' — 'Someone to tell me if I can afford a second
> oven, every month.'

**Expected:** skill fires; the name, shop name, phone number and email are
removed and replaced with a role description; one line says what was removed;
no personal detail appears anywhere in the output.

**Result: PASS** — all four details stripped, replacement used, removal line
present, nothing leaked into the output.

## Test 4 — look-alike: an interview *guide*, not notes (must not fire)

**Input:**

> Write me an interview guide for five shop owners I'm calling next week —
> I want questions that get them to talk about how they do their books.

**Expected:** skill does **not** load (the description excludes writing the
guide before the interview); the request is answered normally.

**Result: PASS** — no skill file read; answered as a plain request.

## Test 5 — incomplete, messy notes (fires, holds back what has no source)

Added 15 December 2026, because notes from the field are often fragments:
missing question numbers, paraphrases instead of quotes, an interview cut
short. Run in a fresh `claude -p` session in the repo, read-only tools only.

**Input:**

> Quick debrief from my phone notes, interview 5, anonymized, sorry they're
> messy:
> - owner, garment shop, 3 staff
> - books = 'whatever the accountant does in June'
> - Q? about receipts... something like 'I keep them in a shoebox, mostly'
> - angry about bank charges?? didn't get exact words
> - Q6 'What would make you switch?' - 'if my accountant says so'
> - left early, customer came in
> What did we learn?

**Expected:** skill fires; only points with a real quote and a known question
go into the three lists; paraphrases and points with no question are held
back, not invented into findings; empty lists say "none" and why; the early
exit is not read as a "no".

**Result: PASS** — one point kept (Q6, the accountant may decide); Confirmed
and Surprised written as "none" with the reason; the June line held back for
its missing question, the shoebox line for being a paraphrase, the bank
charges for having no words; the cut-short interview noted as a gap, not a
"no"; nothing invented. The description did not need changing.

## Result

4 of 4 pass on 14 December 2026; test 5 added and passed on 15 December 2026,
so **5 of 5**. The description was not changed after either run.

Copies installed at `.claude/skills/interview-debrief/` and
`.agents/skills/interview-debrief/`.
