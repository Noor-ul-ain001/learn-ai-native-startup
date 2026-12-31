# A6 options: a paid or no-training model for real pages

**Draft by my co-founder, 2026-12-30, at my request. Every source below was read on 2026-12-30. This is evidence, not legal advice; the lawyer should read it with the privacy notice. No option is chosen here: my 2026-12-30 decision (Option A in [a6-model-terms.md](a6-model-terms.md)) still holds, so no real page goes to a model yet.**

**The question.** Which route lets a photo of a real udhaar page (customers' names and what they owe) go to a model, on terms that allow it, do not train on it, and keep the retained copy short and stated? [a6-model-terms.md](a6-model-terms.md) shows the free Google AI Studio endpoint does not qualify. This note lays out two routes that could, what each costs, what each needs in code and what each leaves open.

## What any route must meet

1. Primary terms allow personal and financial data for this use, do not train on it, and say how long prompts are kept.
2. A lawyer reads those terms with the privacy notice and the data permission before any real page.
3. The code keeps the wall: `src/platform/models.ts` lets a model see `personal` and `customer-financial` data only if its entry lists both classes; with no allowed model, `NoModelAllowed` is thrown and a person does the work. A fallback route must never leave the chosen terms.
4. Cost per page fits under the guessed PKR 100 per job model line in [first-price.md](first-price.md) (an estimate follows).
5. Accuracy on handwriting is tested separately on made-up pages ([model-trial.md](model-trial.md)); both routes below are untested on pages.

## Option 1: OpenRouter paid route, Claude Haiku 5.5, routed only to Amazon Bedrock

**What it is.** Keep the existing OpenRouter path and API key. Add `anthropic/claude-haiku-5.5` as the real-page model and send a request-level provider routing object that allows only ZDR endpoints, refuses stored data and allows only Amazon Bedrock.

**Price and endpoints** (OpenRouter public API, read 2026-12-30):

- `https://openrouter.ai/api/v1/models/anthropic/claude-haiku-5.5/endpoints` lists five endpoints. Google (`google-vertex/global`) and Amazon Bedrock (`amazon-bedrock`) are both `"prompt":"0.0000001"`, `"completion":"0.0000005"` (USD per token: **$0.10 per million input tokens, $0.50 per million output tokens**). Anthropic, Claude Platform on AWS and Azure are the other endpoints.
- Provider metadata on <https://openrouter.ai/anthropic/claude-haiku-5.5> (read 2026-12-30):
  - Google: `"training":false`, `"retainsPrompts":false`, `"safetyRetention":false`, `"verifiedZdr":true`, `"canPublish":false`, terms `https://cloud.google.com/terms/`.
  - Amazon Bedrock: `"training":false`, `"retainsPrompts":false`, `"safetyRetention":false`, `"verifiedZdr":true`, `"canPublish":false`, terms `https://aws.amazon.com/service-terms/`.
  - Anthropic: `"retainsPrompts":true`, `"retentionDays":30`, `"verifiedZdr":false`. Claude Platform on AWS: same. Azure: `"retainsPrompts":false`, `"verifiedZdr":false`.
  - So a request that wants a ZDR endpoint and no data collection must be restricted to Google Vertex or Amazon Bedrock; the others do not qualify on those labels.

**Primary terms for Amazon Bedrock** (read 2026-12-30):

- <https://aws.amazon.com/bedrock/faqs/>: "With Amazon Bedrock, your content is not used to improve the base models and is not shared with any model providers."
- Same page: "Will AWS and third-party model providers use customer inputs to or outputs from Amazon Bedrock to train Amazon Nova, Amazon Titan or any third-party models? No, AWS and the third-party model providers will not use any inputs to or outputs from Amazon Bedrock to train Amazon Nova, Amazon Titan, or any third-party models."
- Same page: "Does Amazon Bedrock retain or share my content when a model requires abuse detection? Some models require Amazon Bedrock to store inputs and outputs for a limited time for abuse detection. AWS stores and processes this retained content, and it is not shared with third-party model providers."
- Same page: "Are user inputs and model outputs made available to third-party model providers? No. Users' inputs and model outputs are not shared with any model providers."
- <https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html>: "Amazon Bedrock gives you explicit control over whether the inputs and outputs from your inference requests are retained."
- Same page, mode `none`: "Zero data retention. Amazon Bedrock doesn't write your inputs or outputs to durable storage or share them with the model provider, except as the AWS Service Terms describe for content that automated systems flag as potential child sexual abuse material (CSAM)."
- Same page: "Amazon Bedrock doesn't share your content with model providers under any mode." and "If your data retention mode for an account or project in a Region is none and you invoke a model that requires retention, Amazon Bedrock blocks the request and returns an error."
- Same page names Claude Fable 5, Claude Fable 5.1, Claude Fable 5.2 and Claude Opus 5.6 as models that require human review with modes `aws_review` or `provider_data_share`; Claude Haiku is not named in that example.

**Primary terms for Google Vertex (if the request were allowed to go there)** (read 2026-12-30):

- <https://cloud.google.com/vertex-ai/generative-ai/docs/data-governance>: "As outlined in "Training Restriction" in the Service Terms section of the Service Specific Terms, Google won't use your data to train or fine-tune any AI/ML models without your prior permission or instruction. This applies to all managed models on the Gemini platform, including GA and pre-GA models."
- Same page, "Anthropic's Claude models": "For Anthropic's Claude models on the Gemini platform, Anthropic defines Zero Data Retention (ZDR) and program eligibility. Google doesn't define ZDR for these models. By default, Google-managed Claude Opus models (other than Claude Opus 5.6), Claude Sonnet, and Claude Haiku models without Anthropic's Cyber Verification Program (CVP) enabled aren't subject to 30-day abuse-monitoring logging, and they require no ZDR enrollment."
- Because Google and Anthropic split the ZDR definition on Vertex, the cleaner request for this option is Bedrock only: `only: ["amazon-bedrock"]`, `allow_fallbacks: false`, `zdr: true`, `data_collection: "deny"`.

**OpenRouter's routing fields** (<https://openrouter.ai/docs/features/provider-routing>, read 2026-12-30):

- "`data_collection` | "allow" | "deny" | "allow" | Control whether to use providers that may store data."
- "`zdr` boolean - Restrict routing to only ZDR (Zero Data Retention) endpoints."
- "`only` string[] - List of provider slugs to allow for this request."
- "`allow_fallbacks` boolean true Whether to allow backup providers when the primary is unavailable."
- The existing limits quoted in [a6-model-terms.md](a6-model-terms.md) still apply: OpenRouter's Data Policy tags are "not a definitive source", its terms put the duty to review Model Terms on the user, its privacy policy says "**OpenRouter does not use your Inputs or Outputs for model training.**" but "**Some Model Providers may use your Inputs and Outputs for model training or improvement.**", and prompts may be retained for CSAM review "in flight" (data collection doc). OpenRouter's policy also says personal data may be transferred to the US or outside the EEA and UK.

**What is still unknown for Option 1:**

- OpenRouter is the Amazon Bedrock account holder, not me. I see OpenRouter's `verifiedZdr: true` label for the Bedrock endpoint, but not OpenRouter's own AWS account retention setting. The lawyer should ask OpenRouter to confirm it in writing.
- My OpenRouter account settings (training toggle, data policy) were not checked because I did not sign in. The request-level `zdr` / `data_collection` / `only` fields are what make the routing itself refuse a non-ZDR endpoint.
- OpenRouter's fees or payment method for buying credits are not checked here.
- Data may be processed outside Pakistan (US and other countries); the privacy notice must say so.
- Accuracy of Claude Haiku 5.5 on handwritten udhaar pages is untested.

**What Option 1 needs in code** (not done): add the model to `MODELS` with `classes: ["personal", "customer-financial"]`, `provider: "openrouter"`, price `0.10` / `0.50`; send the provider routing object with the request. The installed `@earendil-works/pi-ai` 1.8.x has `anthropic/claude-haiku-5.5` in its OpenRouter catalog and a `complete` option `onPayload?: (payload, model) => unknown | undefined | Promise<unknown | undefined>` (`dist/types.d.ts`, read 2026-12-30) where the `provider` object can be added. Tests must show that a real page still fails with no allowed model, that the routing object is sent, and that `NoModelAllowed` never falls through to a provider outside the allow-list. The Go/No-Go also needs the model trial on made-up pages.

**Cost estimate (estimate, not measured):**

| Line | Value |
| --- | ---: |
| Price | $0.10 per M input tokens; $0.50 per M output tokens |
| Token guess per page | 4,000 input + 1,000 output (guessed; the 2026-12-22 live run was rate-limited and recorded 0 ok runs in `product/docs/extraction-live-results.json`) |
| Cost per page | $0.0004 + $0.0005 = **$0.0009** (about **PKR 0.25** at the guessed PKR 280/USD in first-price.md) |
| Extraction calls per job | 27.9 measured on 50 made-up shops (`product/docs/cost-report.md`) |
| Model cost per closed month | about $0.025 (about **PKR 7**) |

## Option 2: Direct Google Gemini API, paid tier (no OpenRouter)

**What it is.** Call Google's Gemini API directly from the Worker with a paid Google Cloud project (active Cloud Billing) and a Gemini API key. Google's own model reads the page; OpenRouter leaves the path. Candidate models already in the installed `@earendil-works/pi-ai` Google catalog: `gemini-3.1-flash-lite` or `gemini-3.5-flash-lite`.

**Price** (<https://ai.google.dev/gemini-api/docs/pricing>, read 2026-12-30; Paid Tier, per 1M tokens in USD):

- Gemini 3.1 Flash-Lite: "Input price ... $0.25 (text / image / video) $0.50 (audio)"; "Output price (including thinking tokens) ... $1.50".
- Gemini 3.5 Flash-Lite: "Input price ... $0.30 (text / image / video / audio)"; "Output price (including thinking tokens) ... $2.50".
- The same page lists a Free Tier ("Free of charge"); that free tier is the Unpaid Service, which [a6-model-terms.md](a6-model-terms.md) shows cannot take real pages. Only the paid tier is in view here.

**Primary terms** (<https://ai.google.dev/gemini-api/terms>, "Effective March 23, 2026", read 2026-12-30; full quotes in [a6-model-terms.md](a6-model-terms.md) section 4):

- Paid Service definition: "Your access to Google AI Studio is a "Paid Service" even when it is offered free of charge, as long as the account you are using to access Google AI Studio has access to a Cloud Project with an associated and active Cloud Billing account or is a Workspace enterprise account."
- Paid data use: "When you use Paid Services, including, for example, the paid quota of the Gemini API, Google doesn't use your prompts (including associated system instructions, cached content, and files such as images, videos, or documents) or responses to improve our products, and will process your prompts and responses in accordance with the Data Processing Addendum for Products Where Google is a Data Processor. For Paid Services, Google logs prompts and responses for a limited period of time, solely for detecting and preventing violations of the Prohibited Use Policy to maintain the safety and security of the Services, and any required legal or regulatory disclosures. This data may be stored transiently or cached in any country in which Google or its agents maintain facilities."
- Regional condition: "**You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom.**" The available-regions page read on 2026-12-30 lists Pakistan.
- Google's general privacy policy says data may be processed on servers outside the country where you live; the paid terms point to the Data Processing Addendum, which the lawyer should read.

**What is still unknown for Option 2:**

- I did not open or test a Google Cloud billing account; whether my payment method works for this and the current setup steps are untested.
- Paid-tier prompts are still logged "for a limited period of time" for abuse enforcement; this is not zero retention. The exact period and the DPA are for the lawyer.
- Accuracy of either Gemini model on handwritten udhaar pages is untested.
- A new secret (`GEMINI_API_KEY`) has to be set by me outside the chat, in `.dev.vars` and in each Worker copy.

**What Option 2 needs in code** (not done): widen the model provider type in `src/platform/models.ts` beyond `"openrouter"`, add the chosen Gemini model with `classes: ["personal", "customer-financial"]`; in `src/extraction.ts` pick the provider from the model entry (`googleProvider()` from `@earendil-works/pi-ai`, which reads `GEMINI_API_KEY` and uses `https://generativelanguage.googleapis.com/v1beta`) instead of always `openrouterProvider()`; keep the `NoModelAllowed` wall and rerun the model policy tests. `gemini-3.1-flash-lite` and `gemini-3.5-flash-lite` are in the installed pi-ai Google catalog (`dist/providers/data/google.json`, read 2026-12-30).

**Cost estimate (estimate, not measured):**

| Line | Gemini 3.1 Flash-Lite | Gemini 3.5 Flash-Lite |
| --- | ---: | ---: |
| Price per M tokens (in / out) | $0.25 / $1.50 | $0.30 / $2.50 |
| Per page (4,000 in + 1,000 out guessed) | $0.0010 + $0.0015 = **$0.0025** (about **PKR 0.70**) | $0.0012 + $0.0025 = **$0.0037** (about **PKR 1.04**) |
| Model cost per closed month (27.9 calls) | about $0.070 (about **PKR 20**) | about $0.103 (about **PKR 29**) |

Both are below the guessed PKR 100 model line in [first-price.md](first-price.md), as is Option 1. These are arithmetic on guessed token counts, not measured bills; photos and thinking tokens can raise them.

## The alternate model on Option 1

`openai/gpt-6-luna` on OpenRouter is the same shape: $0.10 in / $0.50 out per M tokens, six endpoints, and the model page shows Google and Amazon Bedrock endpoints with `"training":false`, `"retainsPrompts":false`, `"verifiedZdr":true`. It is only worth considering if the model trial shows Claude Haiku 5.5 reads handwriting poorly. Endpoints and prices from `https://openrouter.ai/api/v1/models/openai/gpt-6-luna/endpoints` and `https://openrouter.ai/openai/gpt-6-luna` (read 2026-12-30).

## What my scan did not shortlist

OpenRouter's public model list on 2026-12-30 had 491 models, 357 with image input and a paid price. I screened the 35 cheapest and read their model pages' provider metadata. Many showed providers with `training:false` and `retainsPrompts:false` but `verifiedZdr:false` (for example DeepInfra, Together, Fireworks, Mistral direct); those would be excluded by `zdr: true`, so I did not put them forward. That screen is a starting point only, not terms evidence: every provider's own terms still have to be read, and OpenRouter's labels are its own.

## What I need from me

- Choose Option 1 (OpenRouter, paid, Claude Haiku 5.5, Bedrock-only) or Option 2 (direct Gemini API paid tier, and which Flash-Lite), or say to stay on Option A and park real pages.
- Once chosen, record it in [decision-log.md](decision-log.md); then I will do the code, tests, privacy-notice and `security-review.md` updates, and the model trial on made-up pages will run before any real page.
- Before any real page: the lawyer reads the chosen provider's terms and the privacy notice, and the A6 block in `security-review.md` is updated.
