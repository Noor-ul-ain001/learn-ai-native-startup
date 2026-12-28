// The review component (step 22): the same one in the chat and on the approval page. It only draws
// what the server sent and hands clicks back through `actions`; every rule is checked on the server.
// Labels and notes come from a photographed page, so they are only ever rendered as text.
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ApprovalPayload, Correction, RepeatAnswer, ReviewLine, ReviewPayload } from "../review.ts";

export interface ScreenActions {
	save(day: string, corrections: Correction[], repeats: RepeatAnswer[]): Promise<void>;
	submit(day: string, corrections: Correction[], repeats: RepeatAnswer[]): Promise<void>;
	decide(decision: "approve" | "reject", reason?: string): Promise<void>;
	more?(day: string, from: number): Promise<void>;
	openPage?(url: string): void;
}

type Edit = { label: string; amount: string; direction: "" | "credit" | "payment" };
const EMPTY: Edit = { label: "", amount: "", direction: "" };
const editOf = (l: ReviewLine): Edit => ({ label: l.label ?? "", amount: l.amount ?? "", direction: l.direction ?? "" });
const complete = (e: Edit) => e.label.trim() !== "" && /^\d{1,9}$/.test(e.amount.trim().replaceAll(",", "")) && e.direction !== "";
const rupees = (amount: string | null) => (amount !== null && /^\d+$/.test(amount) ? `Rs ${Number(amount).toLocaleString("en-US")}` : amount ? `Rs ${amount}` : "?");
const kind = (d: ReviewLine["direction"]) => (d === "credit" ? "Udhaar" : d === "payment" ? "Payment (wapsi)" : "?");
const dayText = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const pairKey = (lines: readonly [number, number]) => `${lines[0]}-${lines[1]}`;

function LineEditor({ line, edit, onChange, onAccept, answered }: { line: ReviewLine; edit: Edit; onChange(e: Edit): void; onAccept?: () => void; answered: boolean }) {
	const id = useId();
	return (
		<fieldset className={answered ? "line answered" : "line"}>
			<legend>
				Line {line.line}
				{answered ? <span className="mark"> · answered</span> : null}
			</legend>
			{line.reason ? <p className="why">{line.reason}</p> : null}
			<div className="fields">
				<label htmlFor={`${id}-c`}>
					Customer
					<input id={`${id}-c`} value={edit.label} maxLength={120} autoComplete="off" onChange={(e) => onChange({ ...edit, label: e.target.value })} />
				</label>
				<label htmlFor={`${id}-a`}>
					Amount (Rs)
					<input id={`${id}-a`} value={edit.amount} inputMode="numeric" maxLength={11} autoComplete="off" onChange={(e) => onChange({ ...edit, amount: e.target.value })} />
				</label>
				<label htmlFor={`${id}-d`}>
					Type
					<select id={`${id}-d`} value={edit.direction} onChange={(e) => onChange({ ...edit, direction: e.target.value as Edit["direction"] })}>
						<option value="">Choose</option>
						<option value="credit">Udhaar</option>
						<option value="payment">Payment (wapsi)</option>
					</select>
				</label>
			</div>
			{onAccept && !answered ? (
				<button type="button" className="quiet" onClick={onAccept}>
					Accept line {line.line} as read
				</button>
			) : null}
		</fieldset>
	);
}

function LineTable({ lines, caption, onCorrect }: { lines: readonly ReviewLine[]; caption: string; onCorrect?: (line: ReviewLine) => void }) {
	return (
		<table>
			<caption>{caption}</caption>
			<thead>
				<tr>
					<th scope="col">Line</th>
					<th scope="col">Customer</th>
					<th scope="col">Type</th>
					<th scope="col" className="num">
						Amount
					</th>
					{onCorrect ? (
						<th scope="col">
							<span className="sr">Correct</span>
						</th>
					) : null}
				</tr>
			</thead>
			<tbody>
				{lines.map((l) => (
					<tr key={l.line}>
						<td>{l.line}</td>
						<td className="label">{l.label ?? "?"}</td>
						<td>{kind(l.direction)}</td>
						<td className="num">{rupees(l.amount)}</td>
						{onCorrect ? (
							<td>
								<button type="button" className="quiet" aria-label={`Correct line ${l.line}`} onClick={() => onCorrect(l)}>
									Correct
								</button>
							</td>
						) : null}
					</tr>
				))}
			</tbody>
		</table>
	);
}

