-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- admin-second-step.sql — an admin's password alone opens nothing (OpenSpec change `admin-second-step`).
--
-- HOW TO RUN: only after the pages are online and an admin has set up the second sign-in step.
--   Supabase Studio → SQL Editor → paste the WHOLE file → Run.
--   PART 1 makes the change, PART 2 shows the check as the result. PART 3 (rollback) and PART 4
--   (lost phone) are commented out, so they do not run by accident. Running it again is safe.
-- Needs schools.sql. Logged in supabase/db-changes.md.
--
-- How it works: every table (rule own_school), both lookup functions and the Edge Functions ask
-- my_school() for the school of the login. For an admin it now answers only if the login's token has
-- the level 'aal2' = password AND code from the app. The token is signed, so nobody can fake it.

-- ======================================================================
-- PART 1 — change
-- ======================================================================
BEGIN;

-- Stop if nobody could get in any more.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.mfa_factors f JOIN public.user_roles r ON r.user_id = f.user_id
                  WHERE r.role = 'admin' AND f.factor_type::text = 'totp' AND f.status::text = 'verified') THEN
    RAISE EXCEPTION 'Nothing was changed. No admin has set up the second sign-in step yet.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.my_school()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT r.school_number FROM public.user_roles r
   WHERE r.user_id = auth.uid()
     AND (r.role <> 'admin' OR COALESCE(auth.jwt() ->> 'aal', '') = 'aal2')
$$;

COMMIT;

-- ======================================================================
-- PART 2 — check (reads only). Every line must say OK.
-- ======================================================================
SELECT 'second step required' AS "check", CASE WHEN p.prosrc LIKE '%aal2%' THEN 'OK' ELSE 'WRONG' END AS result, '' AS detail
  FROM pg_proc p WHERE p.oid = 'public.my_school()'::regprocedure
UNION ALL
SELECT 'every table asks my_school()', CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG' END, COALESCE(string_agg(c.relname, ', '), '')
  FROM pg_class c
 WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.relname NOT IN ('schools', 'user_roles')
   AND NOT EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname
                    AND p.policyname = 'own_school' AND p.permissive = 'RESTRICTIVE')
UNION ALL
SELECT 'admins with second step', 'OK', count(DISTINCT f.user_id) || ' of ' || (SELECT count(*) FROM public.user_roles WHERE role = 'admin')
  FROM auth.mfa_factors f JOIN public.user_roles r ON r.user_id = f.user_id
 WHERE r.role = 'admin' AND f.status::text = 'verified';

-- ======================================================================
-- PART 3 — ROLLBACK: the password alone is enough again. Copy the lines between the markers.
-- ======================================================================
/* ROLLBACK-START
CREATE OR REPLACE FUNCTION public.my_school()
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT r.school_number FROM public.user_roles r WHERE r.user_id = auth.uid()
$$;
ROLLBACK-END */

-- ======================================================================
-- PART 4 — LOST PHONE of the only admin (other admins can do it on the page "Admins")
-- ======================================================================
-- Removes the app of ONE login. The person then signs in with the password and sets up a new app.
--   DELETE FROM auth.mfa_factors
--    WHERE user_id = (SELECT id FROM auth.users WHERE email = 'THE-ADMIN@example.com');
