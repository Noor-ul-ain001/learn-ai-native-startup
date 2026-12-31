# Ledger Desk plugin

**Not released.** For trying on my own computer with a made-up shop.

It holds instructions and an address, nothing else. All work, prices and payment checks are on Ledger Desk's server, so a copy of these files does nothing without a shop's sign-in.

Try it: set `LEDGER_DESK_URL` to the staging address, then `claude --plugin-dir venture/plugin`. Claude Code asks you to sign in to the connector.

`skills/` is written by `venture/product/scripts/build-plugin.ts` from `src/skills/shared.ts`. Change the source, not the copies.
