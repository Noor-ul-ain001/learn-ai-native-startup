# A6 evidence: the free page reader's data terms

**Draft by my co-founder, 2026-12-30, at my request. Every source below was read on 2026-12-30. This is evidence, not legal advice; the lawyer should read it with the privacy notice.**

**Question.** A6 in `security-review.md` says: a page photo goes to a free model on OpenRouter, whose data terms I haven't checked, so only made-up pages are sent. Can a real owner's page go to this free model?

**Short answer for my decision.** No, not under the free endpoint's current terms. On 2026-12-30 the only endpoint listed for `google/gemma-4-31b-it:free` is Google AI Studio. OpenRouter's endpoint listing does not say whether its Google AI Studio access is an "Unpaid Service" or a "Paid Service" under Google's terms, so the safe reading is Unpaid Service. Google's terms for unpaid Google AI Studio / Gemini API say Google uses the submitted content and responses to improve its products and machine learning, human reviewers may read them, and Google says: "**Do not submit sensitive, confidential, or personal information to the Unpaid Services.**" A real udhaar page carries customers' names and what they owe. The free route stays for made-up pages only; on 2026-12-30 I chose Option A below and recorded it in the decision log, so no real page goes to the free endpoint until I choose a paid or no-training model.

## What our code sends today

- `src/extraction.ts` line 136 sets `LIVE_EXTRACTION_MODEL = { provider: "openrouter", id: "google/gemma-4-31b-it:free" }`. The request sends the page photo (base64 image) and the extraction prompt through OpenRouter. The call (lines 186–202) has no `provider` routing object, so it does not set `provider.data_collection` or `provider.zdr`.
- `src/platform/models.ts`: the model's entry says `classes: ["public"]` and `why: "Free endpoints may keep or learn from what they are sent, so it reads made-up pages only."` `pageClasses(false)` (a real page) returns `["personal", "customer-financial"]`; `route()` finds no allowed model and `callInPolicy` throws `NoModelAllowed`. So a real page is refused in code today.
- **Not verified:** the owner's OpenRouter account privacy settings. Our code does not force `data_collection: "deny"` or `zdr: true`, and I did not sign in to check the account's toggles.

## Point-by-point evidence (all sources read 2026-12-30)

