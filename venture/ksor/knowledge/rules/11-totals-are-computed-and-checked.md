---
type: Policy
title: Totals are computed from the entries and checked, never added by hand
description: A customer's closing total is computed from the entries and must equal opening balance plus credit entries minus payments.
status: stable
order: 11
generated: { by: "claude-code/opus-5-5", at: 2026-12-19T16:40:00Z }
sources:
  - id: observed
    resource: "Founder's observation at Owner A's shop (step 7, 2026-12-18): month-end totals added by hand were often wrong"
    title: Observed at Owner A's shop
ksor:
  audience: [public]
  owner: human:founder
  approval: { by: human:founder, at: 2026-12-19T16:41:00Z }
verified:
  - { by: human:founder, at: 2026-12-19T16:41:00Z }
---

> [!NOTE]
> Not law. Verified against what Owner A told the founder at Owner A's shop, recalled by the founder on 2026-12-19 (not written down at the time); recorded in step-08 NOTES.md. Checked and approved by the founder (human:founder) on 2026-12-19, on the founder's written say-so in the step 8 session; recorded by Claude Code. One shop is not yet a pattern: to be confirmed with Owner A and in step 12. A qualified person signs before any customer relies on it. What Owner A said: a running balance is written after each payment and the last number taken as the total, so one wrong sum carries forward; totals have come out wrong.

## Rule

A customer's closing total is never added by hand or estimated. It is computed from the entries, and before a statement goes to the owner for approval it must pass one check: opening balance + credit entries − payments = closing total. A statement that fails the check is not sent; it goes back to the owner with the difference shown.[^observed]

## Why

At Owner A's shop, adding up the register by hand at month-end took two to three hours and the totals were often wrong, which led to disputes with customers.

## Example (made up)

Customer 17: opening Rs 3,200 + credit Rs 1,850 + Rs 220 + Rs 450 − payment Rs 1,000 = Rs 4,720. The statement's total reads Rs 4,720, so it passes and goes to the owner for approval.

[^observed]: Founder's observation at one shop (Owner A), recorded in step 7. One shop is not yet a pattern: step 12 checks whether other owners have the same problem.
