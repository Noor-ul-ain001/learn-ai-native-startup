// One request shape: POST /detect {text} -> {spans}. It logs nothing about the text.
import { createServer } from "node:http";
import { z } from "zod";
import { loadFilter } from "./model.ts";

const Input = z.object({ text: z.string().max(20_000) });
const Output = z.object({ spans: z.array(z.object({ label: z.string(), start: z.int().min(0), end: z.int().min(0), score: z.number() })) });
const filter = await loadFilter();

createServer(async (req, res) => {
	const send = (status: number, body: unknown) => res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
	if (req.method === "GET" && req.url === "/health") return send(200, { ok: true });
	if (req.method !== "POST" || req.url !== "/detect") return send(404, { error: "not found" });
	try {
		const parts: Buffer[] = [];
		let size = 0;
		for await (const part of req) {
			if ((size += (part as Buffer).length) > 100_000) return send(413, { error: "too long" });
			parts.push(part as Buffer);
		}
		const input = Input.safeParse(JSON.parse(Buffer.concat(parts).toString("utf8")));
		if (!input.success) return send(400, { error: "send {text}" });
		send(200, Output.parse({ spans: await filter(input.data.text) }));
	} catch {
		send(500, { error: "the filter could not answer" });
	}
}).listen(Number(process.env.PORT ?? 8788), process.env.HOST ?? "127.0.0.1", () => console.log("privacy filter ready"));
