// The public API's description, made from the tools' own schemas, so it can't say something else.
import { z } from "zod";
import { TOOLS } from "../tools/registry.ts";

/** Closing a month is a person's decision, so it isn't offered to another system. */
export const API_TOOLS = TOOLS.filter((t) => t.name !== "close_month");

export function openApi() {
	const answer = (description: string) => ({ description, content: { "application/json": { schema: { type: "object" } } } });
	return {
		openapi: "3.1.0",
		info: { title: "Ledger Desk API", version: "1", description: "The same tools as the worker and the connector. The shop comes from the key. Nothing here can approve: a person does that, signed in." },
		security: [{ key: [] }],
		paths: Object.fromEntries(
			API_TOOLS.map((t) => [
				`/api/v1/tools/${t.name}`,
				{
					post: {
						operationId: t.name,
						summary: t.title,
						description: `${t.description}\n\nNeeds the scope \`${t.action}\`.`,
						requestBody: { required: true, content: { "application/json": { schema: z.toJSONSchema(t.input, { target: "draft-2020-12" }) } } },
						responses: { "200": answer("Done"), "202": answer("Waiting for a person at `approveAt`"), "400": answer("The input is not valid"), "401": answer("No key, or a revoked one"), "403": answer("The key's scope or its owner's role doesn't allow this"), "409": answer("Refused, with a `code`"), "429": answer("Too many calls") },
					},
				},
			]),
		),
		components: { securitySchemes: { key: { type: "http", scheme: "bearer", description: "A key the shop's owner made" } } },
	};
}