| Point | Primary source URL | Exact quote or finding |
| --- | --- | --- |
| Which provider serves the free model | <https://openrouter.ai/api/v1/models/google/gemma-4-31b-it:free/endpoints> | `"provider_name":"Google AI Studio"`, `"tag":"google-ai-studio"`, pricing `"prompt":"0"`, `"completion":"0"`; the response lists one endpoint. |
| The provider data-policy label OpenRouter shows | <https://openrouter.ai/google/gemma-4-31b-it:free> (provider metadata embedded in the page) | `"training":false`, `"trainingOpenRouter":false`, `"retainsPrompts":true`, `"retentionDays":55`, `"verifiedZdr":false`, `"requiresUserIDs":true`, `"headquarters":"US"`, `"termsOfServiceURL":"https://cloud.google.com/terms/"`, `"privacyPolicyURL":"https://cloud.google.com/terms/cloud-privacy-notice"`. |
| OpenRouter says its label is not definitive | <https://openrouter.ai/docs/features/provider-routing> | "Some model providers may log prompts, so we display them with a **Data Policy** tag on model pages. This is not a definitive source of third party data policies, but represents our best knowledge." |
| OpenRouter's default provider routing allows storage and training | <https://openrouter.ai/docs/features/provider-routing> | "`allow`: (default) allow providers which store user data non-transiently and may train on it"; "When `zdr` is set to `true`, the request will only be routed to ZDR endpoints." |
| I must review the model's own terms | <https://openrouter.ai/terms> (Last Updated: August 31, 2026) | "You are solely responsible for reviewing the Model Terms applicable to each Model before accessing or using that Model and for determining whether the applicable Model Terms allow you and your Authorized Users to access and use the Service, Inputs, and Outputs as you intend." |
| OpenRouter's own training and retention | <https://openrouter.ai/privacy> (Last Updated: December 2, 2026) | "**OpenRouter does not use your Inputs or Outputs for model training.**"; "**Some Model Providers may use your Inputs and Outputs for model training or improvement.**"; "OpenRouter cannot control Model Provider-side training once user data is transmitted to a training-permitted Model Provider." |
| Prompt retention on OpenRouter's side | <https://openrouter.ai/docs/guides/privacy/data-collection> | "OpenRouter does not store your prompts or responses, *unless* you opt in to one or both of the following, or content is flagged as potential CSAM"; "OpenRouter retains prompts only when you opt in, or when retention is needed for CSAM review, reporting, and related legal preservation." |
| Free-model training setting and opt-out | <https://openrouter.ai/docs/guides/privacy/provider-logging> | "On your account settings page, you can set whether you would like to allow routing to providers that may train on your data (according to their own policies). There are separate settings for paid and free models. Wherever possible, OpenRouter works with providers to ensure that prompts will not be trained on, but there are exceptions. If you opt out of training in your account settings, OpenRouter will not route to providers that train. This setting has no bearing on OpenRouter's own policies and what we do with your prompts." |
| Google AI Studio: unpaid use, human review | <https://ai.google.dev/gemini-api/terms> (Effective March 23, 2026) | "When you use Unpaid Services, including, for example, Google AI Studio and the unpaid quota on Gemini API, Google uses the content you submit to the Services and any generated responses to provide, improve, and develop Google products and services and machine learning technologies, including Google's enterprise features, products, and services, consistent with our Privacy Policy."; "To help with quality and improve our products, human reviewers may read, annotate, and process your API input and output."; "**Do not submit sensitive, confidential, or personal information to the Unpaid Services.**" |
| Paid-service exception | <https://ai.google.dev/gemini-api/terms> | "Your access to Google AI Studio is a "Paid Service" even when it is offered free of charge, as long as the account you are using to access Google AI Studio has access to a Cloud Project with an associated and active Cloud Billing account or is a Workspace enterprise account." |
| Country: OpenRouter and transfers | <https://openrouter.ai/google/gemma-4-31b-it:free> (provider metadata); <https://openrouter.ai/privacy> | `"headquarters":"US"`; "When you access our Site or Service, your personal data may be transferred to our servers in the US, or to other countries outside the European Economic Area ("EEA") and the UK." |
| Country: Google processing | <https://policies.google.com/privacy> (Effective December 10, 2026); <https://ai.google.dev/gemini-api/terms> | "We maintain servers around the world and your information may be processed on servers located outside of the country where you live."; "This data may be stored transiently or cached in any country in which Google or its agents maintain facilities." (Paid Services section) |
| Subprocessors | <https://openrouter.ai/privacy>; <https://cloud.google.com/terms/cloud-privacy-notice>; <https://cloud.google.com/terms/subprocessors> | OpenRouter: "We may employ other companies and individuals to facilitate our Site and Service ("Service Providers"), provide the Service on our behalf, perform Service-related services or assist us in analyzing how our Site and Service are used." (no named subprocessor list found in its policy or docs). Google Cloud: "There may be cases where Google entrusts the processing of information to subprocessors or its subsidiaries or affiliates."; subprocessors page: "Google and its affiliates engage the third-party entities in the table below to perform limited activities in connection with the Google Cloud Platform Services." |
| Deletion and opt-out | <https://openrouter.ai/privacy>; <https://policies.google.com/privacy> | OpenRouter: "If you no longer wish to use our Service, or no longer wish to have your personal data be processed, you may request to delete your account and the information in your account, subject to certain limitations, by emailing us at privacy@openrouter.ai." and "You may request deletion of your data by contacting us at privacy@openrouter.ai." Google Privacy Policy: "When you delete data, we follow a deletion process to make sure that your data is safely and completely removed from our servers or retained only in anonymized form." Google's API terms give a deletion statement for tuned models, not for ordinary prompts. |
| Regional condition | <https://ai.google.dev/gemini-api/terms>; <https://ai.google.dev/gemini-api/docs/available-regions> | "**You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom.**"; "If you're in the European Economic Area, Switzerland, or the United Kingdom, the terms under "How Google uses Your Data" in "Paid Services" apply to all Services, including Google AI Studio and unpaid quota in the Gemini API, even though they are offered free of charge."; "The Gemini API and Google AI Studio are available in the following countries and territories." (the list includes Pakistan). |
| Can a real page go to the free model? | This evidence and `src/platform/models.ts` | No. On Google's unpaid-service terms, the content is used to improve products and machine learning, reviewers may read it, and personal or confidential information should not be submitted; OpenRouter does not show whether its access is paid or unpaid. Our code allows this model only for `public` data, so a real page throws `NoModelAllowed`. |

