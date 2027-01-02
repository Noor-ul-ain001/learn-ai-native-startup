# How well the privacy filter works on our texts

Measured by my co-founder on 2026-12-31 with `evals/privacy/run.ts` on 120 made-up texts. All figures come from [report.md](../evals/privacy/report.md); every miss is in `misses.json`. My choice is below.

## The short answer

**The filter misses most customer names in the way shopkeepers write.** Fixed-format rules find every phone, email and account number. Names are the weak spot, and names are what an udhaar page holds.

| What | Rules only | Filter only | Both |
| --- | --- | --- | --- |
| Names | 0 of 64 | 25 of 64 (39%) | 25 of 64 (39%) |
| Phones | 12 of 12 | 4 of 12 | 12 of 12 |
| Emails | 4 of 4 | 0 of 4 | 4 of 4 |
| Account numbers and CNICs | 12 of 12 | 3 of 12 | 12 of 12 |
| Addresses | 0 of 4 | 4 of 4 | 4 of 4 |

"Found" means hidden completely: a half-hidden name counts as a miss. Filter score 0.5 or more.

## What it missed, with both together

All 39 misses are names.

| Kind of text | Missed |
| --- | --- |
| Roman Urdu and English lines ("Tariq bhai ka hisaab dekh lo") | 16 |
| Names in Urdu script | 9 of 12 |
| Initials ("R.B. 450 udhaar") | 6 of 8 |
| The name beside a phone number | 4 |
| The name beside an address | 4 of 4 |

## What it marked wrongly

25 marks: ordinary words such as "gawah" and "dastakhat", amounts such as "240 rup", Urdu lines about flour and sugar, two shop names, and an order number. A masked amount could make the worker wrong.

## The trade-off, for me to choose from

| Lowest score kept | Personal details hidden | Wrong marks |
| --- | --- | --- |
| 0.3 | 57 of 96 (59%) | 26 |
| 0.5 | 57 of 96 (59%) | 25 |
| 0.7 | 56 of 96 (58%) | 18 |
| 0.9 | 54 of 96 (56%) | 10 |
| 0.99 | 50 of 96 (52%) | 4 |

Changing the score moves wrong marks a lot and found names very little. No setting makes the filter find most names.

| Flow | Operating point | My reason |
| --- | --- | --- |
| Search, and chat with the worker | None: fixed rules only | The filter misses names anyway, and amounts must not go wrong |
| Support, learning from work, public reports | None: closed | A missed name costs more than a stopped feature |

I chose this on 2027-01-01. The table above shows why no score helps: every one leaves at least 39 of 96 details in the text.

## A mistake found on the way

The first run stopped with an error. One Urdu letter is often split over two of the model's tokens, and our code could not place such a mark, so the product would have refused that text. Nothing would have leaked. Places are now counted in bytes (`privacy-filter/place.ts`, tested in `test/privacy/place.test.ts`), and all 120 texts got an answer.

## Cost

About 4.0 seconds for each text, 7.3 seconds to load and 1.7 GB of memory, on my laptop with four processor threads. Other work ran on it for part of the time, so an idle laptop is faster: about 3 seconds in a separate three-text check. Cost on Cloudflare is not measured.

## Limits

- 120 texts from 30 templates, written by my co-founder and not taken from real pages. Small groups, such as four addresses, say little.
- The worker's accuracy with and without masking is not measured, because no model turn goes through the filter yet.
- A photo can't be checked by a text filter.

## Two extra layers for names (2027-01-02, by my co-founder; no flow uses them)

`src/privacy/names.ts` adds the shop's own customer list and the words around a name ("bhai", "ne", "ko"). Measured on 100 **held-out** made-up texts, written before the code:

| Layer | Names hidden | On the shop's list | New customers | Wrong marks |
| --- | --- | --- | --- | --- |
| The filter alone | 20 of 65 (31%) | 13 of 43 | 7 of 22 | 3 |
| List and words, without the filter | 47 of 65 (72%) | 40 of 43 | 7 of 22 | 5 |
| All three | **54 of 65 (83%)** | 41 of 43 | 13 of 22 | 8 |

- **11 of 65 names still got through**, 9 of them new customers. This is a help, not anonymization.
- On the first 120 texts the same layers hid 64 of 64. That number doesn't count: the words were written from those texts.
- My co-founder wrote both the texts and the code, and no real page was used, so real writing may do worse.
- "Noor" was marked where it wasn't a customer's name.
- The closed flows stay closed. Opening one is my decision, and I haven't made it.

Full table: `evals/privacy/names-report.md`.
