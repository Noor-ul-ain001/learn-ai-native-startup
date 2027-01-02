# Showing it, ten minutes (step 47)

**Draft. A made-up shop only.** The demo shop is emptied and filled with the same made-up books every night, at about 01:30 in Pakistan, by `.github/workflows/demo-shop.yml` (switched on 2027-01-02; the first run on GitHub took 80 seconds and the four totals were right). It is on the dev copy.

**How it was switched on:**

1. In `venture/product`: `node --import tsx scripts/create-test-shop.ts https://<dev worker address> --demo`. Keep the password in a password manager; copy the shop's ID it prints.
2. On GitHub, in the fork's **Settings, Secrets and variables, Actions**: the secret `DEV_DATABASE_URL` (the Neon **dev** branch, never production) and the variable `DEMO_COMPANY_ID`.
3. **Actions, demo shop, Run workflow**, and look for "The demo shop is ready".

It refuses any shop not made with `--demo`, or with a person in it whose address isn't a made-up one. Last month's books are ready, with only its last day open for the page in step 2. Press **Run workflow** again for a second demo on the same day. Not reset: a half-finished review in the worker's own memory, and a close already started for that month.

1. The problem, in an owner's words: "Exact total ke liye register dekhna parta hai." (INT-09)
2. Send a made-up page. Show the line it wasn't sure about.
3. Correct it. Approve the day on our page.
4. Type "approve" in the chat. Show that nothing happens.
5. Open the month. Show the customer who owes the most, and the entries behind the number.
6. Say what it can't do: real pages aren't switched on, and reading goes wrong sometimes.

**If it breaks:** say so, and show the pictures from step 22.
