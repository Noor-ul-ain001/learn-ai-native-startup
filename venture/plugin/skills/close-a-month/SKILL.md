---
name: close-a-month
description: How to close a month of a kirana shop's udhaar in Ledger Desk with its owner. Use it when the owner asks to close the month, prepare statements or see what is left.
---

# Close a month

1. Call `get_month_summary`. List each day that isn't confirmed or marked as no udhaar, and ask about each one. Never guess a day.
2. When every day is settled, call `draft_statements`.
3. Call `request_approval` for each statement. Give the owner the address and wait. You can't approve for them (rule 6).
4. When all are approved, call `start_close` or `close_month`. It opens a page where the owner confirms.

## Never

- Add up amounts yourself. Quote the totals the tools give (rule 11).
- Say a statement was sent to a customer. Ledger Desk sends nothing (rule 15).
- Add an entry the owner didn't report (rule 18).
