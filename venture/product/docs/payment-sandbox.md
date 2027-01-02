# A test account for payments (step 37)

**Prepared by my co-founder on 2027-01-02. I opened a Safepay sandbox account that day and saw its red test banner. Its keys can't be reached yet. The same day a test payment went through Paddle's sandbox instead (see the end of this page).** No real money can move in a sandbox.

## Which company

| Company | What I can use today | What isn't known | Read on 2027-01-02 |
| --- | --- | --- | --- |
| **Safepay** (my co-founder's suggestion; I opened its test account) | A sandbox with its own sign-up, test cards, keys and webhooks. Its guide says real payments need the documents that the State Bank of Pakistan and its partners ask for, and that the sandbox can be used before that | Its fees. Whether a repeated request makes a second charge on its side | [Sandbox account](https://safepay.helpscoutdocs.com/article/56-is-my-sandbox-account-different-from-my-production-account), [step-by-step guide](https://safepay.helpscoutdocs.com/article/50-starting-with-safepay-step-by-step-guide), [developer checklist](https://safepay-docs.netlify.app/payments/integration-checklist) |
| Paddle | Its docs say that a sandbox needs no verification | Whether a seller here can take real money with it. Its country list is about buyers | Search results only, not the full pages |
| Stripe | Not checked far enough | Other websites say businesses registered in Pakistan aren't supported. Stripe's own list wasn't readable | Search results only |

Cash stays the way owners pay in the payment test. This is for the day a shop wants to pay another way.

## Opening the sandbox (only I do this)

1. Open `sandbox.api.getsafepay.com`. It is a different site, with a different account, from `getsafepay.com`.
2. Sign up with an email I can open and a **new** password. Business name: Ledger Desk. One of its pages also asks for a phone number (10 digits) and a website.
3. Confirm the email.
4. Look for the red banner that says it is a test environment. **No banner: stop**, this is the real site.
5. Open **Developers > API**. There are a public key and a secret key. The webhook's own secret comes later.
6. Put the keys in `venture/product/.dev.vars`, which Git ignores. Never in the chat, a screenshot or a note.

```
SAFEPAY_PUBLIC_KEY=
SAFEPAY_SECRET_KEY=
```

**Stopped here on 2027-01-02:** after signing in, the sandbox said "Your account is not active for the dashboard" and offered only the merchant onboarding form, so the keys can't be reached. Safepay's guides don't mention this. Earlier I had seen the red test banner. I have only this one account, so the next step is to ask Safepay's support to activate it.

**Not needed for the sandbox:** an identity card, a bank account or a real card. If the page asks for one, stop and ask.

## What is built (2027-01-02, by my co-founder)

- **A link for one charged month**, made on our server (`src/platform/safepay.ts`, `payLink` in `billing.ts`). The owner pays on Safepay's page, so no card number reaches us or a chat. Asked again, it is the same payment, so a month can't be paid twice. None is given while a dispute is open.
- **Safepay's signed message** (`/webhooks/safepay`) marks the month as paid once, and only for the exact amount. The shop comes from our own record, never from the message.
- **Asking Safepay ourselves**, when its message is late or lost.
- The owner comes back to a page that says "we are waiting for Safepay". It never says "paid", because anyone can open it.
- Only the sandbox's address is in the code. Going live needs a change by a person.

Tested with a stand-in for Safepay (`test/platform/payments.test.ts`, 11 tests): a wrong, missing or other signature, a wrong amount or currency, a repeat, another shop's month, a failed try, Safepay down, two presses at once.

**Not tested:** anything with the real sandbox. The stand-in was written from Safepay's docs, which could differ from what it really sends.

## What is left

1. I put the two keys in `.dev.vars`.
2. One run with a test card, on my computer, from an approved month to "paid". Nothing is deployed, and the books are in the program's memory:
   `node --env-file=.dev.vars --import tsx scripts/payment-trial.ts`, from `venture/product`. Use a card from [Safepay's test cards](https://safepay-docs.netlify.app/developers/safepay/test-cards), **never a real one**.
3. The same with a card that Safepay says must fail.
4. Safepay's signed message needs the dev copy: run `scripts/migrate-platform.ts` (one new column), set three secrets, turn on `SAFEPAY_READY` in `cloudflare.config.ts`, deploy, and add the address under Developers > Endpoints. Each of these needs my yes.
5. An unpaid owner in Claude or ChatGPT still gets a message without a link.
6. Nothing tells me about a refund, a wrong amount or a payment we don't know: I must look in Safepay's dashboard. A log line for these needs my yes.

## The test payment, in Paddle's sandbox (2027-01-02)

Run on my computer with `scripts/payment-trial.ts paddle`, the books in the program's memory, nothing deployed. My co-founder typed the cards, which Paddle publishes for tests.

| What was done | What happened |
| --- | --- |
| One made-up month approved | PKR 1,000 due, new work not allowed |
| Paid with the test card that must fail | "This payment was declined by your bank", and the month stayed unpaid |
| Paid with the working test card | Paddle said paid when our program asked it: PKR 0 due, new work allowed |
| A second payment for the same month | Refused: `ALREADY_PAID` |

**What it doesn't prove:**

- **Rupees.** Paddle has none, so one US cent stood for one rupee ($10.00 for PKR 1,000). That isn't an exchange rate, and no shop is billed this way.
- **Safepay.** Nothing here ran against its sandbox.
- **Signed messages.** Our program asked Paddle for the result; Paddle's own messages to us aren't built.
- **The running product.** It doesn't use `src/platform/paddle.ts`; only the trial does.

The two Paddle keys are in `.env.paddle`, which Git ignores. Paddle's checkout gave an error for an `example.com` email, so a made-up address in a public test inbox was used.

This doesn't make the step done by itself. A lawyer still reads the terms.
