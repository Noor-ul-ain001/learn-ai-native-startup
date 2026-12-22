import { bindings, defineConfig, exports } from "cf/config";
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
			// Page photos as evidence, under companies/<companyId>/pages/ (src/evidence.ts).
			PAGES: bindings.r2({ name: "ledger-desk-dev-pages" }),
			// The hard tests' hooks (kill, crash, clock). Off everywhere; vitest.config.ts turns it on
			// for the test runtime only.
			TEST_HOOKS: bindings.text("off"),
		},
		exports: {
			PiWorker: exports.durableObject({ storage: "sqlite" }),
			SdkWorker: exports.durableObject({ storage: "sqlite" }),
			LedgerWorker: exports.durableObject({ storage: "sqlite" }),
		},
	},
});
