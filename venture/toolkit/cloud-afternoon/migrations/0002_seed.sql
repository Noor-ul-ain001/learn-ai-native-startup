-- Two made-up companies (synthetic data, no real business). Each company's rows
-- are written in its own transaction (split by the transaction-breakpoint marker)
-- with app.company_id set to that company, so the policy's WITH CHECK accepts
-- them. Safe to run twice: each transaction first clears that company's rows.

SELECT set_config('app.company_id', 'shop-a', true);
--> statement-breakpoint
DELETE FROM notes WHERE company_id = 'shop-a';
--> statement-breakpoint
INSERT INTO notes (company_id, body) VALUES
  ('shop-a', 'Shop A (made up): rent for December paid in cash'),
  ('shop-a', 'Shop A (made up): supplier invoice for flour still open');

--> transaction-breakpoint

SELECT set_config('app.company_id', 'shop-b', true);
--> statement-breakpoint
DELETE FROM notes WHERE company_id = 'shop-b';
--> statement-breakpoint
INSERT INTO notes (company_id, body) VALUES
  ('shop-b', 'Shop B (made up): electricity bill paid by bank transfer'),
  ('shop-b', 'Shop B (made up): owner took stock home for personal use');
