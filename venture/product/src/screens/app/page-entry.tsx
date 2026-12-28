// The approval page (step 22): the same component as in the chat, for a person who opened a signed
// link (`/approve#<link>`; the part after # never reaches a server log) or an address from the text
// answer (`/approve?p=<proposal>`, which needs sign-in).
import { createRoot } from "react-dom/client";
import type { ApprovalPayload, ReviewPayload } from "../review.ts";
import { ApprovalScreen, ReviewScreen, type ScreenActions } from "./ReviewScreen.tsx";

interface Opened {
	readonly pass: string | null;
	readonly review?: ReviewPayload;
	readonly approval?: ApprovalPayload;
}

const root = createRoot(document.getElementById("root")!);
const proposalId = new URLSearchParams(location.search).get("p");
const link = decodeURIComponent(location.hash.slice(1));

const say = (text: string) =>
	root.render(
		<main>
			<p role="alert">{text}</p>
		</main>,
	);

async function post(path: string, body: unknown): Promise<Response> {
	return fetch(path, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

async function start(): Promise<void> {
	if (!link && !proposalId) return say("Open this page from the link you were sent.");
	const res = link ? await post("/approvals/view", { link }) : await post("/api/v1/approvals/open", { proposalId });
	if (res.status === 401 && !link) return location.assign(`/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`);
	if (res.status === 410) return say("This link has expired. Ask for a new one; nothing was changed.");
	if (!res.ok) return say("This link can't be used. It may belong to someone else or have been decided already.");
	const opened = (await res.json()) as Opened;
	const actions: ScreenActions = {
		save: async () => undefined,
		submit: async () => undefined,
		async decide(decision, reason) {
			const answer = await post("/approvals", { link: opened.pass, decision, ...(reason ? { reason } : {}) });
			if (answer.status === 410) throw new Error("This link has expired. Open the page again.");
			if (!answer.ok) throw new Error("This could not be decided. It may have been decided already; open the page again to see.");
		},
	};
	root.render(opened.review ? <ReviewScreen data={opened.review} actions={actions} canDecide={opened.pass !== null} /> : <ApprovalScreen data={opened.approval!} actions={actions} canDecide={opened.pass !== null} />);
}

start().catch(() => say("The page could not be loaded. Check your connection and try again."));