## Where the free model actually goes

Sources: OpenRouter endpoint list, <https://openrouter.ai/api/v1/models/google/gemma-4-31b-it:free/endpoints> (read 2026-12-30), and the model page's guide, <https://openrouter.ai/google/gemma-4-31b-it:free/llms.txt> (read 2026-12-30).

- One endpoint only: `"provider_name":"Google AI Studio"`, `"tag":"google-ai-studio"`, `"model_id":"google/gemma-4-31b-it:free"`, name `Google AI Studio | google/gemma-4-31b-it-20260402:free`, pricing `"prompt":"0"`, `"completion":"0"`.
- The guide says: "Free-variant prices for `google/gemma-4-31b-it:free`, per provider, in the unit each provider bills (tokens, images, seconds of video, or characters of audio). Pay-as-you-go with no markup on the provider's price." and lists "- Google AI Studio: Free". It also says: "`google/gemma-4-31b-it:free` is not currently available through EU in-region routing."
- OpenRouter's model page provider metadata, embedded in <https://openrouter.ai/google/gemma-4-31b-it:free> (read 2026-12-30): `"training":false`, `"trainingOpenRouter":false`, `"retainsPrompts":true`, `"retentionDays":55`, `"verifiedZdr":false`, `"requiresUserIDs":true`, `"headquarters":"US"`, `"termsOfServiceURL":"https://cloud.google.com/terms/"`, `"privacyPolicyURL":"https://cloud.google.com/terms/cloud-privacy-notice"`.

**Why the label "training: false" is not enough on its own:** OpenRouter says its labels are not definitive (section 3 below), its privacy policy points to the Model Provider's own terms, and the endpoint's own provider is Google AI Studio, whose Gemini API Additional Terms say unpaid Google AI Studio is an Unpaid Service that uses the content to improve products and machine learning. OpenRouter's metadata does not show whether its Google AI Studio access is an Unpaid Service or a Paid Service under a billed Cloud project or enterprise account.

## Sources and exact quotes

### 1. OpenRouter Terms of Service

Source: <https://openrouter.ai/terms>, OpenRouter, "Last Updated: August 31, 2026" (read 2026-12-30).

- §5.1: "You are solely responsible for reviewing the Model Terms applicable to each Model before accessing or using that Model and for determining whether the applicable Model Terms allow you and your Authorized Users to access and use the Service, Inputs, and Outputs as you intend."
- §6.1: "Some Models may store or train on your Inputs for improving their own large language models and may allow you to opt-out of model training, as described in their Model Terms. Where possible, OpenRouter has opted out of model training with the Models it uses. OpenRouter strives to accurately represent the status of prompt logging and training for each Model on our Site. However, OpenRouter is not liable for errors or misrepresentations made in any Model Terms. You are encouraged to review Model Terms yourself as needed."
- §16: "OPENROUTER MAKES NO REPRESENTATION OR WARRANTY REGARDING ANY MODEL PROVIDER'S DATA HANDLING, RETENTION, TRAINING, SECURITY, AVAILABILITY, OR INTELLECTUAL PROPERTY PRACTICES."

### 2. OpenRouter Privacy Policy

Source: <https://openrouter.ai/privacy>, OpenRouter, "Last Updated: December 2, 2026" (read 2026-12-30).

