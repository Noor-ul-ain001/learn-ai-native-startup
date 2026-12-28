// @vitest-environment jsdom
// Step 22: the screen itself. Works by keyboard alone, names every control for a screen reader, and
// draws text from a page as text.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApprovalScreen, ReviewScreen, type ScreenActions } from "../../../src/screens/app/ReviewScreen.tsx";
import type { ReviewPayload } from "../../../src/screens/review.ts";

afterEach(cleanup);

const actions = (over: Partial<ScreenActions> = {}) => ({ save: vi.fn(async () => {}), submit: vi.fn(async () => {}), decide: vi.fn(async () => {}), ...over });
const payload = (over: Partial<ReviewPayload> = {}): ReviewPayload =>
	({
		day: "2026-12-05",
		state: "review",
		lines: [
			{ line: 2, label: "Customer 02", amount: null, direction: "credit", reason: "the amount is unclear" },
			{ line: 5, label: "Customer 04", amount: "120", direction: "credit", reason: "the 1 may be a 7" },
			{ line: 1, label: "Customer 01", amount: "1500", direction: "credit" },
		],
		repeats: [{ lines: [3, 4], question: "Did Customer 03 pay Rs 300 twice today?" }],
		draft: null,
		can: { correct: true, approve: true },
		totalLines: 3,
		...over,
	}) as ReviewPayload;
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("the review screen", () => {
	it("is finished with the keyboard alone, and sends exactly what the person entered", async () => {
		const a = actions();
		const user = userEvent.setup();
		render(<ReviewScreen data={payload()} actions={a} canDecide={false} saveDelayMs={0} />);
		expect(button("Send for approval").disabled).toBe(true);

		await user.tab(); // customer, line 2
		await user.tab(); // amount, line 2
		expect(document.activeElement).toBe(screen.getAllByLabelText("Amount (Rs)")[0]);
		await user.keyboard("450");
		for (let i = 0; i < 5 && document.activeElement !== button("Accept line 5 as read"); i++) await user.tab();
		expect(document.activeElement).toBe(button("Accept line 5 as read"));
		await user.keyboard("{Enter}");
		await user.tab();
		for (let i = 0; i < 6 && (document.activeElement as HTMLInputElement).type !== "radio"; i++) await user.tab();
		await user.keyboard(" ");
		await waitFor(() => expect(button("Send for approval").disabled).toBe(false));
		button("Send for approval").focus();
		await user.keyboard("{Enter}");
		await waitFor(() => expect(a.submit).toHaveBeenCalledTimes(1));
		expect(a.submit).toHaveBeenCalledWith(
			"2026-12-05",
			[
				{ line: 2, label: "Customer 02", amount: "450", direction: "credit" },
				{ line: 5, label: "Customer 04", amount: "120", direction: "credit" },
			],
			[{ lines: [3, 4], answer: "keep_both" }],
		);
	});

	it("offers Accept only for a line the worker read in full", () => {
		render(<ReviewScreen data={payload()} actions={actions()} canDecide={false} />);
		expect(screen.queryByRole("button", { name: "Accept line 2 as read" })).toBeNull();
		expect(button("Accept line 5 as read")).toBeTruthy();
	});

	it("gives every control a name, and says what changed in a live region", () => {
		const { container } = render(<ReviewScreen data={payload()} actions={actions()} canDecide={false} />);
		for (const el of container.querySelectorAll("input:not([type=radio]), select")) expect((el as HTMLInputElement).labels!.length).toBe(1);
		for (const el of screen.getAllByRole("button")) expect((el.getAttribute("aria-label") ?? el.textContent)!.trim()).not.toBe("");
		expect(screen.getAllByRole("status")[0]!.textContent).toBe("3 things need you");
		expect(container.querySelectorAll("fieldset > legend").length).toBe(container.querySelectorAll("fieldset").length);
	});

	it("draws markup from a page as text, never as HTML", () => {
		const attack = `<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>`;
		const { container } = render(<ReviewScreen data={payload({ lines: [{ line: 1, label: attack, amount: "1", direction: "credit" }], repeats: [{ lines: [1, 2], question: attack }] })} actions={actions()} canDecide={false} />);
		expect(container.querySelector("img, script")).toBeNull();
		expect(screen.getAllByText(attack).length).toBeGreaterThan(0);
		expect((window as { hacked?: number }).hacked).toBeUndefined();
	});

	it("resumes a draft from another client without saving it again", async () => {
		const a = actions();
		render(<ReviewScreen data={payload({ draft: { corrections: [{ line: 2, label: "Customer 02", amount: "450", direction: "credit" }], repeats: [], savedAt: 1 } })} actions={a} canDecide={false} saveDelayMs={0} />);
		expect((screen.getAllByLabelText("Amount (Rs)")[0] as HTMLInputElement).value).toBe("450");
		await new Promise((r) => setTimeout(r, 20));
		expect(a.save).not.toHaveBeenCalled();
	});

	it("shows Approve only to a person the server gave a pass, and shows the server's refusal", async () => {
		const user = userEvent.setup();
		const waiting = payload({ state: "waiting_for_approval", repeats: [] });
		const { rerender } = render(<ReviewScreen data={waiting} actions={actions()} canDecide={false} />);
		expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
		rerender(<ReviewScreen data={waiting} actions={actions({ decide: async () => Promise.reject(new Error("This link has expired.")) })} canDecide />);
		await user.click(button("Approve"));
		await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("This link has expired."));
	});

	it("asks for a reason before a rejection", async () => {
		const a = actions();
		const user = userEvent.setup();
		render(<ApprovalScreen data={{ title: "Close 2026-12?", facts: [{ name: "Closing", value: "Rs 10" }], lines: [], status: "pending" }} actions={a} canDecide />);
		await user.click(button("Reject"));
		expect(button("Reject").disabled).toBe(true);
		await user.keyboard("wrong total");
		await user.click(button("Reject"));
		await waitFor(() => expect(a.decide).toHaveBeenCalledWith("reject", "wrong total"));
	});
});
