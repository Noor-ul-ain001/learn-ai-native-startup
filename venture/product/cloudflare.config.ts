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
		},
		exports: {
			PiWorker: exports.durableObject({ storage: "sqlite" }),
			SdkWorker: exports.durableObject({ storage: "sqlite" }),
		},
	},
});
