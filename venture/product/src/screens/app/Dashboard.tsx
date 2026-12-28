// The approved parts, drawn (step 38). Every value is text React escapes. Each chart is also a table a
// screen reader can read, and colour is never the only sign of a day's status.
import { useState } from "react";
import { statusWord, type DashboardPayload, type FilledPart, type Point } from "../dashboard.ts";

export interface DashboardActions { open(day: string): Promise<void> }
const date = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** Only for the length of a bar: the figure beside it is the exact one. */
const size = (p: Point) => Number(p.rupees.replace(/,/g, ""));

function Bars({ title, points, byDay, more }: { title: string; points: Point[]; byDay: boolean; more?: number | undefined }) {
	const most = Math.max(1, ...points.map((p) => Math.abs(size(p))));
	if (!points.length) return <section><h2>{title}</h2><p>Nothing yet.</p></section>;
	return (
		<section>
			<table className="bars">
				<caption>{title}</caption>
				<thead><tr><th scope="col">{byDay ? "Day" : "What"}</th><th scope="col" className="num">Rs</th></tr></thead>
				<tbody>
					{points.map((p, i) => (
						<tr key={i}>
							<th scope="row"><span className="bar" aria-hidden="true" style={{ width: `${(100 * Math.abs(size(p))) / most}%` }} /><bdi>{byDay ? date(p.label) : p.label}</bdi></th>
							<td className="num">{p.rupees}</td>
						</tr>
					))}
				</tbody>
			</table>
			{more ? <p className="state">And {more} more.</p> : null}
		</section>
	);
}

function Part({ part, open, busy }: { part: FilledPart; open: (day: string) => void; busy: string | null }) {
	if (part.part === "figure") return <section className="figure"><h2>{part.title}</h2><p>{part.value}</p></section>;
	if (part.part === "status_board") {
		return (
			<section>
				<h2>{part.title}</h2>
				<ul className="board">
					{part.days.map((d) => <li key={d.day} className={d.status} aria-label={`${date(d.day)}: ${statusWord(d.status)}`}><span aria-hidden="true">{Number(d.day.slice(8))}<i>{{ confirmed: "✓", no_udhaar: "–", open: "!", later: "" }[d.status]}</i></span></li>)}
				</ul>
				<p className="state">✓ confirmed · – no udhaar · ! not settled</p>
			</section>
		);
	}
	if (part.part === "action_list") {
		return (
			<section>
				<h2>{part.title}</h2>
				{part.days.length ? <ul className="todo">{part.days.map((day) => <li key={day}><button type="button" disabled={busy !== null} onClick={() => open(day)}>{busy === day ? "Opening" : "Open"} {date(day)}</button></li>)}</ul> : <p>Nothing. Every day so far is settled.</p>}
				{part.more ? <p className="state">And {part.more} more.</p> : null}
			</section>
		);
	}
	return <Bars title={part.title} points={part.points} byDay={part.part === "trend"} more={part.more} />;
}

export function Dashboard({ data, actions }: { data: DashboardPayload; actions: DashboardActions }) {
	const [busy, setBusy] = useState<string | null>(null);
	const [said, setSaid] = useState("");
	const open = async (day: string) => {
		setBusy(day);
		setSaid("");
		try {
			await actions.open(day);
			setSaid(`${date(day)} was sent to the chat to open.`);
		} catch {
			setSaid("That did not work. Ask for the day in the chat.");
		} finally {
			setBusy(null);
		}
	};
	return (
		<main>
			<h1>{new Date(`${data.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</h1>
			<p className="state">{data.complete ? "Every day is settled." : "Some days are not settled yet, so totals can still change."}</p>
			<div className="parts">{data.parts.map((p, i) => <Part key={i} part={p} open={(d) => void open(d)} busy={busy} />)}</div>
			<p role="status" className="state">{said}</p>
		</main>
	);
}
