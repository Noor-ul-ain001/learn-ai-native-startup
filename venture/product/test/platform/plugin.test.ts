// Step 40: the plugin holds instructions and an address. The work and the paid check stay on the server.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SHARED_SKILLS } from "../../src/skills/shared.ts";
import { TOOLS } from "../../src/tools/registry.ts";

const root = join(import.meta.dirname, "../../../plugin");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name);

describe("the plugin", () => {
	it("has the connector's skills word for word", () => {
		for (const s of SHARED_SKILLS) expect(read(`skills/${s.name}/SKILL.md`).replaceAll("\r\n", "\n")).toBe(s.text);
		expect(readdirSync(join(root, "skills")).sort()).toEqual(SHARED_SKILLS.map((s) => s.name).sort());
	});
	it("holds no code, hook or key: only text and one address", () => {
		expect(files.filter((f) => !/\.(md|json)$/.test(f))).toEqual([]);
		expect(existsSync(join(root, "hooks"))).toBe(false);
		expect(JSON.parse(read(".mcp.json"))).toEqual({ mcpServers: { "ledger-desk": { type: "http", url: "${LEDGER_DESK_URL}/mcp" } } });
	});
	it("names only tools that exist", () => {
		const known = new Set([...TOOLS.map((t) => t.name), "start_close", "get_job_status", "review_open_questions"]);
		const text = [...readdirSync(join(root, "commands")).map((f) => read(`commands/${f}`)), ...SHARED_SKILLS.map((s) => s.text)].join("\n");
		for (const [, name] of text.matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)) expect(known, name).toContain(name);
	});
});
