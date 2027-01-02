import { bindings, defineConfig, exports, triggers } from "cf/config";
import type { QueuedPhoto } from "./src/customer-door.ts";
import type { PendingOutboxEvent } from "./src/ssor/case-file.ts";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Step 16 learning workers: two implementations of one spec (spec.md), on Pi Durable
// and on the OpenAI Agents SDK, each in its own Durable Object.
// Learning code only (decision log, 2026-12-21): local, made-up data, never deployed for customers.
// Three copies of the one Worker, each with its own name, objects, queue, Workflow and secrets, so
// none can reach another's data (step 26). No mode is the dev Worker; the founder approves every deploy.
//   cf deploy --mode staging      cf deploy --mode prod
const NAMES: Record<string, string> = { staging: "ledger-desk-staging", prod: "ledger-desk-prod" };

// Turn on once the dev copy has its AI_GATEWAY_TOKEN (docs/deploy.md). Until then dev calls OpenRouter directly.
const GATEWAY_READY = false as boolean;
// Turn on once the dev copy has its three SAFEPAY_ secrets (docs/payment-sandbox.md). Until then no shop can pay online.
const SAFEPAY_READY = false as boolean;

export default defineConfig(({ mode }) => {
	const name = NAMES[mode ?? ""] ?? "ledger-desk-dev";
	return {
	worker: {
		name,
		compatibilityDate: "2026-12-21",
		entrypoint,
		// Keep our own log lines, to see what ran when something goes wrong (the founder, 2027-01-02). Dev only:
		// production waits for the privacy papers. No line per request, and nothing after the "?" of an address.
		...(name === "ledger-desk-dev" ? { observability: { enabled: true, redactQueryString: true, logs: { enabled: true, invocationLogs: false }, traces: { enabled: false } } } : {}),
		env: {
			// Neon dev branch connection string. Locally from .dev.vars only.
			DATABASE_URL: bindings.secret(),
			// Self-bindings so the failure tests reach each worker through its own namespace.
			PiWorker: bindings.durableObject({ worker: name, exportName: "PiWorker" }),
			SdkWorker: bindings.durableObject({ worker: name, exportName: "SdkWorker" }),
			// Step 18: the durable udhaar worker, one object per conversation.
			LedgerWorker: bindings.durableObject({ worker: name, exportName: "LedgerWorker" }),
			// Signing secrets for sessions and approval links (src/worker/secrets.ts). Values are set by the
			// founder: in .dev.vars locally, with `cf workers secrets update` for a deployed Worker.
			SESSION_SECRET: bindings.secret(),
			LINK_SECRET: bindings.secret(),
			// The free image model that reads page photos (decision log, 2026-12-22). Without it the
			// worker reads no photo and asks the owner to read the lines out.
			OPENROUTER_API_KEY: bindings.secret(),
			// Page photos as evidence, under companies/<companyId>/pages/ (src/evidence.ts). Off until R2 is
			// enabled on the account (decision log, 2026-12-22): without it the worker keeps photos as before.
			// PAGES: bindings.r2({ name: `${name}-pages` }),
			// The hard tests' hooks (kill, crash, clock). Off everywhere; vitest.config.ts turns it on
			// for the test runtime only.
			TEST_HOOKS: bindings.text("off"),
			// Step 29: dev and staging hold made-up shops only. Production pages are real, so only a model
			// allowed for personal data may read them (src/platform/models.ts).
			MADE_UP_DATA: bindings.text(mode === "prod" ? "off" : "on"),
			// AI Gateway for the made-up pages of the dev copy only (decision log, 2027-01-01): its address for
			// OpenRouter and its token. Every other copy has an empty address and calls OpenRouter directly.
			...(GATEWAY_READY && name === "ledger-desk-dev" ? { AI_GATEWAY_URL: bindings.secret(), AI_GATEWAY_TOKEN: bindings.secret() } : { AI_GATEWAY_URL: bindings.text("") }),
			// Step 31: the privacy filter's address (privacy-filter/). Empty: made-up data gets fixed formats
			// only, and real data is refused rather than sent unfiltered.
			PRIVACY_FILTER_URL: bindings.text(""),
			// Step 32: bge-m3 for search by meaning, inside Workers AI's free daily allowance. On for the
			// dev copy only (the founder, 2027-01-01); without it search_documents says it isn't set up.
			...(name === "ledger-desk-dev" ? { AI: bindings.ai() } : {}),
			// Step 33: removes expired data. Off until the founder has decided the periods (docs/deletion.md).
			RETENTION_JOB: bindings.text("off"),
			// Step 37: holds new work back for a shop that hasn't paid. Off until prices are agreed.
			PAID_CHECK: bindings.text("off"),
			// Safepay's sandbox, on the dev copy only: src/platform/safepay.ts knows no other address.
			...(SAFEPAY_READY && name === "ledger-desk-dev" ? { SAFEPAY_PUBLIC_KEY: bindings.secret(), SAFEPAY_SECRET_KEY: bindings.secret(), SAFEPAY_WEBHOOK_SECRET: bindings.secret() } : {}),
			// Step 47: sign-in through a customer company's own identity provider (src/sso.ts).
			COMPANY_SIGN_IN: bindings.text("off"),
			// Step 19: the month-end close (src/process/), its coordinator, and the outbox queue.
			MONTHLY_CLOSE: bindings.workflow({ name: `${name}-monthly-close`, worker: name, exportName: "MonthlyClose" }),
			Coordinator: bindings.durableObject({ worker: name, exportName: "Coordinator" }),
			// Step 22: half-finished reviews, one object per person per company (src/screens/drafts.ts).
			ReviewDrafts: bindings.durableObject({ worker: name, exportName: "ReviewDrafts" }),
			OUTBOX: bindings.queue<PendingOutboxEvent>({ name: `${name}-outbox` }),
			// Step 28 (D9): WhatsApp pages, read one at a time after the webhook has answered.
			PAGES_TO_READ: bindings.queue<QueuedPhoto>({ name: `${name}-pages-to-read` }),
			// The root secret each shop's payments webhook secret is derived from (src/process/web-events.ts).
			WEBHOOK_SECRET: bindings.secret(),
			// Step 20: Better Auth's signing secret, and the WhatsApp channel's secrets (src/customer-door.ts).
			BETTER_AUTH_SECRET: bindings.secret(),
			WHATSAPP_APP_SECRET: bindings.secret(),
			WHATSAPP_VERIFY_TOKEN: bindings.secret(),
			WHATSAPP_TOKEN: bindings.secret(),
			// The key numbers are hashed with, so no phone number is stored in clear.
			PHONE_HASH_SECRET: bindings.secret(),
			// The WhatsApp Cloud API test number's ID (not a secret). Empty: no messages are sent.
			WHATSAPP_PHONE_NUMBER_ID: bindings.text(""),
		},
		triggers: [
			// No schedules on staging: the account's five free slots are used, and production needs the next one.
			...(mode === "staging"
				? []
				: [
						// 01:00 UTC on the 1st: start last month's close for each shop. Must match CLOSE_CRON in src/index.ts.
						triggers.scheduled({ schedule: "0 1 1 * *" }),
						// Every 5 minutes: re-send outbox rows that were not confirmed (delivery at least once).
						triggers.scheduled({ schedule: "*/5 * * * *" }),
					]),
			triggers.queue({ name: `${name}-outbox`, deadLetterQueue: `${name}-outbox-dlq`, maxBatchSize: 10, maxRetries: 5 }),
			// No dead letters: the last try tells the person, and the sender's number is kept no longer.
			triggers.queue({ name: `${name}-pages-to-read`, maxBatchSize: 1, maxRetries: 3 }),
		],
		exports: {
			PiWorker: exports.durableObject({ storage: "sqlite" }),
			SdkWorker: exports.durableObject({ storage: "sqlite" }),
			LedgerWorker: exports.durableObject({ storage: "sqlite" }),
			Coordinator: exports.durableObject({ storage: "sqlite" }),
			ReviewDrafts: exports.durableObject({ storage: "sqlite" }),
			MonthlyClose: exports.workflow({ name: `${name}-monthly-close` }),
		},
	},
	};
});
