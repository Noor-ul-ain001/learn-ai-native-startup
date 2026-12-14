# Code Review

## 1. Does the code follow the SPEC?

The code implements the main matching rules, including amount, direction, currency, date, payee, and reference matching.

However, it does not validate the date format before using `Date.parse()`. It also accepts any string for direction instead of restricting it to `DR` or `CR`.

## 2. Were any tests changed?

No. The `git diff` was empty, so the tests were not modified.

## 3. Is any SPEC behavior missing a test?

Yes. There is no test for payee names with leading or trailing spaces.

For example, `" CITY POWER CO "` should match `"city power co"`.

## 4. What happens with unusual inputs?

- Empty transaction list returns `no_match`.
- Invalid dates can produce `NaN`, which prevents a match.
- Some incorrectly formatted dates may still be accepted and interpreted differently than intended.
- Mixed date formats can cause incorrect day calculations because of timezone differences.
- Incorrect data types are not validated at runtime.
- A long transaction list requires checking every transaction.

## 5. What do I not fully understand?

I now understand that `Date.parse()` converts date strings into milliseconds so JavaScript can calculate the difference between dates. However, I still need to understand why different date formats can produce timezone-related calculation errors.

## Mistake I caught

The code does not validate whether dates follow the SPEC's required `YYYY-MM-DD` format before passing them to `Date.parse()`.

For example, `"12/18/2026"` may be interpreted using a different format and timezone than `"2026-12-18"`.

This can cause an incorrect date difference. A transaction that should match within the allowed three calendar days might incorrectly return `no_match`.

This could cause a business to miss a valid transaction during bank reconciliation.