- "When you submit Inputs through the Service, those Inputs are transmitted to the Model Provider you select, or that is selected through automatic routing, as applicable. Different Model Providers have different data practices, including with respect to whether they retain or use your Inputs and Outputs to train, fine-tune, evaluate, or improve their Models. **Some Model Providers may use your Inputs and Outputs for model training or improvement.**"
- "Where disclosed to us, we label Models that do not use your data for training. If you do not want your Inputs used for model training, select a Model or Model Provider that commits to not using your data for that purpose."
- "**OpenRouter does not use your Inputs or Outputs for model training.**"
- "With Model Providers. When you use our Service, we transmit your Inputs to the Model Provider(s) you select. Model Providers process your Inputs to generate Outputs and may, depending on their own terms and data practices, retain and use your Inputs and Outputs for their own purposes, such as model training and improvement."
- "OpenRouter cannot control Model Provider-side training once user data is transmitted to a training-permitted Model Provider."
- "Image, audio, and video data submitted through the Service is transmitted to the applicable Model Provider for inference. We do not persist image, audio or video files beyond the duration necessary to route the request, except as required for abuse detection, security, billing, or legal compliance." ... "Model Providers' retention practices vary; check the applicable provider's data practices. You may request deletion of your data by contacting us at privacy@openrouter.ai."
- "When you access our Site or Service, your personal data may be transferred to our servers in the US, or to other countries outside the European Economic Area ("EEA") and the UK."
- "Website Service Providers. We may employ other companies and individuals to facilitate our Site and Service ("Service Providers"), provide the Service on our behalf, perform Service-related services or assist us in analyzing how our Site and Service are used. The Service Providers have access to your personal data only to perform these tasks on our behalf and are obligated not to disclose or use it for any other purpose. The Service Providers are bound by contractual obligations to keep personal data confidential and use it only for the purposes for which we disclose it to them." (The policy also says "Presently, we use Google Analytics." and names PostHog for site analytics; no complete named subprocessor list appears in the policy.)
- "If you no longer wish to use our Service, or no longer wish to have your personal data be processed, you may request to delete your account and the information in your account, subject to certain limitations, by emailing us at privacy@openrouter.ai. Once you submit your request, we will send an email to the email address linked to your account requesting that you confirm your deletion request. Once you confirm your request to delete your account and data, your account will no longer be accessible while we process your request. Once you confirm your request, this process cannot be canceled, undone, withdrawn, or reversed. When your account is deleted, all associated personal data is deleted, unless we are required to maintain it for regulatory and compliance purposes or for a legal or business necessity."

### 3. OpenRouter's data collection and routing docs

Sources (read 2026-12-30):

- <https://openrouter.ai/docs/guides/privacy/data-collection>:
  - "OpenRouter retains prompts only when you opt in, or when retention is needed for CSAM review, reporting, and related legal preservation."
  - "OpenRouter does not store your prompts or responses, *unless* you opt in to one or both of the following, or content is flagged as potential CSAM".
  - "**CSAM screening:** OpenRouter will screen inference requests, including ZDR traffic, for child sexual abuse material (CSAM) in flight. Content flagged as potential CSAM may be retained for human review, reporting, and preservation where required by law."
  - "**Anonymous Input Categorization:** OpenRouter samples a small number of prompts for categorization to power our reporting and model ranking. If you are not opted in to OpenRouter use of inputs/outputs, any categorization of your prompts is stored completely anonymously and never associated with your account or user ID. The categorization is done by model with a zero-data-retention policy."
- <https://openrouter.ai/docs/features/provider-routing>:
  - "`data_collection` | "allow" | "deny" | "allow" | Control whether to use providers that may store data."
  - "`allow`: (default) allow providers which store user data non-transiently and may train on it"
  - "`deny`: use only providers which do not collect user data"
  - "Some model providers may log prompts, so we display them with a **Data Policy** tag on model pages. This is not a definitive source of third party data policies, but represents our best knowledge."
  - "When `zdr` is set to `true`, the request will only be routed to ZDR endpoints."
  - "You can view the terms of service for each provider below. You may not violate the terms of service or policies of third-party providers that power the models on OpenRouter."
