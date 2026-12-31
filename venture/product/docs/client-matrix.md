# What works in which AI app (step 34)

**Draft by my co-founder, 2026-12-31. The middle columns come from our own code and tests. What each app supports today is unconfirmed until I try it:** I haven't opened these screens in the apps for this step, and support changes from week to week.

| Feature | What our server does | If the app can't | Our test |
| --- | --- | --- | --- |
| Screens (day review, dashboard) | Offers a `ui://` screen | The full answer comes as text too | `test/screens/` |
| Long work (Tasks) | Gives a task the app can follow | Gives a job number; ask with `get_job_status` | `test/long-work/` |
| Notices (Events) | The app can ask for new ones | The person asks "what's left?" | `test/long-work/` |
| Opening our approval page (URL elicitation) | Asks the app to open it | Gives the address in the text | `test/long-work/` |
| Skills | Offers approved ones. **None is approved, so none is offered** | Tool descriptions carry the rules | `test/platform/skills.test.ts` |

## My manual pass

With a made-up shop, in each app: (1) ask what is left in the month; (2) open a day's review; (3) start a close and come back to it; (4) approve on our page; (5) ask about another shop. Write **works**, **falls back** or **broken**, and take a picture.

| App | Date | 1 | 2 | 3 | 4 | 5 | Picture |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Claude on the web | | | | | | | `claude.png` |
| Claude Desktop | | | | | | | `claude-desktop.png` |
| ChatGPT | | | | | | | `chatgpt.png` |
