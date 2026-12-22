// Synthetic udhaar for one made-up shop. Labels like "Customer 01" stand in for people; no real data.
import type { ConfirmedEntryInput } from "../../src/dsor/port.ts";

export const DAY_1 = "2026-12-01";
export const DAY_2 = "2026-12-02";
export const MONTH = "2026-12";

export function confirmedEntries(): ConfirmedEntryInput[] {
	return [
		{ account: "C01", label: "Customer 01", amount: { amount: "500", currency: "PKR" }, direction: "credit", sourceLine: 1 },
		{ account: "C02", label: "Customer 02", amount: { amount: "1250", currency: "PKR" }, direction: "credit", sourceLine: 2 },
		{ account: "C01", label: "Customer 01", amount: { amount: "200", currency: "PKR" }, direction: "payment", sourceLine: 3 },
	];
}
