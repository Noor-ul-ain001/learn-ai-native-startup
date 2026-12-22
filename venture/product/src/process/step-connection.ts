// A Postgres connection for one Workflow step at a time. A Workflow can wait hours for the owner;
// a connection held across that wait dies, and a step retried on a dead client fails every time
// (found on the deployed demo run, 2026-12-22). So the connection opens on the step's first query
// and is released when the step ends; the next step, or a retry, opens a new one. Each adapter
// transaction runs inside one query sequence of one step, so releasing between steps is safe.
import type { SqlClient } from "../dsor/adapters/native-neon.ts";

export function stepConnection(open: () => Promise<{ query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>; release(): Promise<void> }>): {
	sql: SqlClient;
	release(): Promise<void>;
} {
	let current: Promise<{ query(text: string, params?: readonly unknown[]): Promise<{ rows: Record<string, unknown>[] }>; release(): Promise<void> }> | undefined;
	const get = () => (current ??= open());
	return {
		sql: {
			async query(text, params = []) {
				return (await get()).query(text, params);
			},
			async exec(text) {
				await (await get()).query(text);
			},
		},
		async release() {
			const c = current;
			current = undefined;
			if (c) await (await c).release().catch(() => undefined);
		},
	};
}