function Decide({ actions, busy, run }: { actions: ScreenActions; busy: boolean; run(work: () => Promise<void>, done?: string): void }) {
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");
	const reasonId = useId();
	const reasonBox = useRef<HTMLTextAreaElement>(null);
	useEffect(() => {
		if (rejecting) reasonBox.current?.focus();
	}, [rejecting]);
	if (rejecting) {
		return (
			<div className="actions stacked">
				<label htmlFor={reasonId}>
					What is wrong?
					<textarea id={reasonId} ref={reasonBox} value={reason} maxLength={500} rows={2} onChange={(e) => setReason(e.target.value)} />
				</label>
				<div className="row">
					<button type="button" className="quiet" disabled={busy} onClick={() => setRejecting(false)}>
						Go back
					</button>
					<button type="button" className="danger" disabled={busy || reason.trim() === ""} onClick={() => run(() => actions.decide("reject", reason.trim()), "Rejected. Nothing was recorded.")}>
						Reject
					</button>
				</div>
			</div>
		);
	}
	return (
		<div className="actions">
			<button type="button" className="quiet" disabled={busy} onClick={() => setRejecting(true)}>
				Reject
			</button>
			<button type="button" className="main" disabled={busy} onClick={() => run(() => actions.decide("approve"), "Approved.")}>
				Approve
			</button>
		</div>
	);
}

function useWork() {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const [done, setDone] = useState("");
	const run = (work: () => Promise<void>, finished?: string) => {
		if (busy) return;
		setBusy(true);
		setError("");
		work()
			.then(() => finished && setDone(finished))
			.catch((e: unknown) => setError(e instanceof Error ? e.message : "That did not work. Try again."))
			.finally(() => setBusy(false));
	};
	return { busy, error, done, run };
}

export function ApprovalScreen({ data, actions, canDecide }: { data: ApprovalPayload; actions: ScreenActions; canDecide: boolean }) {
	const { busy, error, done, run } = useWork();
	return (
		<main aria-busy={busy}>
			<h1>{data.title}</h1>
			{data.facts.length ? (
				<dl>
					{data.facts.map((f) => (
						<div key={f.name}>
							<dt>{f.name}</dt>
							<dd>{f.value}</dd>
						</div>
					))}
				</dl>
			) : null}
			{data.lines.length ? <LineTable lines={data.lines} caption="What will be recorded" /> : null}
			<p role="alert" className="error">
				{error}
			</p>
			<p role="status">{done || (data.status === "pending" ? "" : `Already ${data.status}. There is nothing left to decide.`)}</p>
			{!done && data.status === "pending" && canDecide ? <Decide actions={actions} busy={busy} run={run} /> : null}
		</main>
	);
}

