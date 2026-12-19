---
format: 2
name: ledger-desk-udhaar
title: "Ledger Desk: udhaar rules"
description: How a kirana shop with 1-3 outlets in Pakistan records, corrects, totals and sends customer udhaar (credit) statements.
toolchain:
  requires: ">=0.0.61"
  scaffolded: "0.0.61"
# `database.dsn_env` names the environment variable holding a Postgres DSN —
# never the DSN itself, which belongs in .env. Only needed for the served
# rung (`npm run provision`, `npm run refresh`, `npm run serve`), not for
# `ksor build`.
database:
  dsn_env: KSOR_DB_URL
---

This record is authoritative for how a kirana shop with 1-3 outlets in
Pakistan records, corrects, totals and sends customer udhaar (credit)
statements. It does not cover tax, the shop's own bookkeeping, or legal
advice.

Only rules the founder has approved are published. Each rule names its source:
a Pakistani law or official text the founder checked, or the practice of an
experienced shop owner, said so. Until a qualified person signs them, no
customer relies on these rules. When anything else disagrees with this record,
this record wins.