- <https://openrouter.ai/docs/guides/privacy/provider-logging>:
  - "On your account settings page, you can set whether you would like to allow routing to providers that may train on your data (according to their own policies). There are separate settings for paid and free models. Wherever possible, OpenRouter works with providers to ensure that prompts will not be trained on, but there are exceptions. If you opt out of training in your account settings, OpenRouter will not route to providers that train. This setting has no bearing on OpenRouter's own policies and what we do with your prompts."
  - "**Unknown** means OpenRouter hasn't verified that policy."
- <https://openrouter.ai/docs/faq>:
  - "We log basic request metadata (timestamps, model used, token counts). Prompt and completion are not logged by default. We do zero logging of your prompts/completions, even if an error occurs, unless you opt-in to logging them."
  - "Providers that do log, or where we have been unable to confirm their policy, will not be routed to unless the model training toggle is switched on in the privacy settings tab."
  - "For free models, rate limits are determined by the credits that you have purchased. If you have purchased at least 10 credits, your free model rate limit will be 1000 requests per day. Otherwise, you will be rate limited to 50 free model API requests per day."

### 4. Google's terms for Google AI Studio and Gemini API

Source: <https://ai.google.dev/gemini-api/terms>, "Gemini API Additional Terms of Service", "Effective March 23, 2026" (read 2026-12-30).

- Scope: "To use Gemini API, Google AI Studio, and the other Google developer services that reference these terms (collectively, the "**APIs**" or "**Services**"), you must accept (1) the Google APIs Terms of Service (the "**API Terms**"), and (2) these Gemini API Additional Terms of Service (the "**Additional Terms**")."
- Unpaid Services: "Any Services that are offered free of charge like direct interactions with Google AI Studio or unpaid quota in Gemini API are unpaid Services (the "**Unpaid Services**")."
- How Google uses data for Unpaid Services: "When you use Unpaid Services, including, for example, Google AI Studio and the unpaid quota on Gemini API, Google uses the content you submit to the Services and any generated responses to provide, improve, and develop Google products and services and machine learning technologies, including Google's enterprise features, products, and services, consistent with our Privacy Policy."
- Human review: "To help with quality and improve our products, human reviewers may read, annotate, and process your API input and output. Google takes steps to protect your privacy as part of this process. This includes disconnecting this data from your Google Account, API key, and Cloud project before reviewers see or annotate it. **Do not submit sensitive, confidential, or personal information to the Unpaid Services.**"
- Paid Services: "Your access to Google AI Studio is a "Paid Service" even when it is offered free of charge, as long as the account you are using to access Google AI Studio has access to a Cloud Project with an associated and active Cloud Billing account or is a Workspace enterprise account."
- EEA, Switzerland and UK: "If you're in the European Economic Area, Switzerland, or the United Kingdom, the terms under "How Google uses Your Data" in "Paid Services" apply to all Services, including Google AI Studio and unpaid quota in the Gemini API, even though they are offered free of charge."
- How Google uses data for Paid Services: "When you use Paid Services, including, for example, the paid quota of the Gemini API, Google doesn't use your prompts (including associated system instructions, cached content, and files such as images, videos, or documents) or responses to improve our products, and will process your prompts and responses in accordance with the Data Processing Addendum for Products Where Google is a Data Processor. For Paid Services, Google logs prompts and responses for a limited period of time, solely for detecting and preventing violations of the Prohibited Use Policy to maintain the safety and security of the Services, and any required legal or regulatory disclosures. This data may be stored transiently or cached in any country in which Google or its agents maintain facilities."
- Use restrictions: "Use of Google AI Studio and Gemini API is for developers building with Google AI models for professional or business purposes, not for consumer use." ... "You may only access the Services (or make API Clients available to users) within an available region." ... "**You may use only Paid Services when making API Clients available to users in the European Economic Area, Switzerland, or the United Kingdom.**" ... "You must be 18 years of age or older to use the APIs."

### 5. Google APIs Terms of Service

