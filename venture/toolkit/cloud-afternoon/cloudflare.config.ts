import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "ledger-desk-toolkit",
		// Today's date in UTC when this step was built (step 5, 15 December 2026).
		compatibilityDate: "2026-12-15",
		// The Worker reaches its own Durable Object class through ctx.exports
		// (on by default since the 2025-11-17 compatibility date), with no env binding.
		entrypoint,
		env: {
			// The Worker role's connection string (toolkit_worker, no BYPASSRLS).
			// Locally from .dev.vars; when deployed, from a Worker secret.
			DATABASE_URL: bindings.secret(),
		},
		exports: {
			// One counter object per company, kept in SQLite-backed storage.
			CompanyCounter: exports.durableObject({ storage: "sqlite" }),
		},
	},
});
