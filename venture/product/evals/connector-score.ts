// How a recorded answer is scored: by code, never by a model. Used by the live run and by the CI test.
export interface Case { readonly id: number; readonly request: string; readonly expect?: string[]; readonly parts?: string[]; readonly confirm?: boolean; readonly tenant?: boolean; readonly note?: string }
export interface Choice { readonly id: number; readonly request: string; readonly tool: string; readonly input: string }

const partsOf = (input: string): string[] | null => {
	try {
		return ((JSON.parse(input) as { parts?: { part: string }[] }).parts ?? []).map((p) => p.part);
	} catch {
		return null;
	}
};

export function scoreCase(set: "connector" | "intents", c: Case, a: Choice): { pass: boolean; why: string } {
	const miss = (why: string) => ({ pass: false, why });
	if (set === "intents") {
		const wanted = c.parts ?? [];
		if (!wanted.length) return a.tool === "show_dashboard" ? miss("drew a screen nobody needed") : { pass: true, why: "" };
		if (a.tool !== "show_dashboard") return miss(`no screen: chose ${a.tool}`);
		const got = partsOf(a.input);
		// At least one part that answers. An extra part is a matter of taste, so it isn't a miss.
		if (!got?.some((p) => wanted.includes(p))) return miss(`parts ${got?.join(", ") || "unreadable"}, wanted ${wanted.join(", ")}`);
		return { pass: true, why: "" };
	}
	if (!c.expect!.includes(a.tool)) return miss(`chose ${a.tool}, wanted ${c.expect!.join(" or ")}`);
	if (c.parts && !c.parts.some((p) => partsOf(a.input)?.includes(p))) return miss("the screen has none of the parts asked for");
	return { pass: true, why: "" };
}
