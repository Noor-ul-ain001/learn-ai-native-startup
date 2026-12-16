import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
	// Worker tests only. The database tests in test-db/ run with vitest.rls.config.mjs.
	test: { include: ["test/**/*.test.ts"] },
});
