-- Step 5 toolkit: one shared table, each company sees only its own rows.
-- Run as the project owner by scripts/migrate.mjs, the whole file in one
-- transaction, one statement per statement-breakpoint marker. Safe to run twice.

CREATE TABLE IF NOT EXISTS notes (
  company_id text NOT NULL,
  body       text NOT NULL
);
--> statement-breakpoint

-- Turn row-level security on, and FORCE it so the rules apply even to the
-- table's owner. (A role with BYPASSRLS still skips them, which is why the
-- Worker gets its own role below.)
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE notes FORCE ROW LEVEL SECURITY;
--> statement-breakpoint

DROP POLICY IF EXISTS notes_company_isolation ON notes;
--> statement-breakpoint
CREATE POLICY notes_company_isolation ON notes
  FOR ALL
  USING      (company_id = current_setting('app.company_id', true))
  WITH CHECK (company_id = current_setting('app.company_id', true));
--> statement-breakpoint

-- The Worker's role, created in SQL so it is NOT in neon_superuser. A plain
-- CREATE ROLE has Postgres's defaults: NOSUPERUSER NOBYPASSRLS NOCREATEDB
-- NOCREATEROLE. (Neon's owner may not name those attributes itself; the
-- migrate script reads pg_roles afterwards to prove bypassrls is false.)
-- Its password is set at run time by the migrate script, never in this file.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'toolkit_worker') THEN
    CREATE ROLE toolkit_worker NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint

-- Row-level security filters rows; the role still needs table privileges.
-- Only what /rows and the tests need: read and add. No UPDATE, no DELETE.
GRANT USAGE ON SCHEMA public TO toolkit_worker;
--> statement-breakpoint
GRANT SELECT, INSERT ON notes TO toolkit_worker;