export function ReviewScreen({ data, actions, canDecide, saveDelayMs = 800 }: { data: ReviewPayload; actions: ScreenActions; canDecide: boolean; saveDelayMs?: number }) {
	const { busy, error, done, run } = useWork();
	const [edits, setEdits] = useState<Record<number, Edit>>({});
	const [repeats, setRepeats] = useState<Record<string, RepeatAnswer["answer"]>>({});
	const [saved, setSaved] = useState<"" | "saving" | "saved" | "failed">("");
	const touched = useRef(false);

	// A new day, or a draft from another client, starts from what the server holds.
	useEffect(() => {
		touched.current = false;
		setSaved("");
		setEdits(Object.fromEntries((data.draft?.corrections ?? []).map((c) => [c.line, { label: c.label, amount: c.amount, direction: c.direction }])));
		setRepeats(Object.fromEntries((data.draft?.repeats ?? []).map((r) => [pairKey(r.lines), r.answer])));
	}, [data.day, data.state, data.draft]);

	const corrections = useMemo<Correction[]>(
		() =>
			Object.entries(edits)
				.filter(([, e]) => complete(e))
				.map(([line, e]) => ({ line: Number(line), label: e.label.trim(), amount: e.amount.trim().replaceAll(",", ""), direction: e.direction as "credit" | "payment" })),
		[edits],
	);
	const answers = useMemo<RepeatAnswer[]>(() => data.repeats.filter((r) => repeats[pairKey(r.lines)]).map((r) => ({ lines: r.lines, answer: repeats[pairKey(r.lines)]! })), [data.repeats, repeats]);

	const editable = data.state === "review" && data.can.correct && !done;
	const saveRef = useRef(actions.save);
	saveRef.current = actions.save;
	useEffect(() => {
		if (!editable || !touched.current) return;
		setSaved("saving");
		const timer = setTimeout(() => {
			saveRef.current(data.day, corrections, answers).then(
				() => setSaved("saved"),
				() => setSaved("failed"),
			);
		}, saveDelayMs);
		return () => clearTimeout(timer);
	}, [corrections, answers, editable, data.day, saveDelayMs]);

	const change = (line: number, e: Edit) => {
		touched.current = true;
		setEdits((all) => ({ ...all, [line]: e }));
	};
	const answer = (key: string, value: RepeatAnswer["answer"]) => {
		touched.current = true;
		setRepeats((all) => ({ ...all, [key]: value }));
	};

	const isAnswered = (line: number) => corrections.some((c) => c.line === line);
	const needs = data.lines.filter((l) => l.reason);
	const reopened = data.lines.filter((l) => !l.reason && edits[l.line]);
	const clear = data.lines.filter((l) => !l.reason && !edits[l.line]);
	const badEdit = reopened.some((l) => !isAnswered(l.line));
	const open = needs.filter((l) => !isAnswered(l.line)).length + (data.repeats.length - answers.length);
	const moreLines = data.nextFrom !== undefined;

	const heading: Record<ReviewPayload["state"], string> = {
		review: open === 0 ? "Ready to send for approval" : open === 1 ? "1 thing needs you" : `${open} things need you`,
		waiting_for_approval: "Waiting for approval",
		in_the_books: "In the books",
		no_udhaar: "No udhaar that day",
		no_page: "No page received yet",
		unreadable: "The page could not be read",
	};

	return (
		<main aria-busy={busy}>
			<h1>{dayText(data.day)}</h1>
			<p className="state" role="status">
				{done || heading[data.state]}
			</p>
			{data.state === "no_page" ? <p>Send a photo of the page, or report that the shop gave no udhaar that day.</p> : null}
			{data.state === "unreadable" ? <p>The photo is kept. Send a clearer one, or read the lines out.</p> : null}
			{data.state === "waiting_for_approval" && !done ? <p>Nothing is in the books until a person approves.</p> : null}

			{editable ? (
				<>
					{needs.length + data.repeats.length > 0 ? (
						<section aria-label="Needs you">
							{needs.map((l) => (
								<LineEditor key={l.line} line={l} edit={edits[l.line] ?? editOf(l)} answered={isAnswered(l.line)} onChange={(e) => change(l.line, e)} {...(complete(editOf(l)) ? { onAccept: () => change(l.line, editOf(l)) } : {})} />
							))}
							{data.repeats.map((r) => {
								const key = pairKey(r.lines);
								return (
									<fieldset key={key} className={repeats[key] ? "line answered" : "line"}>
										<legend>{r.question}</legend>
										{(["keep_both", "remove_second"] as const).map((value) => (
											<label key={value} className="choice">
												<input type="radio" name={`repeat-${key}`} checked={repeats[key] === value} onChange={() => answer(key, value)} />
												{value === "keep_both" ? "Both happened" : `Remove the second (line ${r.lines[1]})`}
											</label>
										))}
									</fieldset>
								);
							})}
						</section>
					) : null}
					{reopened.length ? (
						<section aria-label="Lines you are correcting">
							{reopened.map((l) => (
								<LineEditor key={l.line} line={l} edit={edits[l.line] ?? EMPTY} answered={isAnswered(l.line)} onChange={(e) => change(l.line, e)} />
							))}
						</section>
					) : null}
				</>
			) : data.state === "review" && needs.length ? (
				<LineTable lines={needs} caption="Unclear lines, for the owner to answer" />
			) : null}

			{clear.length ? <LineTable lines={clear} caption={data.state === "review" ? "Read clearly" : data.state === "in_the_books" ? "Recorded" : "What will be recorded"} {...(editable ? { onCorrect: (l) => change(l.line, editOf(l)) } : {})} /> : null}
			{moreLines ? (
				<p>
					{data.totalLines - data.nextFrom!} more lines on this page.{" "}
					{actions.more ? (
						<button type="button" className="quiet" disabled={busy} onClick={() => run(() => actions.more!(data.day, data.nextFrom!))}>
							Show them
						</button>
					) : null}
				</p>
			) : null}

			<p role="alert" className="error">
				{error}
			</p>
			{editable ? (
				<div className="actions">
					<span className="saved" role="status">
						{saved === "saving" ? "Keeping your answers…" : saved === "saved" ? "Answers kept. You can finish later." : saved === "failed" ? "Your answers are not kept yet." : ""}
					</span>
					<button type="button" className="main" disabled={busy || open > 0 || badEdit} onClick={() => run(() => actions.submit(data.day, corrections, answers))}>
						Send for approval
					</button>
				</div>
			) : null}
			{data.state === "waiting_for_approval" && data.can.approve && !done ? (
				canDecide ? (
					<Decide actions={actions} busy={busy} run={run} />
				) : data.approveAt && actions.openPage ? (
					<div className="actions">
						<button type="button" className="main" onClick={() => actions.openPage!(data.approveAt!)}>
							Open the approval page
						</button>
					</div>
				) : null
			) : null}
			{data.state === "review" && !data.can.correct ? <p>Only the owner can correct this page.</p> : null}
		</main>
	);
}
