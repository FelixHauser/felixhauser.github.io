-- small-cleanups.sql — leftovers in the database (OpenSpec change `small-cleanups`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run, then check-schema.sql.
--   Everything or nothing: if something unexpected is found, it stops and changes nothing.
--   The rollback at the end is commented out.
-- Logged in supabase/db-changes.md.

BEGIN;

-- ── Checks before ─────────────────────────────────────────────────
DO $$
DECLARE v_filled boolean := false;
BEGIN
  -- Asked only if the column is still there, so running the file twice is harmless.
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ipads'
              AND column_name = 'portal_password_hash') THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.ipads WHERE portal_password_hash IS NOT NULL)' INTO v_filled;
  END IF;
  IF v_filled THEN
    RAISE EXCEPTION 'Nothing was changed. The column ipads.portal_password_hash is not empty.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_index i WHERE i.indexrelid = to_regclass('public.ipads_serial_number_unique')
                  AND i.indisunique AND i.indisvalid) THEN
    RAISE EXCEPTION 'Nothing was changed. The index ipads_serial_number_unique is missing.';
  END IF;
END $$;

-- ── Table ipads ───────────────────────────────────────────────────
-- Never used by the app.
ALTER TABLE public.ipads DROP COLUMN IF EXISTS portal_password_hash;
-- The index ipads_serial_number_unique stays: it also ignores upper and lower case.
ALTER TABLE public.ipads DROP CONSTRAINT IF EXISTS ipads_serial_number_key;

-- ── Functions ─────────────────────────────────────────────────────
-- They run with the rights of the owner: fix where names are looked up. All names in them have a schema.
ALTER FUNCTION public.handle_ipad_auth_user()     SET search_path TO '';
ALTER FUNCTION public.handle_uebergabe_accepted() SET search_path TO '';
-- Triggers do not need this right.
REVOKE ALL ON FUNCTION public.handle_ipad_auth_user(), public.handle_uebergabe_accepted()
  FROM PUBLIC, anon, authenticated, service_role;

-- ── Rights nobody needs ───────────────────────────────────────────
REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON ALL TABLES IN SCHEMA public
  FROM PUBLIC, anon, authenticated, service_role;
-- Included in UPDATE on the whole table, which stays.
REVOKE UPDATE (status) ON public.ipads FROM authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know that a column is gone

-- ======================================================================
-- ROLLBACK: brings back the structure from before. Copy the lines between the markers.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
ALTER TABLE public.ipads ADD COLUMN portal_password_hash text;
ALTER TABLE public.ipads ADD CONSTRAINT ipads_serial_number_key UNIQUE (serial_number);
ALTER FUNCTION public.handle_ipad_auth_user()     RESET search_path;
ALTER FUNCTION public.handle_uebergabe_accepted() RESET search_path;
GRANT EXECUTE ON FUNCTION public.handle_ipad_auth_user(), public.handle_uebergabe_accepted() TO PUBLIC;
GRANT TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON
  public.pupils, public.staff, public.ipads, public.user_roles, public.contract_versions, public.terms_acceptance,
  public.uebergabeprotokoll, public.rueckgabeprotokoll, public.schadenmeldung, public.verlustmeldung, public.ipad_history
  TO service_role;
GRANT MAINTAIN ON
  public.pupils, public.staff, public.ipads, public.user_roles, public.terms_acceptance,
  public.uebergabeprotokoll, public.rueckgabeprotokoll, public.schadenmeldung, public.verlustmeldung, public.ipad_history
  TO anon, authenticated;
GRANT UPDATE (status) ON public.ipads TO authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
ROLLBACK-END */
