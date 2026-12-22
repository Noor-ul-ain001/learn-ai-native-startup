import { bindings, defineConfig, exports, triggers } from "cf/config";
import type { PendingOutboxEvent } from "./src/ssor/case-file.ts";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Step 16 learning workers: two implementations of one spec (spec.md), on Pi Durable
// and on the OpenAI Agents SDK, each in its own Durable Object.
// Learning code only (decision log, 2026-12-21): local, made-up data, never deployed for customers.
export default defineConfig({
	worker: {
		name: "ledger-desk-dev",
		compatibilityDate: "2026-12-21",
		entrypoint,
		env: {
			// Neon dev branch connection string. Locally from .dev.vars only.
			DATABASE_URL: bindings.secret(),
			// Self-bindings so the failure tests reach each worker through its own namespace.
			PiWorker: bindings.durableObject({ worker: "ledger-desk-dev", exportName: "PiWorker" }),
			SdkWorker: bindings.durableObject({ worker: "ledger-desk-dev", exportName: "SdkWorker" }),
			// Step 18: the durable udhaar worker, one object per conversation.
			LedgerWorker: bindings.durableObject({ worker: "ledger-desk-dev", exportName: "LedgerWorker" }),
			// Signing secrets for sessions and approval links (src/worker/secrets.ts). Values are set by the
			// founder: in .dev.vars locally, with `cf workers secrets update` for a deployed Worker.
			SESSION_SECRET: bindings.secret(),
			LINK_SECRET: bindings.secret(),
			// The free image model that reads page photos (decision log, 2026-12-22). Without it the
			// worker reads no photo and asks the owner to read the lines out.
			OPENROUTER_API_KEY: bindings.secret(),
			// Page photos as evidence, under companies/<companyId>/pages/ (src/evidence.ts). Off until R2 is
			// enabled on the account (decision log, 2026-12-22): without it the worker keeps photos as before.
			// PAGES: bindings.r2({ name: "ledger-desk-dev-pages" }),
			// The hard tests' hooks (kill, crash, clock). Off everywhere; vitest.config.ts turns it on
			// for the test runtime only.
			TEST_HOOKS: bindings.text("off"),
			// Step 19: the month-end close (src/process/), its coordinator, and the outbox queue.
			MONTHLY_CLOSE: bindings.workflow({ name: "ledger-desk-dev-monthly-close", worker: "ledger-desk-dev", exportName: "MonthlyClose" }),
			Coordinator: bindings.durableObject({ worker: "ledger-desk-dev", exportName: "Coordinator" }),
			OUTBOX: bindings.queue<PendingOutboxEvent>({ name: "ledger-desk-dev-outbox" }),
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
			// 01:00 UTC on the 1st: start last month's close for each shop. Must match CLOSE_CRON in src/index.ts.
			triggers.scheduled({ schedule: "0 1 1 * *" }),
			// Every 5 minutes: re-send outbox rows that were not confirmed (delivery at least once).
			triggers.scheduled({ schedule: "*/5 * * * *" }),
			triggers.queue({ name: "ledger-desk-dev-outbox", deadLetterQueue: "ledger-desk-dev-outbox-dlq", maxBatchSize: 10, maxRetries: 5 }),
		],
		exports: {
			PiWorker: exports.durableObject({ storage: "sqlite" }),
			SdkWorker: exports.durableObject({ storage: "sqlite" }),
			LedgerWorker: exports.durableObject({ storage: "sqlite" }),
			Coordinator: exports.durableObject({ storage: "sqlite" }),
			MonthlyClose: exports.workflow({ name: "ledger-desk-dev-monthly-close" }),
		},
	},
});
