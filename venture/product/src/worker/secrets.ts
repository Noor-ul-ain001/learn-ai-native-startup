// Signing secrets for sessions and approval links, from Worker secrets (SESSION_SECRET, LINK_SECRET):
// set with `cf workers secrets update` for a deployed Worker, and in the git-ignored .dev.vars
// locally. The founder sets the values; they are never written in the repo or typed into a chat.
// Only the hermetic test runtime (TEST_HOOKS on, no secrets bound) falls back to random
// per-process values; anywhere else a missing secret stops the worker instead of guessing.
let fallback: { session: string; link: string } | undefined;

function randomHex(bytes: number): string {
	return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class MissingSecretError extends Error {
	constructor(name: string) {
		super(`${name} is not set: set it as a Worker secret (or in .dev.vars locally)`);
		this.name = "MissingSecretError";
	}
}

export function workerSecrets(env: { SESSION_SECRET?: string; LINK_SECRET?: string; TEST_HOOKS?: string }): { session: string; link: string } {
	const session = env.SESSION_SECRET?.trim();
	const link = env.LINK_SECRET?.trim();
	if (session && link) {
		if (session.length < 32 || link.length < 32) throw new Error("SESSION_SECRET and LINK_SECRET must be at least 32 characters");
		return { session, link };
	}
	if (env.TEST_HOOKS !== "on") throw new MissingSecretError(session ? "LINK_SECRET" : "SESSION_SECRET");
	fallback ??= { session: randomHex(32), link: randomHex(32) };
	return fallback;
}

let webhookFallback: string | undefined;

/** The root secret for payments web events (WEBHOOK_SECRET, step 19); each shop's secret is derived from it. */
export function webhookSecret(env: { WEBHOOK_SECRET?: string; TEST_HOOKS?: string }): string {
	const value = env.WEBHOOK_SECRET?.trim();
	if (value) {
		if (value.length < 32) throw new Error("WEBHOOK_SECRET must be at least 32 characters");
		return value;
	}
	if (env.TEST_HOOKS !== "on") throw new MissingSecretError("WEBHOOK_SECRET");
	webhookFallback ??= randomHex(32);
	return webhookFallback;
}
