// Step 16 setup: a placeholder entrypoint so the project builds and tests run.
// The workers come in instruction 4, after the founder's spec and tests.
export default {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/health") {
			return Response.json({ ok: true });
		}
		return new Response("Not found", { status: 404 });
	},
} satisfies ExportedHandler;
