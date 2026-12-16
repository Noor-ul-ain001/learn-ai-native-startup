-- Give the notes table its own owner, toolkit_owner, with no BYPASSRLS, so that
-- FORCE ROW LEVEL SECURITY has someone to apply to. (Neon's project owner has
-- BYPASSRLS, which skips every policy even when forced.) The Worker never uses
-- this role: it owns the table, so it could drop it or switch RLS off.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'toolkit_owner') THEN
    CREATE ROLE toolkit_owner NOLOGIN;
  END IF;
END
$$;
--> statement-breakpoint

-- The migrating role must be a member of toolkit_owner to hand the table to it
-- and to keep running the earlier migrations on it.
DO $$
BEGIN
  EXECUTE format('GRANT toolkit_owner TO %I', current_user);
END
$$;
--> statement-breakpoint

-- Postgres requires a table's new owner to have CREATE on the table's schema.
-- toolkit_owner is the owning, migration-style role, so that fits it; the
-- Worker's role gets USAGE only.
GRANT USAGE, CREATE ON SCHEMA public TO toolkit_owner;
--> statement-breakpoint
ALTER TABLE notes OWNER TO toolkit_owner;