Source: <https://developers.google.com/terms>, "Google APIs Terms of Service", "Last modified: November 9, 2021" (read 2026-12-30).

- §3.a: "YOU AGREE THAT GOOGLE MAY MONITOR USE OF THE APIS TO ENSURE QUALITY, IMPROVE GOOGLE PRODUCTS AND SERVICES, AND VERIFY YOUR COMPLIANCE WITH THE TERMS."
- §5.b: "For the sole purpose of enabling Google to provide, secure, and improve the APIs (and the related service(s)) and only in accordance with the applicable Google privacy policies, you give Google a perpetual, irrevocable, worldwide, sublicensable, royalty-free, and non-exclusive license to Use content submitted, posted, or displayed to or from the APIs through your API Client."
- §7.a: "By using our APIs, Google may use submitted information in accordance with our privacy policies."

### 6. Google Privacy Policy (linked from the Gemini API Additional Terms)

Source: <https://policies.google.com/privacy>, "Effective December 10, 2026" (read 2026-12-30). This is Google's general privacy policy; the Gemini API Additional Terms above are the API-specific terms.

- Deletion: "When you delete data, we follow a deletion process to make sure that your data is safely and completely removed from our servers or retained only in anonymized form."
- Data transfers: "We maintain servers around the world and your information may be processed on servers located outside of the country where you live."
- Sharing with processors: "We provide personal information to our affiliates and other trusted businesses or persons to process it for us, based on our instructions and in compliance with our Privacy Policy and any other appropriate confidentiality and security measures."

### 7. Google Cloud pages linked by OpenRouter's provider metadata

Source: <https://cloud.google.com/terms/>, "Google Cloud Terms of Service" (read 2026-12-30).

- §3.2 Privacy: "Customer is responsible for any consents and notices required to permit (a) Customer's use and receipt of the Services and (b) Google's accessing, storing, and processing of data provided by Customer (including Customer Data, if applicable) under this Agreement."

Source: <https://cloud.google.com/terms/cloud-privacy-notice>, "Google Cloud Privacy Notice" (read 2026-12-30).

