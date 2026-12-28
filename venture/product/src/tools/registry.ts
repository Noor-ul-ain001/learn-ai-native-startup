// The one list of tools both faces use: the Pi Durable worker now, the MCP server in step 21.
import { confirmDay, getDayCheck, markNoUdhaar, submitPagePhoto } from "./days.ts";
import { askBooks, closeMonth, draftStatements, getMonthSummary, requestApproval } from "./months.ts";
import { searchDocuments } from "./documents.ts";
import { showDashboard } from "./dashboard.ts";
import type { LedgerTool } from "./runner.ts";

export const TOOLS: readonly LedgerTool[] = [
	submitPagePhoto,
	getDayCheck,
	confirmDay,
	markNoUdhaar,
	getMonthSummary,
	draftStatements,
	requestApproval,
	closeMonth,
	askBooks,
	searchDocuments,
	showDashboard,
] as unknown as readonly LedgerTool[];

export function getTool(name: string): LedgerTool {
	const tool = TOOLS.find((t) => t.name === name);
	if (!tool) throw new Error(`no such tool: ${name}`);
	return tool;
}
