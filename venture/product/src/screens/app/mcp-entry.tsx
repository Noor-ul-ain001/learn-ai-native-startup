// The screen inside Claude, ChatGPT or any host with MCP Apps: the standard App API only.
import { App } from "@modelcontextprotocol/ext-apps";
import { createRoot } from "react-dom/client";
import type { ReviewPayload } from "../review.ts";
import { followHost } from "./host.ts";
import { ReviewScreen, type ScreenActions } from "./ReviewScreen.tsx";

const PASS = "ledger-desk/pass";
type Result = { structuredContent?: unknown; _meta?: Record<string, unknown>; isError?: boolean; content?: unknown };

const app = new App({ name: "ledger-desk-review", version: "0.22.0" }, {}, { autoResize: true });
const root = createRoot(document.getElementById("root")!);
let data: ReviewPayload | null = null;
let pass: string | null = null;

function take(result: Result): void {
	const payload = result.structuredContent as (ReviewPayload & { message?: string }) | undefined;
	if (result.isError || !payload?.state) {
		root.render(
			<main>
				<p role="alert">{payload?.message ?? "This day can't be shown."}</p>
			</main>,
		);
		return;
	}
	data = payload;
	const given = result._meta?.[PASS];
	pass = typeof given === "string" ? given : null;
	draw();
}

async function call(name: string, args: Record<string, unknown>): Promise<Result> {
	const result = (await app.callServerTool({ name, arguments: args })) as Result;
	if (result.isError) throw new Error((result.structuredContent as { message?: string } | undefined)?.message ?? "That did not work. Try again.");
	return result;
}

const tell = (text: string) => void app.updateModelContext({ content: [{ type: "text", text }] }).catch(() => undefined);

const actions: ScreenActions = {
	async save(day, corrections, repeats) {
		await call("save_review_draft", { day, corrections, repeats });
	},
	async submit(day, corrections, repeats) {
		take(await call("submit_review", { day, corrections, repeats }));
		tell(`On the review screen, the day ${day} was sent for approval.`);
	},
	async decide(decision, reason) {
		if (!pass) throw new Error("Open the day again to decide.");
		await call("decide_approval", { pass, decision, ...(reason ? { reason } : {}) });
		pass = null;
		tell(`On the review screen, the day ${data?.day} was ${decision === "approve" ? "approved" : "rejected"} by the signed-in person.`);
	},
	async more(day, from) {
		const next = (await call("review_open_questions", { day, from })).structuredContent as ReviewPayload;
		const { nextFrom: _shown, ...first } = data!;
		data = { ...first, lines: [...data!.lines, ...next.lines], ...(next.nextFrom !== undefined ? { nextFrom: next.nextFrom } : {}) } as ReviewPayload;
		draw();
	},
	openPage(url) {
		void app.openLink({ url });
	},
};

function draw(): void {
	if (data) root.render(<ReviewScreen data={data} actions={actions} canDecide={pass !== null} />);
}

app.ontoolresult = (result) => take(result as Result);
app.onhostcontextchanged = () => followHost(app);
await app.connect();
followHost(app);
