// The dashboard inside a chat app (step 38): the standard App API only.
import { App } from "@modelcontextprotocol/ext-apps";
import { createRoot } from "react-dom/client";
import type { DashboardPayload } from "../dashboard.ts";
import { Dashboard, type DashboardActions } from "./Dashboard.tsx";
import { followHost } from "./host.ts";

const app = new App({ name: "ledger-desk-dashboard", version: "0.38.0" }, {}, { autoResize: true });
const root = createRoot(document.getElementById("root")!);
const actions: DashboardActions = {
	/** Asks in the chat, so the day opens in its own review screen, through the same checked tool. */
	async open(day) {
		const sent = await app.sendMessage({ role: "user", content: [{ type: "text", text: `Open the review for ${day}.` }] });
		if (sent.isError) throw new Error("not sent");
	},
};
app.ontoolresult = (result) => {
	const data = result.structuredContent as (DashboardPayload & { message?: string }) | undefined;
	root.render(result.isError || !data?.parts ? <main><p role="alert">{data?.message ?? "This month can't be shown."}</p></main> : <Dashboard data={data} actions={actions} />);
};
app.onhostcontextchanged = () => followHost(app);
await app.connect();
followHost(app);
