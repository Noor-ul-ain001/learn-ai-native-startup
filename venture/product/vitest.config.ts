import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { existsSync, readFileSync } from "node:fs";
import { defineConfig } from "vite-plus";

/** One value from the git-ignored .dev.vars, read for the neon-dev project only; never printed. */
function devVar(name: string): string | undefined {
	if (!existsSync(".dev.vars")) return undefined;
	const line = readFileSync(".dev.vars", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
	const value = line?.slice(name.length + 1).trim();
	return value ? value : undefined;
}

// Two projects, one command (`npm test`):
// - workers: tests that need the Workers runtime (Durable Objects, Pi Durable, the HTTP worker).
// - node: the door, the adapters' contract and cross-tenant suites, the tools and the failure cases.
//   They run in Node because the native-neon adapter is tested against PGlite, a local Postgres
//   stand-in (decision log, 2026-12-22): same SQL and forced row-level security, no cloud resource.
export default defineConfig({
	test: {
		projects: [
			{
				plugins: [
					cloudflareTest({
						config: true,
						remoteBindings: false, // dev has Workers AI (step 32), which would need a login
						// The test runtime is hermetic: hooks on, and no database, model key or signing secret
						// from .dev.vars, so no test reaches Neon or a model (recorded answers only).
						miniflare: { bindings: { TEST_HOOKS: "on", DATABASE_URL: "", OPENROUTER_API_KEY: "", SESSION_SECRET: "", LINK_SECRET: "", WEBHOOK_SECRET: "", BETTER_AUTH_SECRET: "", WHATSAPP_APP_SECRET: "", WHATSAPP_VERIFY_TOKEN: "", WHATSAPP_TOKEN: "", PHONE_HASH_SECRET: "" } },
					}),
				],
				test: {
					name: "workers",
					include: ["test/*.test.ts", "test/worker/**/*.test.ts"],
					exclude: ["test/worker/customer-door.test.ts"],
					deps: {
						optimizer: {
							ssr: {
								enabled: true,
								include: ["partial-json", "debug"],
							},
						},
					},
				},
			},
			{
				plugins: [
					cloudflareTest({
						config: true,
						remoteBindings: false, // dev has Workers AI (step 32), which would need a login
						// The test runtime is hermetic: hooks on, and no database, model key or signing secret
						// from .dev.vars, so no test reaches Neon or a model (recorded answers only).
						miniflare: { bindings: { TEST_HOOKS: "on", DATABASE_URL: "", OPENROUTER_API_KEY: "", SESSION_SECRET: "", LINK_SECRET: "", WEBHOOK_SECRET: "", BETTER_AUTH_SECRET: "", WHATSAPP_APP_SECRET: "", WHATSAPP_VERIFY_TOKEN: "", WHATSAPP_TOKEN: "", PHONE_HASH_SECRET: "" } },
					}),
				],
				test: {
					name: "workers-auth",
					// Better Auth in its own workerd: in one runtime with the other Worker tests, the runtime
					// exited mid-run on this laptop ("Worker exited unexpectedly").
					include: ["test/worker/customer-door.test.ts"],
					deps: {
						optimizer: {
							ssr: {
								enabled: true,
								include: ["partial-json", "debug"],
							},
						},
					},
				},
			},
			{
				test: {
					name: "node",
					environment: "node",
					include: ["test/node/**/*.test.ts", "test/contract/**/*.test.ts", "test/tenant/**/*.test.ts", "test/mcp/**/*.test.ts", "test/screens/**/*.test.{ts,tsx}", "test/long-work/**/*.test.ts", "test/security/**/*.test.ts", "test/platform/**/*.test.ts", "test/cross-tenant/**/*.test.ts", "test/privacy/**/*.test.ts", "test/search/**/*.test.ts", "test/learning/**/*.test.ts", "test/reports/**/*.test.ts", "test/edge-cases/**/*.test.ts", "test/company/**/*.test.ts", "test/load/**/*.test.ts"],
					// Each native-neon test starts and migrates a fresh PGlite database, which takes
					// several seconds on a laptop; the default 5 s timeout cut those tests off.
					testTimeout: 60_000,
					hookTimeout: 60_000,
				},
			},
			{
				// `npm run test:neon` only (not part of `npm test`): the contract and cross-tenant
				// suites on the real Neon dev branch, each adapter in its own throwaway schema.
				test: {
					name: "neon-dev",
					environment: "node",
					include: ["test/contract/**/*.test.ts"],
					env: { LEDGER_PG: "neon-dev", ...(devVar("DATABASE_URL") ? { DATABASE_URL: devVar("DATABASE_URL") } : {}) },
					testTimeout: 60_000,
					hookTimeout: 60_000,
					fileParallelism: false,
				},
			},
		],
	},
});
