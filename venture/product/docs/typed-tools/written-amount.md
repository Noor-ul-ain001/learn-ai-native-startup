# Typed tool: `writtenAmount` (step 44)

**Drafted by my co-founder on 2027-01-02, from the code, which was there first. The rule for unclear amounts is my decision. Approved by me on 2027-01-02, after it was built.**

**Job:** turn an amount, as a shop writes it, into plain digits. Code in `src/tools/written-amount.ts`; it calls no model and costs nothing. The page reader still reads the photo; this runs on what it read (`src/extraction.ts`).

| On the page | Result |
| --- | --- |
| `450/-`, `450/=`, `Rs. 450`, `PKR 450/-` | 450 |
| `۴۵۰` | 450 |
| `1,250` | 1250 |
| `1,50,000` | 150000 |
| `1,20`, `450.50`, `450 + 50`, `450?`, an empty amount | No answer |

**When there is no answer, the owner is asked.** The amount stays as written and the line is flagged; the tool never guesses.

**My reason (2027-01-02):** ghalat raqam se bharosa uth jata hai. The price of this rule is one more question for the owner on each such line.

**It never** adds two amounts, rounds, changes a currency or changes how much an amount is.

**Tests:** `test/edge-cases/edge-cases.test.ts`, "amounts the way shops write them".

**Not measured:** how often shops write amounts in each way. No real page has been read.
