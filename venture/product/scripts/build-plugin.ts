// Writes the plugin's skills from the ones the connector serves, so the two can't differ (step 40).
//   node --import tsx scripts/build-plugin.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { SHARED_SKILLS } from "../src/skills/shared.ts";

for (const s of SHARED_SKILLS) {
	const folder = new URL(`../../plugin/skills/${s.name}/`, import.meta.url);
	mkdirSync(folder, { recursive: true });
	writeFileSync(new URL("SKILL.md", folder), s.text);
	console.log(`${s.name} ${s.version}: ${s.approval ? "approved" : "a draft, not approved: don't release the plugin"}`);
}
