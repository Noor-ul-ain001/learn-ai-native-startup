# What each directory asks for (step 40)

**Read by my co-founder on 2027-01-02, at my request. Nothing has been submitted.** I decided on 2027-01-01 to submit to no directory now: none of my ten interviews mentions an owner who uses Claude or ChatGPT. The rules change, so they are read again on the day.

## Claude's directory

Sources: [submit a connector](https://claude.com/docs/connectors/building/submission), [review checklist](https://claude.com/docs/connectors/building/review-criteria).

| It asks for | Us |
| --- | --- |
| A paid Claude plan, and the portal at `claude.ai/directory/manage` | I check my own plan |
| A public `https://` address, on a domain that matches the service | **No.** No production copy and no domain of our own |
| OAuth 2.0 when tools act on someone's account | Built; works on the dev copy |
| A title, and a read-only or destructive mark, on every tool | Yes in the code (`product/src/mcp/`). The portal checks it again |
| Reading and writing in separate tools; names of 64 characters or fewer | Yes, by design. Not checked tool by tool today |
| Every tool tried by me in Claude | **No** |
| Public documentation, a privacy policy, a support contact, an icon | **No.** `privacy-notice.md` is a draft that no lawyer has read |
| For screens: 3 to 5 PNG pictures, at least 1,000 px wide, each with its prompt | **No** |
| No moving of money, no AI-made pictures or sound | Fine: we do neither |

After an automatic scan, a listing is published as "Community". A person may review it later.

## ChatGPT's directory

Sources: [plugin guidelines](https://developers.openai.com/plugins/plugin-guidelines), [submit a plugin](https://developers.openai.com/plugins/deploy/submission). Apps are now submitted as plugins.

| It asks for | Us |
| --- | --- |
| My identity, or the company's, verified with OpenAI | **No** |
| A stable public address, and proof that the domain is ours | **No** |
| A complete product: no trial or demo | **No.** No real shop has used it |
| A published privacy policy: what is collected, why, who gets it, how long it is kept | **No.** Draft only |
| A test account with made-up data that opens without a code sent by email or phone | To make. The nightly demo shop could be its data |
| Five tests that should work, three that should be refused, and a video | **No** |
| It works on a computer and on a phone | Not checked on a phone |
| **Nothing digital sold inside ChatGPT:** no plans shown, no link to pay or upgrade | See below |

**This matters for how we charge.** Our close is a service, and ChatGPT's rules today let plugins sell physical goods only. A shop that already pays may sign in and use what it has paid for. So payment stays outside ChatGPT, and a refusal may say that a shop isn't covered, without a link to pay. Our message does that already: "The shop's plan needs a payment before new work can start", with no link (`product/src/platform/workers.ts`).

## The listing text, a draft

- **Name:** Ledger Desk (working name; not checked for a clash)
- **One line:** Month-end udhaar totals for a kirana shop, checked and approved by its owner.
- **What it does:** Shows the days still open in a month, asks about unclear lines, and prepares each customer's statement for the owner to approve. It never approves for the owner, never messages a customer and never guesses an amount.
- **What it can't do:** It may read handwriting wrong. The owner checks each day.
- **No price in the text:** ChatGPT's rules don't allow it.

## The order, if an owner says they use one

1. A production copy on our own domain.
2. A lawyer reads the privacy notice, and it is published.
3. I try every tool in the app myself.
4. Claude's directory first: it asks for less.
5. ChatGPT's after that.
