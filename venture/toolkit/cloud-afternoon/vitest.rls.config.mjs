// Row-level security tests: plain Node against the real Neon database, apart
// from the Worker tests (vitest.config.ts), which run in the Workers runtime.
import { defineConfig } from "vite-plus";

export default defineConfig({
	test: {
		include: ["test-db/**/*.test.mjs"],
		environment: "node",
		testTimeout: 60_000,
		hookTimeout: 60_000,
		fileParallelism: false,
	},
});
