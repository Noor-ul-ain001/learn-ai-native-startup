// The expert's rules, as `ksor build` admitted them (generated file, see scripts/admit-ksor-rules.mjs).
// A control may only cite an admitted rule: asking for a draft throws, so a draft can never become
// a hidden product control. Every decision names the document and version it relied on.
import admitted from "./admitted-rules.json" with { type: "json" };

export interface AdmittedRule {
	readonly order: number;
	readonly path: string;
	readonly title: string;
	readonly status: "stable";
	readonly version: string;
}

export const KSOR_BUILD_ID: string = admitted.buildId;
export const ADMITTED_RULES: readonly AdmittedRule[] = admitted.rules as AdmittedRule[];

export class RuleNotAdmitted extends Error {
	constructor(order: number) {
		super(`KSoR rule ${order} is not admitted by ksor build (a draft or missing); it cannot be used as a control`);
		this.name = "RuleNotAdmitted";
	}
}

export function rule(order: number): AdmittedRule {
	const found = ADMITTED_RULES.find((r) => r.order === order);
	if (!found) throw new RuleNotAdmitted(order);
	return found;
}

/** `rules/06-the-owner-approves-every-statement.md@<version>`: the citation a decision records. */
export function cite(order: number): string {
	const r = rule(order);
	return `${r.path}@${r.version}`;
}
