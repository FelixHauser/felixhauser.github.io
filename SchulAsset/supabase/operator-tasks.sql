-- operator-tasks.sql — the few things that are done by hand, by the person who runs the Supabase account.
--
-- HOW TO USE: every task is commented out, so running this file does nothing. Copy the lines BETWEEN the
--   markers of one task into the SQL Editor, replace the example values, run them.
--   Everything else (more admins, Lehrkräfte, families, passwords) is done in the app.

-- ======================================================================
-- TASK 1 — a school and its first admin (also for the very first school)
-- ======================================================================
-- Before: Supabase Studio → Authentication → Users → Add user → Create new user: e-mail and a password,
--   with "Auto Confirm User" ticked. A login without a role reaches nothing.
-- After: the person signs in, sets up the second step, and enters address, logo and legal texts
--   (Verwaltung → Schule). The first Leihvertrag version is made there, too.
-- 999999 = official number of the school. Before a second school joins, the data protection officer
--   has to agree.
/* TASK-1-START
BEGIN;
INSERT INTO public.schools (school_number, name) VALUES (999999, 'Name of the school');
INSERT INTO public.user_roles (user_id, role, school_number)
SELECT id, 'admin', 999999 FROM auth.users WHERE lower(email) = lower('first.admin@example.com');
COMMIT;
-- Must show the school with 1 admin. 0 admins: the e-mail is not the one of the login.
SELECT s.school_number, s.name, (SELECT count(*) FROM public.user_roles r WHERE r.school_number = s.school_number AND r.role = 'admin') AS admins
  FROM public.schools s ORDER BY 1;
TASK-1-END */

-- ======================================================================
-- TASK 2 — the only admin of a school lost the phone with the 6-digit codes
-- ======================================================================
-- If there is another admin: Verwaltung → Admins → "Zwei-Schritt zurücksetzen". No SQL needed.
-- After: the person signs in with the password and sets up a new app. If the phone was stolen, also
--   set a new password.
/* TASK-2-START
DELETE FROM auth.mfa_factors
 WHERE user_id = (SELECT id FROM auth.users WHERE lower(email) = lower('the.admin@example.com'));
TASK-2-END */

-- ======================================================================
-- TASK 3 — empty a school: delete ALL pupils, Lehrkräfte, iPads, documents and their logins
-- ======================================================================
-- For the end of a trial with invented data. NEVER in normal operation: signed contracts would be gone.
-- !! It cannot be undone. The free plan has no backup. To keep a list, first use "Exportieren" in the app.
-- Kept: the school with address, logo and legal texts, the admins named below (same password, same
--   authenticator app) and every version of the Leihvertrag that is not named below.
--
-- PART 1 only reads and needs no changes. Run it and keep the result.
/* TASK-3-PART-1-START
WITH things (nr, what, school_number) AS (
            SELECT 1, 'pupils',                     school_number FROM public.pupils
  UNION ALL SELECT 2, 'staff',                      school_number FROM public.staff
  UNION ALL SELECT 3, 'ipads',                      school_number FROM public.ipads
  UNION ALL SELECT 4, 'logins (families and staff)', school_number FROM public.user_roles WHERE role <> 'admin'
  UNION ALL SELECT 5, 'documents and history',      school_number FROM (
              SELECT school_number FROM public.terms_acceptance   UNION ALL SELECT school_number FROM public.uebergabeprotokoll
    UNION ALL SELECT school_number FROM public.rueckgabeprotokoll UNION ALL SELECT school_number FROM public.schadenmeldung
    UNION ALL SELECT school_number FROM public.verlustmeldung     UNION ALL SELECT school_number FROM public.ipad_history) d
), names (nr, what) AS (SELECT * FROM (VALUES (1, 'pupils'), (2, 'staff'), (3, 'ipads'), (4, 'logins (families and staff)'), (5, 'documents and history')) v)
SELECT s.school_number, n.nr, n.what, (SELECT count(*) FROM things t WHERE t.nr = n.nr AND t.school_number = s.school_number)::text AS value
  FROM public.schools s CROSS JOIN names n
UNION ALL
SELECT r.school_number, 6, 'admin', u.email FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id WHERE r.role = 'admin'
UNION ALL
SELECT c.school_number, 7, 'Leihvertrag', c.id || CASE WHEN c.published_at IS NULL THEN ' (draft)' ELSE ' (published)' END FROM public.contract_versions c
ORDER BY 1, 2, 4;
TASK-3-PART-1-END */

