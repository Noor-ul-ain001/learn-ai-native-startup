// Lists anything personal-looking in the files you are about to commit. A second check beside reading
// your diff, never a replacement: it knows fixed formats only (emails, phones, CNICs, accounts), not names.
//   node venture/toolkit/privacy-check/check.ts            the staged files, as staged
//   node venture/toolkit/privacy-check/check.ts --changed  every changed or new file, staged or not
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { fixedFormats } from "../../product/src/privacy/rules.ts";

export interface Finding { readonly file: string; readonly line: number; readonly label: string; readonly shown: string }

/** Reserved for examples (RFC 2606), so nobody's address. */
const EXAMPLE = /@(?:[\w-]+\.)*example\.(?:com|org|net)$|\.(?:example|test|invalid)$/i;
/** Enough to find it on the line, never the whole value: this output may be pasted somewhere. */
const hide = (value: string) => `${value.slice(0, 2)}…(${value.length} characters)`;

export function findIn(file: string, text: string): Finding[] {
	return text.split(/\r?\n/).flatMap((line, i) =>
		fixedFormats(line)
			.map((s) => ({ label: s.label, value: line.slice(s.start, s.end) }))
			.filter((s) => !(s.label === "private_email" && EXAMPLE.test(s.value)))
			.map((s) => ({ file, line: i + 1, label: s.label, shown: hide(s.value) })),
	);
}

function main(): void {
	const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28 });
	const root = git("rev-parse", "--show-toplevel").trim();
	const names = (...args: string[]) => git("-C", root, ...args, "-z").split("\0").filter(Boolean);
	const changed = process.argv.includes("--changed");
	const files = changed ? [...names("diff", "HEAD", "--name-only", "--diff-filter=d"), ...names("ls-files", "--others", "--exclude-standard")] : names("diff", "--cached", "--name-only", "--diff-filter=d");
	const skipped: string[] = [];
	const found = files.flatMap((f) => {
		const text = changed ? readFileSync(join(root, f), "utf8") : git("-C", root, "show", `:${f}`);
		if (!text.includes("\0")) return findIn(f, text);
		skipped.push(f);
		return [];
	});
	for (const f of found) console.log(`${f.file}:${f.line}  ${f.label}  ${f.shown}`);
	for (const f of skipped) console.log(`${f}  not text: look at it yourself`);
	console.log(`${files.length} files, ${found.length} to look at, ${skipped.length} not text. Names are not checked: read your diff.`);
	process.exitCode = found.length ? 1 : 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
