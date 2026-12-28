// @vitest-environment jsdom
// Step 38: the parts work with the keyboard and a screen reader, and draw a record's text as text.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Dashboard } from "../../../src/screens/app/Dashboard.tsx";
import type { DashboardPayload } from "../../../src/screens/dashboard.ts";

afterEach(cleanup);
const DATA: DashboardPayload = {
	month: "2026-12",
	asOf: "2026-12-10T00:00:00.000Z",
	complete: false,
	parts: [
		{ part: "figure", title: "Owed to the shop now", value: "Rs 1,500" },
		{ part: "status_board", title: "The month's days", days: [{ day: "2026-12-01", status: "confirmed" }, { day: "2026-12-02", status: "open" }] },
		{ part: "comparison", title: "Who owes most", points: [{ label: '<img src=x onerror="alert(1)"><script>bad()</script>', rupees: "1,500" }] },
		{ part: "action_list", title: "Days that need you", days: ["2026-12-02", "2026-12-03"] },
	],
};

it("draws a customer's name as text, never as HTML", () => {
	const { container } = render(<Dashboard data={DATA} actions={{ open: vi.fn(async () => {}) }} />);
	expect(container.querySelector("img, script")).toBeNull();
	expect(screen.getByText(/onerror/)).toBeTruthy();
});

it("names each part, each day's status and each number for a screen reader", () => {
	render(<Dashboard data={DATA} actions={{ open: vi.fn(async () => {}) }} />);
	expect(screen.getByRole("heading", { level: 1, name: "December 2026" })).toBeTruthy();
	expect(screen.getByRole("listitem", { name: "2 Dec: not settled" })).toBeTruthy();
	const table = screen.getByRole("table", { name: "Who owes most" });
	expect(within(table).getAllByRole("rowheader")).toHaveLength(1);
	expect(within(table).getByRole("cell", { name: "1,500" })).toBeTruthy();
});

it("opens a day with the keyboard alone, once, and says what happened", async () => {
	const open = vi.fn(async () => {});
	const user = userEvent.setup();
	render(<Dashboard data={DATA} actions={{ open }} />);
	await user.tab();
	expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open 2 Dec" }));
	await user.keyboard("{Enter}");
	await waitFor(() => expect(screen.getByRole("status").textContent).toContain("2 Dec was sent"));
	expect(open).toHaveBeenCalledExactlyOnceWith("2026-12-02");
	open.mockRejectedValueOnce(new Error("no"));
	await user.click(screen.getByRole("button", { name: "Open 3 Dec" }));
	await waitFor(() => expect(screen.getByRole("status").textContent).toContain("did not work"));
});