-- PART 2 deletes. Fill in the values between the two lines, then run it.
--   If anything does not match, it stops with a message and NOTHING is deleted.
/* TASK-3-PART-2-START
DO $$
DECLARE
  -- ───────────── fill in (numbers from part 1) ─────────────
  v_school          integer := 999999;                          -- official number of the school
  v_pupils          integer := -1;
  v_staff           integer := -1;
  v_ipads           integer := -1;
  v_logins          integer := -1;                              -- families and staff
  v_keep_admins     text[]  := ARRAY['the.admin@example.com'];  -- every other admin is deleted!
  v_delete_versions text[]  := ARRAY[]::text[];                 -- normally none; example: ARRAY['TEST_1']
  -- ─────────────────────────────────────────────────────────
  v_found text;
  v_wrong text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.schools WHERE school_number = v_school) THEN
    RAISE EXCEPTION 'Nothing deleted: there is no school with the number %', v_school;
  END IF;

  -- Nobody can add or change anything until the end.
  LOCK TABLE public.pupils, public.staff, public.ipads, public.user_roles, public.contract_versions,
             public.terms_acceptance, public.uebergabeprotokoll, public.rueckgabeprotokoll,
             public.schadenmeldung, public.verlustmeldung, public.ipad_history IN SHARE ROW EXCLUSIVE MODE;

  -- 1. Is it what was seen in part 1?
  SELECT concat_ws(', ', 'pupils ' || p, 'staff ' || s, 'ipads ' || i, 'logins ' || l) INTO v_found
    FROM (SELECT (SELECT count(*) FROM public.pupils     WHERE school_number = v_school) AS p,
                 (SELECT count(*) FROM public.staff      WHERE school_number = v_school) AS s,
                 (SELECT count(*) FROM public.ipads      WHERE school_number = v_school) AS i,
                 (SELECT count(*) FROM public.user_roles WHERE school_number = v_school AND role <> 'admin') AS l) n;
  IF v_found IS DISTINCT FROM concat_ws(', ', 'pupils ' || v_pupils, 'staff ' || v_staff, 'ipads ' || v_ipads, 'logins ' || v_logins) THEN
    RAISE EXCEPTION 'Nothing deleted: the numbers do not match. Now there are: %', v_found;
  END IF;

  -- 2. Does an admin stay, and is every name right?
  IF COALESCE(cardinality(v_keep_admins), 0) = 0 THEN
    RAISE EXCEPTION 'Nothing deleted: name at least one admin to keep';
  END IF;
  SELECT string_agg(COALESCE(k, 'NULL'), ', ') INTO v_wrong FROM unnest(v_keep_admins) k
   WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
                      WHERE r.school_number = v_school AND r.role = 'admin' AND lower(u.email) = lower(btrim(k)));
  IF v_wrong IS NOT NULL THEN
    RAISE EXCEPTION 'Nothing deleted: not an admin of this school: %', v_wrong;
  END IF;

  -- 3. Are the versions of the Leihvertrag right, and does a published one stay?
  IF cardinality(v_delete_versions) > 0 THEN
    SELECT string_agg(COALESCE(d, 'NULL'), ', ') INTO v_wrong FROM unnest(v_delete_versions) d
     WHERE NOT EXISTS (SELECT 1 FROM public.contract_versions c WHERE c.school_number = v_school AND c.id = d);
    IF v_wrong IS NOT NULL THEN
      RAISE EXCEPTION 'Nothing deleted: no such version of the Leihvertrag: %', v_wrong;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.contract_versions c
                    WHERE c.school_number = v_school AND c.published_at IS NOT NULL AND c.id <> ALL (v_delete_versions)) THEN
      RAISE EXCEPTION 'Nothing deleted: at least one published version of the Leihvertrag must stay';
    END IF;
  END IF;

  -- 4. Delete. Contracts, reports and history go with the iPad, the role goes with the login.
  DELETE FROM public.uebergabeprotokoll WHERE school_number = v_school;
  DELETE FROM public.rueckgabeprotokoll WHERE school_number = v_school;
  DELETE FROM public.ipads              WHERE school_number = v_school;
  DELETE FROM public.pupils             WHERE school_number = v_school;
  DELETE FROM public.staff              WHERE school_number = v_school;
  DELETE FROM auth.users u USING public.user_roles r
   WHERE r.user_id = u.id AND r.school_number = v_school
     AND NOT (r.role = 'admin' AND lower(u.email) IN (SELECT lower(btrim(k)) FROM unnest(v_keep_admins) k));
  -- Logins of iPads without a role belong to no school and reach nothing.
  DELETE FROM auth.users u
   WHERE lower(u.email) LIKE '%@schulasset.local' AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id);

  -- Published versions are protected by a trigger. It is off only here; an error switches it on again, too.
  IF cardinality(v_delete_versions) > 0 THEN
    ALTER TABLE public.contract_versions DISABLE TRIGGER guard_contract_version;
    DELETE FROM public.contract_versions WHERE school_number = v_school AND id = ANY (v_delete_versions);
    ALTER TABLE public.contract_versions ENABLE TRIGGER guard_contract_version;
  END IF;
END $$;

-- What is left. "contracts protected" must be true.
SELECT s.school_number, s.name,
       (SELECT count(*) FROM public.pupils p       WHERE p.school_number = s.school_number) AS pupils,
       (SELECT count(*) FROM public.staff p        WHERE p.school_number = s.school_number) AS staff,
       (SELECT count(*) FROM public.ipads p        WHERE p.school_number = s.school_number) AS ipads,
       (SELECT count(*) FROM public.ipad_history p WHERE p.school_number = s.school_number) AS history,
       (SELECT string_agg(u.email, ', ' ORDER BY u.email) FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
         WHERE r.school_number = s.school_number) AS logins,
       (SELECT string_agg(c.id, ', ' ORDER BY c.id) FROM public.contract_versions c WHERE c.school_number = s.school_number) AS versions,
       (SELECT tgenabled = 'O' FROM pg_trigger WHERE tgrelid = 'public.contract_versions'::regclass AND tgname = 'guard_contract_version') AS "contracts protected"
  FROM public.schools s ORDER BY 1;
TASK-3-PART-2-END */

-- ======================================================================
-- TASK 4 — set back the date of a decommissioned TEST iPad (to test the deletion of old iPads)
-- ======================================================================
-- Only for serial numbers that start with ZZ. First set the iPad to "Ausgemustert" in the app.
-- The date must be longer ago than the retention time of the school (Verwaltung → Schule).
/* TASK-4-START
DO $$
DECLARE
  v_serial text := 'ZZ…';           -- serial number of the test iPad
  v_date   date := '2020-07-31';    -- decommissioned since
  v_count  integer;
BEGIN
  IF v_date >= current_date THEN
    RAISE EXCEPTION 'Nothing changed: the date must be in the past';
  END IF;
  UPDATE public.ipads SET decommissioned_since = v_date
   WHERE serial_number = upper(btrim(v_serial)) AND serial_number LIKE 'ZZ%' AND status = 'decommissioned';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'Nothing changed: % decommissioned iPads found with the serial number % (it must start with ZZ)', v_count, v_serial;
  END IF;
END $$;
SELECT serial_number, status, decommissioned_since FROM public.ipads
 WHERE serial_number LIKE 'ZZ%' AND status = 'decommissioned' ORDER BY 3, 1;
TASK-4-END */
