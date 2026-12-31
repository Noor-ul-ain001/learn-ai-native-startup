// node --test venture/toolkit/privacy-check/check.test.ts   (values are built at run time: none is in this file)
import assert from "node:assert/strict";
import { test } from "node:test";
import { findIn } from "./check.ts";

const phone = ["0300", "0000000"].join("-");
const mail = ["someone", "shop.pk"].join("@");
const cnic = ["00000", "0000000", "0"].join("-");

test("finds each format on its line and never prints the value", () => {
	const found = findIn("a.md", `atta 5 kg\ncall ${phone}\n${mail}\nCNIC ${cnic}`);
	assert.deepEqual(found.map((f) => [f.line, f.label]), [[2, "private_phone"], [3, "private_email"], [4, "account_number"]]);
	for (const value of [phone, mail, cnic]) assert.ok(!JSON.stringify(found).includes(value));
});
test("leaves example addresses, amounts and dates alone", () => {
	assert.deepEqual(findIn("a.md", `${["owner", "example.com"].join("@")} paid Rs 12,45,000 on 2026-12-05`), []);
});
