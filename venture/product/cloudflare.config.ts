import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

// Step 16 setup. The two learning workers (Pi Durable and the OpenAI Agents SDK)
// are added as Durable Objects in instruction 4, after the founder's spec and tests
// are committed: exports: { PiWorker: exports.durableObject({ storage: "sqlite" }), ... }
// Learning code only (decision log, 2026-12-21): local, made-up data, never deployed for customers.
export default defineConfig({
	worker: {
		name: "ledger-desk-dev",
		compatibilityDate: "2026-12-21",
		entrypoint,
		env: {
			// Neon dev branch connection string. Locally from .dev.vars only.
			DATABASE_URL: bindings.secret(),
		},
	},
});
