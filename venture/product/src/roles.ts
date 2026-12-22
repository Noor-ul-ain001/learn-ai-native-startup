// The one table of which role may do what (step 20). Every route, tool, Workflow start and the
// governed door ask `can()`; nothing else decides. Default roles kept from the academy (decision log).
import type { Role } from "./tenant.ts";

export type Action = "read" | "propose" | "approve" | "start_close" | "reconcile" | "invite" | "settings" | "link_phone";

export const ROLE_TABLE: Readonly<Record<Action, readonly Role[]>> = {
	/** See the books, statements and the month's state. */
	read: ["shop_owner", "reviewer", "viewer"],
	/** Send pages and expenses for the worker to propose (the door still asks a person to approve). */
	propose: ["shop_owner"],
	/** Approve or reject a proposal or a statement, by signed link only. */
	approve: ["shop_owner", "reviewer"],
	start_close: ["shop_owner"],
	/** Settle an OUTCOME_UNKNOWN with evidence. */
	reconcile: ["shop_owner"],
	invite: ["shop_owner"],
	settings: ["shop_owner"],
	/** Link one's own phone number to the shop for the messaging channel. */
	link_phone: ["shop_owner", "reviewer", "viewer"],
};

export function can(role: Role | null | undefined, action: Action): boolean {
	return !!role && ROLE_TABLE[action].includes(role);
}

/** Better Auth organization role names -> Ledger Desk roles. An unknown role gets nothing. */
export function roleFromAuth(name: string | null | undefined): Role | null {
	switch (name) {
		case "owner":
			return "shop_owner";
		case "reviewer":
			return "reviewer";
		case "viewer":
			return "viewer";
		default:
			return null;
	}
}
