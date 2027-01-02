# Setting up a shop's AI app (step 40)

**Draft, 2026-12-31. Followed once, on 2027-01-02, for Claude Code only (step 4) with a made-up shop; no owner has followed it.** I walk through it with a made-up shop and write down where it breaks. An owner who only uses WhatsApp or our own page doesn't need this.

1. **The owner says who may connect.** By default every member may. `POST /api/v1/connect` changes it; there is no page for it yet.
2. **Add the connector** in Claude or ChatGPT with our address, then sign in and agree.
3. **Check it is the right shop:** ask "What's left this month?"
4. **For Claude Code:** install the plugin instead. It adds the connector. If the Claude account already has our connector, the plugin's commands use that one (seen on 2027-01-02): so check which shop it is signed in to (step 3).
5. **New versions:** the connector changes by itself. The plugin changes when it is updated; the changelog says what changed.
6. **Someone leaves the shop:** the owner removes them. Their next request is refused.

| Date | Shop | Where it broke | Fixed |
| --- | --- | --- | --- |
| 2027-01-02 | Made-up, empty (Claude Code) | The account's old connector answered in place of the plugin's | Step 4 now says so; turned off for the test |
| 2027-01-02 | The same | The password of an earlier made-up shop was forgotten, and the sign-in page has no "forgot password" | No: a new made-up shop was made. A real owner would be stuck |
