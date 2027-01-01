// Step 31, flow 4: customers' names reach the owner's AI app, so the owner is told before allowing it
// (the founder, 2027-01-01), on the screen with the Allow button and in the privacy notice.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { consentPage } from "../../src/pages/oauth-pages.ts";

it("the Allow screen and the privacy notice say that customers' names and udhaar go to the app's company", async () => {
	const screen = await consentPage().text();
	const told = screen.indexOf("your customers' names and what they owe");
	expect(told).toBeGreaterThan(-1);
	expect(told).toBeLessThan(screen.indexOf('id="allow"'));
	expect(screen).toContain("the company that runs this app");
	const row = readFileSync("../docs/privacy-notice.md", "utf8").split(/\r?\n/).find((l) => l.startsWith("| Claude or ChatGPT"));
	expect(row).toContain("your customers' names and what they owe");
});
