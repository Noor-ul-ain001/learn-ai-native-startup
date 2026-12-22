// The worker entrypoint. Step 16's two learning workers are exported as Durable Objects
// from here; both implement the same spec (spec.md). Learning code only.
export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";

export default {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/health") {
			return Response.json({ ok: true });
		}
		return new Response("Not found", { status: 404 });
	},
} satisfies ExportedHandler;
