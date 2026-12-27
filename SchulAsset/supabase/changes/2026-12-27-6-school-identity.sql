-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- school-identity.sql — each school sets its name, address, logo and legal texts itself
-- (OpenSpec change `school-identity-in-database`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run.
--   PART 1 makes the changes, PART 2 shows the check as the result. PART 3 (rollback) is commented
--   out. Running it again is safe and changes no values.
-- Needs schools.sql and portal-access.sql. If schools.sql is run again, run this file again afterwards.
-- Logged in supabase/db-changes.md.
--
-- How it works: everything is in the school's one row of the table `schools`. A login reads only the own
-- row. Only an admin (with the second sign-in step) changes it, and never the school number.
-- Without signing in, only the legal texts can be read, through one function.

-- ======================================================================
-- PART 1 — changes
-- ======================================================================
BEGIN;

-- ── Columns ───────────────────────────────────────────────────────
-- `name` (long name) exists already. Everything new may be empty: a new school starts with number and name.

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS short_name   text,
  ADD COLUMN IF NOT EXISTS address      text,
  ADD COLUMN IF NOT EXISTS authority    text,
  ADD COLUMN IF NOT EXISTS logo         text,
  ADD COLUMN IF NOT EXISTS privacy_text text,
  ADD COLUMN IF NOT EXISTS imprint_text text,
  ADD COLUMN IF NOT EXISTS updated_at   timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_by   text;

-- The logo: PNG or JPEG as text, up to 300 KB. No SVG, it could contain scripts.
ALTER TABLE public.schools DROP CONSTRAINT IF EXISTS schools_lengths, DROP CONSTRAINT IF EXISTS schools_logo;
ALTER TABLE public.schools
  ADD CONSTRAINT schools_lengths CHECK (
    length(name) <= 120 AND length(short_name) <= 120 AND length(address) <= 300 AND length(authority) <= 120
    AND length(privacy_text) <= 200000 AND length(imprint_text) <= 200000),
  ADD CONSTRAINT schools_logo CHECK (length(logo) <= 410000 AND logo ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$');

-- The values that were written in the files of the website until now.
UPDATE public.schools
   SET short_name = 'Martin Luther King Schule', authority = 'Stadt Marl',
       address = E'Bochumer Str. 190\n45772 Marl'
 WHERE school_number = 188876 AND short_name IS NULL AND authority IS NULL AND address IS NULL;

-- ── Every change: tidy up, note who and when ──────────────────────
CREATE OR REPLACE FUNCTION public.note_school_change()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  NEW.name         := btrim(NEW.name);
  NEW.short_name   := NULLIF(btrim(NEW.short_name), '');
  NEW.address      := NULLIF(btrim(replace(NEW.address, E'\r', ''), E' \n'), '');
  NEW.authority    := NULLIF(btrim(NEW.authority), '');
  NEW.logo         := NULLIF(NEW.logo, '');
  NEW.privacy_text := NULLIF(btrim(NEW.privacy_text, E' \r\n\t'), '');
  NEW.imprint_text := NULLIF(btrim(NEW.imprint_text, E' \r\n\t'), '');
  NEW.updated_at   := date_trunc('milliseconds', clock_timestamp());
  NEW.updated_by   := COALESCE(auth.email(), current_user);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS note_school_change ON public.schools;
CREATE TRIGGER note_school_change BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.note_school_change();

-- ── Who may read and write ────────────────────────────────────────
-- Reading: the own row (rule read_own_school in schools.sql), without updated_by: families read it, too.
-- Writing: only these columns, so not the number; no rights to add or delete a school.
REVOKE ALL ON public.schools FROM PUBLIC, anon, authenticated;
GRANT SELECT (school_number, name, short_name, address, authority, logo, privacy_text, imprint_text, created_at, updated_at)
  ON public.schools TO authenticated;
GRANT UPDATE (name, short_name, address, authority, logo, privacy_text, imprint_text)
  ON public.schools TO authenticated;

DROP POLICY IF EXISTS admin_update_own_school ON public.schools;
CREATE POLICY admin_update_own_school ON public.schools FOR UPDATE TO authenticated
  USING (school_number = (SELECT public.my_school())
         AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'))
  WITH CHECK (school_number = (SELECT public.my_school()));

-- ── The legal texts, readable without signing in ──────────────────
-- p_text: 'privacy' or 'imprint'. Without a number: the only school; with several schools nothing.
CREATE OR REPLACE FUNCTION public.school_legal_text(p_text text, p_school integer DEFAULT NULL)
RETURNS TABLE (school_name text, body text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT t.name, t.body
    FROM (SELECT s.name, CASE p_text WHEN 'privacy' THEN s.privacy_text WHEN 'imprint' THEN s.imprint_text END AS body
            FROM public.schools s
           WHERE s.school_number = COALESCE(p_school, public.only_school())) t
   WHERE t.body IS NOT NULL
$$;

-- ── The school's name with each signed Leihvertrag ────────────────
-- Existing rows get today's name through the default, without an UPDATE, so no other trigger runs.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'terms_acceptance' AND column_name = 'school_name') THEN
    IF (SELECT count(*) FROM public.schools) <> 1 THEN
      RAISE EXCEPTION 'Nothing was changed. With several schools the name for the existing contracts is not clear.';
    END IF;
    EXECUTE format('ALTER TABLE public.terms_acceptance ADD COLUMN school_name text DEFAULT %L',
                   (SELECT COALESCE(s.short_name, s.name) FROM public.schools s));
    ALTER TABLE public.terms_acceptance ALTER COLUMN school_name DROP DEFAULT;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.keep_school_name()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.school_name := OLD.school_name;
  ELSE
    SELECT COALESCE(s.short_name, s.name) INTO NEW.school_name FROM public.schools s WHERE s.school_number = NEW.school_number;
  END IF;
  RETURN NEW;
END $$;
-- Triggers run in alphabetical order: school_fill enters the number first.
DROP TRIGGER IF EXISTS school_name ON public.terms_acceptance;
CREATE TRIGGER school_name BEFORE INSERT OR UPDATE ON public.terms_acceptance
  FOR EACH ROW EXECUTE FUNCTION public.keep_school_name();

REVOKE ALL ON FUNCTION public.note_school_change(), public.keep_school_name(), public.school_legal_text(text, integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.school_legal_text(text, integer) TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new columns and the function

-- ======================================================================
-- PART 2 — check (reads only). Every line must say OK.
-- ======================================================================
SELECT 'schools' AS "check", 'OK' AS result,
       string_agg(school_number || ' ' || COALESCE(short_name, name), ', ' ORDER BY school_number) AS detail
  FROM public.schools
UNION ALL
SELECT 'admins change only the identity',
       CASE WHEN has_any_column_privilege('authenticated', 'public.schools', 'INSERT')
              OR has_table_privilege('authenticated', 'public.schools', 'UPDATE, DELETE, TRUNCATE')
              OR has_column_privilege('authenticated', 'public.schools', 'school_number', 'UPDATE')
              OR NOT has_column_privilege('authenticated', 'public.schools', 'logo', 'UPDATE')
              OR (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'schools') <> 2
              OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.schools'::regclass)
            THEN 'WRONG' ELSE 'OK' END, ''
UNION ALL
SELECT 'nothing else without signing in',
       CASE WHEN has_any_column_privilege('anon', 'public.schools', 'SELECT, INSERT, UPDATE')
              OR has_column_privilege('authenticated', 'public.schools', 'updated_by', 'SELECT')
              OR NOT has_function_privilege('anon', 'public.school_legal_text(text, integer)', 'EXECUTE')
            THEN 'WRONG' ELSE 'OK' END, ''
UNION ALL
SELECT 'name saved with each signature',
       CASE WHEN (SELECT count(*) FROM pg_trigger WHERE tgname = 'school_name' AND tgenabled = 'O') = 1
             AND count(*) FILTER (WHERE school_name IS NULL) = 0 THEN 'OK' ELSE 'WRONG' END, count(*) || ' contracts'
  FROM public.terms_acceptance;

-- ======================================================================
-- PART 3 — ROLLBACK. The pages of this change must be replaced by the previous ones first.
-- The logo and the legal texts are lost: download them on the page "Schule" before.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
DROP TRIGGER IF EXISTS school_name ON public.terms_acceptance;
DROP TRIGGER IF EXISTS note_school_change ON public.schools;
DROP FUNCTION IF EXISTS public.school_legal_text(text, integer), public.keep_school_name(), public.note_school_change();
DROP POLICY IF EXISTS admin_update_own_school ON public.schools;
ALTER TABLE public.terms_acceptance DROP COLUMN IF EXISTS school_name;
ALTER TABLE public.schools DROP CONSTRAINT IF EXISTS schools_lengths, DROP CONSTRAINT IF EXISTS schools_logo,
  DROP COLUMN IF EXISTS short_name, DROP COLUMN IF EXISTS address, DROP COLUMN IF EXISTS authority, DROP COLUMN IF EXISTS logo,
  DROP COLUMN IF EXISTS privacy_text, DROP COLUMN IF EXISTS imprint_text,
  DROP COLUMN IF EXISTS updated_at, DROP COLUMN IF EXISTS updated_by;
REVOKE ALL ON public.schools FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.schools TO authenticated;
COMMIT;
NOTIFY pgrst, 'reload schema';
ROLLBACK-END */
