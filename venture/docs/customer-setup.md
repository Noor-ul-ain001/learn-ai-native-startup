# Setting up a shop's AI app (step 40)

**Draft, 2026-12-31. Nobody has followed it.** I walk through it with a made-up shop and write down where it breaks. An owner who only uses WhatsApp or our own page doesn't need this.

1. **The owner says who may connect.** By default every member may. `POST /api/v1/connect` changes it; there is no page for it yet.
2. **Add the connector** in Claude or ChatGPT with our address, then sign in and agree.
3. **Check it is the right shop:** ask "What's left this month?"
4. **For Claude Code:** install the plugin instead. It adds the connector.
5. **New versions:** the connector changes by itself. The plugin changes when it is updated; the changelog says what changed.
6. **Someone leaves the shop:** the owner removes them. Their next request is refused.

| Date | Shop | Where it broke | Fixed |
| --- | --- | --- | --- |
| | | | |
