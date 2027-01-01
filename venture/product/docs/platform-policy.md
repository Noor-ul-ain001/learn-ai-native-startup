# Platform policy (step 29)

Drafted by my co-founder. On 2027-01-01 I agreed to its main rules from a summary in the chat: the three workers and that none can approve, no model for real pages yet, suspend and retire, and the limits. The code enforces every line that names a file.

## Workers (`src/platform/workers.ts`)

| Worker | May | May not |
| --- | --- | --- |
| page-reader | Read a page, propose its lines | Approve, close, answer about the books |
| month-closer | Draft statements, prepare the close | Approve anything |
| books-answerer | Answer from the books | Write anything |

An owner can suspend or retire a worker for their own shop. Retired is final. A close already running is finished; no new one starts.

## Models (`src/platform/models.ts`)

- A page is personal and customer-financial data. A model may read it only if it is listed for both classes.
- **Today no model is.** The free model reads made-up pages only, so with real data every reading is refused until I choose a model.
- A fallback goes only to a model that is listed for the same data.
- AI Gateway is for the dev copy only (my decision, 2027-01-01). The code refuses it for real pages and without its token, and tells it to keep no page in its log or cache. The gateway `ledger-desk-dev` exists, limited to 30 calls a minute. It is still switched off (`GATEWAY_READY` in `cloudflare.config.ts`) until its token is set.

## Public API and webhooks

- A key belongs to one shop and one member, is shown once and is stored as a hash. It can read or propose, never approve.
- 60 calls a minute for each key, and 30 pages a day for each shop.
- One webhook event, `close.ready`: it carries the month and nothing about a customer. It is signed, and tried six times.

## Not used yet

`src/platform/context.ts` (the context budget) is tested but no live worker calls it. The page reader sends one photo and a fixed prompt.
