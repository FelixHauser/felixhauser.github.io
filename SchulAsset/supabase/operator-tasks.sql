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