- Definition: "Service Data is the personal information Google collects or generates during the provision and administration of the Cloud Services and related technical support, excluding any Customer Data and Partner Data."
- Retention: "We retain most types of Service Data for a set period of time of up to 180 days (the exact number depends on the specific type of data). However, some Service Data may be kept for longer periods where there is a business need."
- Location: "Service Data may be processed on servers located outside of the country where our users and customers are located because Service Data is typically processed by centralized or regionalized operations like billing, support, and security. Regardless of where Service Data is processed, we apply the same protections described in this Privacy Notice."
- Sharing: "We also disclose your Service Data to service providers, partners and other recipients (see the section titled 'How We Share Service Data') that are located or process information in any country in the world."
- Subprocessors: "There may be cases where Google entrusts the processing of information to subprocessors or its subsidiaries or affiliates." and "With regard to the location of subprocessors, please see here." (the link goes to <https://cloud.google.com/terms/subprocessors>).

Source: <https://cloud.google.com/terms/subprocessors>, "Google Cloud Platform Subprocessors" (read 2026-12-30).

- "Google and its affiliates engage the third-party entities in the table below to perform limited activities in connection with the Google Cloud Platform Services. The table shows what activity each entity performs and indicates if an entity is only relevant to a specific Service or Region."
- "The ultimate parent company for all Google Group Subprocessors listed below is Google LLC, which is itself a subsidiary of Alphabet Inc."
- The page lists subprocessors by service (some rows name AI/Gemini platform services) and by country where processing is performed; it does not name Google AI Studio on the page as read.

### 8. Availability and model licence

- Available regions: <https://ai.google.dev/gemini-api/docs/available-regions> (read 2026-12-30): "The Gemini API and Google AI Studio are available in the following countries and territories." The list includes **Pakistan**. No region block for a founder in Pakistan today.
- Gemma terms page: <https://ai.google.dev/gemma/terms> (read 2026-12-30): "The terms below apply to Gemma models listed in the Appendix at bottom of this page. For Gemma 4 terms, see the Gemma 4 license." The Gemma model licence covers model use, not Google's handling of API inputs; the API data terms above are the ones that decide A6.

## What the terms mean for A6

1. **The free route is an Unpaid Service unless OpenRouter's access is through a billed Cloud project or Workspace enterprise account.** OpenRouter's endpoint metadata does not say which it is. The safe reading is Unpaid: Google uses the photo and the answer to improve products and machine learning, and human reviewers may read them. Google explicitly says not to submit sensitive, confidential or personal information.
2. **A real udhaar page is personal and confidential data.** It has customers' names, what they owe, and the shop's business. That falls under Google's "Do not submit sensitive, confidential, or personal information to the Unpaid Services."
3. **OpenRouter's "training: false" tag does not settle it.** OpenRouter itself says model pages' Data Policy tags are "not a definitive source" and that the provider's Model Terms govern; its privacy policy says some Model Providers may train or improve on Inputs and Outputs, and that OpenRouter cannot control provider-side training. The endpoint's metadata also says `retainsPrompts: true`, `retentionDays: 55`, `verifiedZdr: false`; even on OpenRouter's own label, the free endpoint is not zero-retention.
4. **Our code's wall holds.** The model is allowed only for `public` data in `src/platform/models.ts`, so a real page throws `NoModelAllowed` before any call. This wall stays until I choose a real-page model and record why.
5. **Extra conditions if customers are outside Pakistan.** Google's terms allow only Paid Services for API clients available in the EEA, Switzerland or the UK, and the free model has no EU in-region routing. OpenRouter's privacy policy says personal data may be transferred to the US or other countries outside the EEA and UK. Google's privacy policy says information may be processed on servers outside the country where you live. The lawyer should see this for the privacy notice.
6. **Subprocessors are not fully mapped.** OpenRouter's privacy policy says it uses Service Providers but gives no complete list; Google Cloud has a subprocessor list, but the page read does not name Google AI Studio. The lawyer should ask OpenRouter and Google for the current list before real pages.
7. **What is still unknown:** (a) whether OpenRouter's own Google AI Studio access is billed/enterprise (only OpenRouter can say, and its label is not a warranty); (b) the owner's OpenRouter account privacy toggles, which I did not sign in to check; (c) exact storage locations for Google's processing of unpaid prompts beyond the general statements above; (d) OpenRouter's full subprocessor list; (e) whether OpenRouter may add another endpoint for this model later, because our request sets no provider routing (`data_collection`/`zdr`) and the "one endpoint" finding is as of 2026-12-30.

## Decision I made (2026-12-30)

**I chose Option A and recorded it in `venture/docs/decision-log.md` on 2026-12-30:** keep the free model for made-up pages only and leave A6 as a block. No real owner's page is sent to the free Google AI Studio endpoint.

- **Option A (chosen):** keep the free model for made-up pages only and leave A6 as a block. No real page is sent.
- **Option B (not chosen; the route if I later want real pages):** choose a model/provider whose primary terms allow personal and financial data for this use, with a data processing addendum or no-training commitment, and record the choice in `venture/docs/decision-log.md`; then update `src/platform/models.ts`, `src/extraction.ts`, the privacy notice and `security-review.md` A6. If OpenRouter is used, check its privacy settings and a request-level `data_collection: "deny"` / `zdr: true` policy against the chosen model's endpoint; the free Google AI Studio endpoint does not qualify on the present evidence.
- **Real-page routes drafted on 2026-12-30 (not chosen):** [a6-options.md](a6-options.md) sets out two routes with primary sources, price estimates and the code each needs: Option 1, OpenRouter paid route with Claude Haiku 5.5 routed only to Amazon Bedrock; Option 2, direct Google Gemini API paid tier. Neither is chosen yet.

**A6 status after this evidence:** open and still blocking the first real page. On 2026-12-30 I chose Option A (made-up pages only); the block stays until I choose and record a paid or no-training model for real pages. `security-review.md` updated 2026-12-30 with a link to this note.
