# Bringing in a new shop

**Draft by my co-founder, 2026-12-23. No shop has gone through it.** Don't start with a real shop until the first list in [deploy.md](../product/docs/deploy.md) is done.

| # | Step | Who | Done when |
| --- | --- | --- | --- |
| 1 | Agree the [contract of success](contract-of-success.md) | Owner and me | Signed |
| 2 | Give the privacy notice, the pilot terms and the [data permission](data-permission.md) | Me | The owner agrees in writing |
| 3 | Create the owner's account and shop | Owner, with me beside them | They sign in on their own phone |
| 4 | Add a helper, if there is one, as reviewer or viewer | Owner | The helper sees the shop and can't approve |
| 5 | **Bring in what customers owe today** | Owner reads the copy, I type | The owner approves the list on the approval page |
| 6 | First page: photo, check, confirm | Owner | The first day is confirmed |
| 7 | Connect Claude or ChatGPT, if they use one: add the connector address, sign in, allow | Owner | "Is mahine ka hisaab dikhao" answers from their books |
| 8 | A message on day 2 and day 7: "Kahan atke?" | Me | Written down as feedback |

## Step 5: today's balances

Without this, every statement starts from zero and is wrong. The list is a text file:

```text
label,amount
Customer 01,3200
Customer 17,900
```

- Whole rupees with no comma inside: `1250`. A customer who paid ahead gets a minus.
- If any line is wrong, the whole list is refused and every wrong line is named.
- It works once, for the shop's first month, before any statement is approved.
- The list holds real names and debts. It never goes in this repository, a chat or an email, and I delete my copy once the owner approves.

**There is no screen for this yet.** It goes to `POST /api/v1/opening-balances`, signed in as the owner. For two pilot shops I can sit with the owner; a screen comes before the third.

## Feedback

`POST /api/v1/feedback`, from any member: what kind (bug, request, praise, confusion), a short text, and the job it's about. Texts with phone numbers or emails are refused. Names can't be detected, so the person writing leaves them out.
