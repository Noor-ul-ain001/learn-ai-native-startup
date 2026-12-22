// Found on the deployed demo run (2026-12-22): the Workflow held one Postgres connection across the
// owner's wait; the connection died while waiting, and every retry of the next step reused the dead
// client ("not queryable"). A Workflow step must open its own connection and release it after.
import { describe, expect, it } from "vitest";
import { stepConnection } from "../../src/process/step-connection.ts";

function fakeDriver() {
	const opened: { alive: boolean; released: boolean }[] = [];
	return {
		opened,
		open: async () => {
			const c = { alive: true, released: false };
			opened.push(c);
			return {
				query: async (text: string) => {
					if (!c.alive) throw new Error("Client has encountered a connection error and is not queryable");
					return { rows: [{ text }] };
				},
				release: async () => {
					c.released = true;
				},
			};
		},
	};
}

describe("a Workflow step's database connection", () => {
	it("opens lazily, is released after each step, and a step after a long wait gets a new one", async () => {
		const driver = fakeDriver();
		const conn = stepConnection(driver.open);
		expect(driver.opened).toHaveLength(0);
		await conn.sql.query("select 1");
		await conn.sql.query("select 2");
		expect(driver.opened).toHaveLength(1);
		await conn.release();
		expect(driver.opened[0]!.released).toBe(true);
		// The wait: the old connection dies; the next step must not reuse it.
		driver.opened[0]!.alive = false;
		await expect(conn.sql.query("select 3")).resolves.toMatchObject({ rows: [{ text: "select 3" }] });
		expect(driver.opened).toHaveLength(2);
	});

	it("a connection that broke during a step is dropped, so the step's retry gets a fresh one", async () => {
		const driver = fakeDriver();
		const conn = stepConnection(driver.open);
		await conn.sql.query("select 1");
		driver.opened[0]!.alive = false;
		await expect(conn.sql.query("select 2")).rejects.toThrow(/not queryable/);
		await conn.release();
		await expect(conn.sql.query("select 3")).resolves.toBeTruthy();
		expect(driver.opened).toHaveLength(2);
	});
});
