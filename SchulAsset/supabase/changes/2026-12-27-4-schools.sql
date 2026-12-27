-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- schools.sql — every row and every login belongs to one school (OpenSpec change `separate-schools`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run. Then the same with
--   teacher-lookup.sql (PART 1), which limits the lookup page to the own school.
--   PART 1 makes the changes (all or nothing), PART 2 shows the check as the result.
--   PART 3 (rollback) and PART 4 (adding a school) are commented out, so they do not run by accident.
-- Needs portal-access.sql and contract-versions.sql. Running it again is safe; run school-identity.sql afterwards,
-- because this file resets who may read and change the table schools.
-- Logged in supabase/db-changes.md.
--
-- How it works: the database takes the school from the login (user_roles.school_number) and enters it
-- into new rows by itself. The pages never send it. With one school nobody notices any of this.

-- ======================================================================
-- PART 1 — changes
-- ======================================================================
BEGIN;

-- The school that all existing rows belong to: official school number and name.
CREATE TEMP TABLE first_school ON COMMIT DROP AS
  SELECT 188876 AS school_number, 'Martin-Luther-King-Schule Marl'::text AS name;

-- Stop before changing anything if there is a table this file does not know.
DO $$
DECLARE
  v_unknown text;
BEGIN
  SELECT string_agg(c.relname, ', ') INTO v_unknown
    FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
     AND c.relname NOT IN ('schools', 'user_roles', 'pupils', 'staff', 'ipads', 'contract_versions', 'ipad_history',
                           'terms_acceptance', 'uebergabeprotokoll', 'rueckgabeprotokoll', 'schadenmeldung', 'verlustmeldung');
  IF v_unknown IS NOT NULL THEN
    RAISE EXCEPTION 'Nothing was changed. Unknown table: %', v_unknown;
  END IF;
END $$;

-- ── The schools ───────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.schools (
  school_number integer PRIMARY KEY CHECK (school_number BETWEEN 100000 AND 999999),
  name          text NOT NULL CHECK (name <> ''),
  created_at    timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.schools (school_number, name)
  SELECT school_number, name FROM first_school ON CONFLICT (school_number) DO NOTHING;

-- ── The school number in every table ──────────────────────────────
-- A new column with a default fills the existing rows without an UPDATE. So no trigger runs, and
-- published contracts and the history stay untouched. Afterwards the default is removed again.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['user_roles', 'pupils', 'staff', 'ipads', 'contract_versions', 'ipad_history', 'terms_acceptance',
                           'uebergabeprotokoll', 'rueckgabeprotokoll', 'schadenmeldung', 'verlustmeldung'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS school_number integer NOT NULL DEFAULT %s
                    REFERENCES public.schools (school_number)', t, (SELECT school_number FROM first_school));
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN school_number DROP DEFAULT', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (school_number)', t || '_school', t);
  END LOOP;
END $$;

-- ── What is unique within a school ────────────────────────────────
-- The index names stay the same, so that older SQL files do not create the old ones again.
-- ipads.serial_number stays unique across all schools: it is the families' user name.

ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS staff_kuerzel_key;
DROP INDEX IF EXISTS public.staff_kuerzel_upper_unique;
CREATE UNIQUE INDEX staff_kuerzel_upper_unique ON public.staff (school_number, upper(kuerzel));

ALTER TABLE public.contract_versions DROP CONSTRAINT IF EXISTS contract_versions_pkey;
ALTER TABLE public.contract_versions ADD CONSTRAINT contract_versions_pkey PRIMARY KEY (school_number, id);
DROP INDEX IF EXISTS public.contract_versions_id_lower;
DROP INDEX IF EXISTS public.contract_versions_one_draft;
CREATE UNIQUE INDEX contract_versions_id_lower  ON public.contract_versions (school_number, lower(id));
CREATE UNIQUE INDEX contract_versions_one_draft ON public.contract_versions (school_number) WHERE published_at IS NULL;

-- ── Helpers ───────────────────────────────────────────────────────

-- The school of the login that asks, or NULL. No parameter, so nobody can choose another one.
-- Admins only get it after the second sign-in step: 'aal2' in the login's token means password AND code
-- (OpenSpec change `admin-second-step`; the same function is in admin-second-step.sql).
CREATE OR REPLACE FUNCTION public.my_school()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT r.school_number FROM public.user_roles r
   WHERE r.user_id = auth.uid()
     AND (r.role <> 'admin' OR COALESCE(auth.jwt() ->> 'aal', '') = 'aal2')
$$;

-- The only school, or NULL if there are several. Used for rows that are entered without a login
-- (SQL Editor). With several schools the number has to be given: never guess.
CREATE OR REPLACE FUNCTION public.only_school()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE WHEN count(*) = 1 THEN min(s.school_number) END FROM public.schools s
$$;

-- ── Triggers: fill in the school ──────────────────────────────────
-- They only fill in. Whether the row is allowed is decided by the rule own_school below.

-- iPads, pupils, staff, contract versions: the school of the login.
CREATE OR REPLACE FUNCTION public.fill_school_from_login()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  NEW.school_number := COALESCE(NEW.school_number, public.my_school(), public.only_school());
  IF NEW.school_number IS NULL THEN
    RAISE EXCEPTION 'school_number is missing (there are several schools)' USING ERRCODE = '23502';
  END IF;
  RETURN NEW;
END $$;

-- Documents and history: always the school of the iPad, whatever was sent. They keep it, even if
-- the iPad moves to another school one day: they contain data of the old school's families.
CREATE OR REPLACE FUNCTION public.fill_school_from_ipad()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.ipad_id IS DISTINCT FROM OLD.ipad_id THEN
    SELECT i.school_number INTO NEW.school_number FROM public.ipads i WHERE i.id = NEW.ipad_id;
  END IF;
  RETURN NEW;
END $$;

-- Logins: a portal login gets the school of its iPad. The trigger on_ipad_auth_user writes this row
-- again at every sign-in of a family, so an existing row must never cause an error here.
CREATE OR REPLACE FUNCTION public.fill_school_of_login()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.school_number IS NULL THEN
    NEW.school_number := COALESCE(
      (SELECT i.school_number FROM public.ipads i JOIN auth.users u ON u.id = NEW.user_id
        WHERE upper(i.serial_number) || '@SCHULASSET.LOCAL' = upper(u.email)),
      (SELECT r.school_number FROM public.user_roles r WHERE r.user_id = NEW.user_id),
      public.only_school());
  END IF;
  IF NEW.school_number IS NULL THEN
    RAISE EXCEPTION 'school_number is missing (there are several schools)' USING ERRCODE = '23502';
  END IF;
  RETURN NEW;
END $$;

-- No assignment across schools. Foreign keys do not know the access rules and would accept it.
CREATE OR REPLACE FUNCTION public.check_same_school()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_pupil uuid := to_jsonb(NEW) ->> CASE TG_TABLE_NAME WHEN 'ipads' THEN 'assigned_pupil_id' ELSE 'pupil_id' END;
  v_staff uuid := to_jsonb(NEW) ->> 'assigned_staff_id';
BEGIN
  IF EXISTS (SELECT 1 FROM public.pupils p WHERE p.id = v_pupil AND p.school_number <> NEW.school_number)
     OR EXISTS (SELECT 1 FROM public.staff s WHERE s.id = v_staff AND s.school_number <> NEW.school_number) THEN
    RAISE EXCEPTION 'This person belongs to another school' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- Triggers run in alphabetical order: "fill" before "same".
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['ipads', 'pupils', 'staff', 'contract_versions'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS school_fill ON public.%I', t);
    EXECUTE format('CREATE TRIGGER school_fill BEFORE INSERT ON public.%I
                    FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_login()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['ipad_history', 'terms_acceptance', 'uebergabeprotokoll', 'rueckgabeprotokoll',
                           'schadenmeldung', 'verlustmeldung'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS school_fill ON public.%I', t);
    EXECUTE format('CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.%I
                    FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad()', t);
  END LOOP;
END $$;

DROP TRIGGER IF EXISTS school_fill ON public.user_roles;
CREATE TRIGGER school_fill BEFORE INSERT ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.fill_school_of_login();

DROP TRIGGER IF EXISTS school_same ON public.ipads;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF assigned_pupil_id, assigned_staff_id, school_number ON public.ipads
  FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS school_same ON public.rueckgabeprotokoll;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.rueckgabeprotokoll
  FOR EACH ROW EXECUTE FUNCTION public.check_same_school();

-- ── The rule: only the own school ─────────────────────────────────
-- RESTRICTIVE = in addition to all other rules. They stay as they are, and a mistake in one of them
-- cannot open another school. user_roles needs none: everybody reads only the own row there.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['pupils', 'staff', 'ipads', 'contract_versions', 'ipad_history', 'terms_acceptance',
                           'uebergabeprotokoll', 'rueckgabeprotokoll', 'schadenmeldung', 'verlustmeldung'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS own_school ON public.%I', t);
    EXECUTE format('CREATE POLICY own_school ON public.%I AS RESTRICTIVE FOR ALL TO public
                    USING (school_number = (SELECT public.my_school()))
                    WITH CHECK (school_number = (SELECT public.my_school()))', t);
  END LOOP;
END $$;

-- The list of schools: everybody with a login reads the own one, nobody writes through the API.
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schools FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.schools TO authenticated;
DROP POLICY IF EXISTS read_own_school ON public.schools;
CREATE POLICY read_own_school ON public.schools FOR SELECT TO authenticated
  USING (school_number = (SELECT public.my_school()));

REVOKE ALL ON FUNCTION public.my_school(), public.only_school(), public.fill_school_from_login(),
  public.fill_school_from_ipad(), public.fill_school_of_login(), public.check_same_school()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_school() TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new columns

-- ======================================================================
-- PART 2 — check (reads only). Every line must say OK.
-- ======================================================================
SELECT 'schools' AS "check", CASE WHEN count(*) > 0 THEN 'OK' ELSE 'WRONG' END AS result,
       string_agg(school_number || ' ' || name, ', ' ORDER BY school_number) AS detail
  FROM public.schools
UNION ALL
-- Every table except schools has the column, always filled.
SELECT 'school number in every table', CASE WHEN count(*) FILTER (WHERE a.attnotnull IS NOT TRUE) = 0 THEN 'OK' ELSE 'WRONG' END,
       COALESCE(string_agg(c.relname, ', ') FILTER (WHERE a.attnotnull IS NOT TRUE), count(*) || ' tables')
  FROM pg_class c
  LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'school_number' AND NOT a.attisdropped
 WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.relname <> 'schools'
UNION ALL
SELECT 'only the own school', CASE WHEN count(*) FILTER (WHERE NOT c.relrowsecurity OR p.policyname IS NULL) = 0 THEN 'OK' ELSE 'WRONG' END,
       COALESCE(string_agg(c.relname, ', ') FILTER (WHERE NOT c.relrowsecurity OR p.policyname IS NULL), count(*) || ' tables')
  FROM pg_class c
  LEFT JOIN pg_policies p ON p.schemaname = 'public' AND p.tablename = c.relname AND p.policyname = 'own_school'
       AND p.permissive = 'RESTRICTIVE' AND p.cmd = 'ALL' AND p.qual LIKE '%my_school()%' AND p.with_check LIKE '%my_school()%'
 WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.relname NOT IN ('schools', 'user_roles')
UNION ALL
SELECT 'school filled in', CASE WHEN count(*) = 13 THEN 'OK' ELSE 'WRONG' END, count(*) || ' of 13 triggers'
  FROM pg_trigger WHERE tgname IN ('school_fill', 'school_same') AND NOT tgisinternal AND tgenabled = 'O'
UNION ALL
-- Functions that bypass the access rules: each one here has been looked at. A new one has to be checked by hand.
SELECT 'functions looked at', CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG' END,
       COALESCE(string_agg(p.proname, ', '), 'no unknown one')
  FROM pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
   AND p.proname NOT IN ('my_school', 'only_school', 'fill_school_from_login', 'fill_school_from_ipad', 'fill_school_of_login',
                         'check_same_school', 'lookup_ipad', 'lookup_ipad_details', 'portal_ipad_id', 'portal_assigned_since',
                         'portal_pupil_name', 'portal_document_time', 'portal_history_exists', 'handle_ipad_auth_user',
                         'handle_uebergabe_accepted', 'rls_auto_enable', 'school_legal_text', 'keep_school_name')
UNION ALL
SELECT 'nobody changes the schools',
       CASE WHEN has_table_privilege('anon', 'public.schools', 'SELECT')
              OR has_table_privilege('authenticated', 'public.schools', 'INSERT, UPDATE, DELETE, TRUNCATE') THEN 'WRONG' ELSE 'OK' END, '';

-- ======================================================================
-- PART 3 — ROLLBACK. Only while there is ONE school.
-- First run PART 1 of the previous teacher-lookup.sql (git commit ffa4d4e), then the lines between
-- the two markers. The Edge Functions of this change must be replaced by the previous ones, too.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
DO $$
DECLARE
  t text;
BEGIN
  IF (SELECT count(*) FROM public.schools) > 1 THEN
    RAISE EXCEPTION 'Nothing was changed. There are several schools: their data would be mixed.';
  END IF;
  FOREACH t IN ARRAY ARRAY['user_roles', 'pupils', 'staff', 'ipads', 'contract_versions', 'ipad_history', 'terms_acceptance',
                           'uebergabeprotokoll', 'rueckgabeprotokoll', 'schadenmeldung', 'verlustmeldung'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS own_school ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS school_fill ON public.%I', t);
    EXECUTE format('DROP TRIGGER IF EXISTS school_same ON public.%I', t);
  END LOOP;
  ALTER TABLE public.contract_versions DROP CONSTRAINT contract_versions_pkey;
  FOREACH t IN ARRAY ARRAY['user_roles', 'pupils', 'staff', 'ipads', 'contract_versions', 'ipad_history', 'terms_acceptance',
                           'uebergabeprotokoll', 'rueckgabeprotokoll', 'schadenmeldung', 'verlustmeldung'] LOOP
    EXECUTE format('ALTER TABLE public.%I DROP COLUMN school_number', t);   -- its indexes go with it
  END LOOP;
END $$;
ALTER TABLE public.contract_versions ADD CONSTRAINT contract_versions_pkey PRIMARY KEY (id);
CREATE UNIQUE INDEX contract_versions_id_lower  ON public.contract_versions (lower(id));
CREATE UNIQUE INDEX contract_versions_one_draft ON public.contract_versions ((true)) WHERE published_at IS NULL;
ALTER TABLE public.staff ADD CONSTRAINT staff_kuerzel_key UNIQUE (kuerzel);
CREATE UNIQUE INDEX staff_kuerzel_upper_unique ON public.staff (upper(kuerzel));
DROP TABLE public.schools;
DROP FUNCTION public.fill_school_from_login(), public.fill_school_from_ipad(), public.fill_school_of_login(),
  public.check_same_school(), public.my_school(), public.only_school();
COMMIT;
NOTIFY pgrst, 'reload schema';
ROLLBACK-END */

-- ======================================================================
-- PART 4 — ADDING A SCHOOL (example; only after the Edge Functions of this change are deployed)
-- ======================================================================
-- 1. The school:
--      INSERT INTO public.schools (school_number, name) VALUES (999999, 'Name of the school');
-- 2. Its first admin: Studio → Authentication → Users → Add user (tick "Auto Confirm User"), then:
--      INSERT INTO public.user_roles (user_id, role, school_number)
--      SELECT id, 'admin', 999999 FROM auth.users WHERE email = 'first.admin@example.com';
--    That admin creates all other logins of the school in the app.
--    Logo, address and legal texts are set there, too: Verwaltung → Schule (school-identity.sql).
