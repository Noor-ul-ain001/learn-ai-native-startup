import { neon } from "@neondatabase/serverless";
import { DurableObject } from "cloudflare:workers";

/**
 * One counter per company. The object's NAME decides whose counter it is:
 * the Worker asks for the object named "company:<company>", and Cloudflare
 * always routes that name to the same single object, with its own storage.
 * Two different names are two different objects that never share state.
 *
 * Toolkit only: here the company comes from the URL. From step 20 on, the
 * company always comes from the signed-in user, never from what a caller sends.
 */
export class CompanyCounter extends DurableObject {
	async increment(): Promise<number> {
		const current = (await this.ctx.storage.get<number>("count")) ?? 0;
		const next = current + 1;
		await this.ctx.storage.put("count", next);
		return next;
	}
}

// Company ids in this toolkit: lowercase letters, digits and dashes, 1 to 40 characters.
const COMPANY_ID = /^[a-z0-9-]{1,40}$/;

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/hello") {
			return new Response("Hello from ledger-desk-toolkit");
		}

		const count = url.pathname.match(/^\/count\/([^/]+)$/);
		if (count) {
			const company = count[1];
			if (!COMPANY_ID.test(company)) {
				return Response.json({ error: "invalid company id" }, { status: 400 });
			}
			const id = ctx.exports.CompanyCounter.idFromName(`company:${company}`);
			const stub = ctx.exports.CompanyCounter.get(id);
			const value = await stub.increment();
			return Response.json({ company, count: value });
		}

		if (url.pathname === "/rows") {
			// TOOLKIT ONLY: the company comes from a test header a caller controls.
			// From step 20 on, it always comes from the signed-in user.
			const company = request.headers.get("x-test-company");
			if (company !== null && !COMPANY_ID.test(company)) {
				return Response.json({ error: "invalid company id" }, { status: 400 });
			}
			const sql = neon(env.DATABASE_URL);
			// One transaction: set the company for this transaction only (the `true`
			// in set_config), then read. With no header, nothing is set, the policy
			// compares against NULL, and no row matches.
			const queries = [
				...(company === null ? [] : [sql`SELECT set_config('app.company_id', ${company}, true)`]),
				sql`SELECT company_id, body FROM notes ORDER BY body`,
			];
			const results = await sql.transaction(queries);
			const rows = results[results.length - 1];
			return Response.json({ company, rows });
		}

		return Response.json({ error: "not found" }, { status: 404 });
	},
} satisfies ExportedHandler<Env>;
