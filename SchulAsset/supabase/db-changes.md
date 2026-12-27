# Manual database changes (log)

Every SQL statement or setting we change by hand in Supabase (SQL Editor, Auth settings, etc.) is logged here, newest at the bottom.

**What for:** the history, with the reasons. How the database looks today is in `supabase/schema.sql`; the SQL of the larger changes is in `supabase/changes/` (do not run it again).

**Rule:** a change is finished when `schema.sql` contains it and `check-schema.sql` says OK on the live database (steps in `CLAUDE.md`). Then add an entry below (date, what, why, the SQL).

---

## 2026-11-11 — service_role may write to user_roles

**Why:** the Edge Function `create-ipad-account` failed with `permission denied for table user_roles` when saving the student role.

```sql
GRANT SELECT, INSERT, UPDATE ON public.user_roles TO service_role;
```

## 2026-11-13 — admins may insert iPads; serial numbers unique case-insensitively

**Why:** OpenSpec change `add-individual-ipads` (admin "+ Neues iPad"). `ipads` had no INSERT grant or policy. A unique constraint on `serial_number` (`ipads_serial_number_key`) already existed; the extra index makes it case-insensitive.

```sql
GRANT INSERT ON public.ipads TO authenticated;

CREATE POLICY admin_insert_ipads ON public.ipads
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE UNIQUE INDEX IF NOT EXISTS ipads_serial_number_unique
  ON public.ipads (upper(serial_number));
```

Existing constraints on `ipads` (for the schema export): `ipads_pkey`, `ipads_serial_number_key UNIQUE (serial_number)`, `only_one_assignment` CHECK, FKs `ipads_assigned_pupil_id_fkey` / `ipads_assigned_staff_id_fkey` (ON DELETE SET NULL). No CHECK constraints on `ipad_type` / `storage_capacity`.

## 2026-11-13 — staff Kürzel unique case-insensitively

**Why:** OpenSpec change `import-pupils-staff-csv`. A Kürzel identifies a teacher and must be unique. `staff_kuerzel_key UNIQUE (kuerzel)` already existed but is case-sensitive (`bei` and `BEI` would both be allowed), while the import and the forms treat them as the same.

```sql
CREATE UNIQUE INDEX IF NOT EXISTS staff_kuerzel_upper_unique
  ON public.staff (upper(kuerzel));
```

Existing indexes on `staff` (for the schema export): `staff_pkey (id)`, `staff_kuerzel_key (kuerzel)`.

## 2026-11-13 — pupil address is optional

**Why:** OpenSpec change `import-pupils-staff-csv`. `pupils.address` was NOT NULL, but the forms ("Adresse (optional)"), the lists (`address ?? '—'`) and the CSV import treat the address as optional; saving a pupil without an address failed with `null value in column "address" … violates not-null constraint`. Decision: the address is a convenience, not a requirement. (The Leihvertrag PDF leaves the address field blank for such pupils.)

```sql
ALTER TABLE public.pupils ALTER COLUMN address DROP NOT NULL;
```

## 2026-11-14 — teacher role: two lookup functions

**Why:** OpenSpec change `add-teacher-lookup`. Teachers and repair people look up ONE iPad by exact serial number (owner's name first, details after a click). The role `teacher` gets **no policy on any table**; it can only call two functions. `user_roles.role` is plain `text` without a CHECK constraint, so the new value `teacher` needed no change (`ipads.id` is `uuid`; policy "Users can read their own role" `SELECT (user_id = auth.uid())` lets every role read its own row).

**SQL:** `supabase/changes/2026-11-14-1-teacher-lookup.sql` (PART 1) — `lookup_ipad(p_serial text)` and `lookup_ipad_details(p_ipad_id uuid)`; both `SECURITY DEFINER`, `SET search_path = public`, refuse everybody except roles `teacher` / `admin`; `REVOKE ALL … FROM PUBLIC, anon`, `GRANT EXECUTE … TO authenticated`. The details never contain signature images, IP addresses or portal password data.

**Tested (PART 3 of the SQL file, run in a rolled-back transaction):** teacher → step 1 works (also lower case), partial serial → null, `ipads` / `pupils` not readable directly (0 rows), step 2 returns the details; student → `not allowed`; anon → `permission denied for function`.

**How to create a teacher account** (same as for admins, by hand):
1. Studio → Authentication → Users → Add user → Create new user: e-mail + password, tick "Auto Confirm User".
2. SQL Editor:
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'teacher' FROM auth.users WHERE email = 'teacher@example.com'
ON CONFLICT (user_id) DO UPDATE SET role = 'teacher';
```
`user_roles.user_id` is unique, so one role per user. Remove the account's role (or delete the user) to take access away.

**Rollback:** `DROP FUNCTION public.lookup_ipad(text); DROP FUNCTION public.lookup_ipad_details(uuid);`

## 2026-11-14 — logins for teachers and admins: link columns on `staff` + Edge Function

**Why:** OpenSpec change `add-teacher-admin-accounts`. Admins create `teacher` and `admin` logins from the admin area ("+ Neue Lehrkraft" with e-mail, "Zugang einrichten", "+ Neuer Admin", optional `email` column of the Lehrkräfte CSV). A login can only be created with the service role, so it goes through an Edge Function.

**SQL:** `supabase/changes/2026-11-14-2-staff-accounts.sql` (PART 1) — `staff.user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL` (the login of this Lehrkraft; cleared automatically when the login is deleted), `staff.login_email text` (only for display), and `GRANT SELECT, UPDATE ON public.staff TO service_role`. Rollback: `ALTER TABLE public.staff DROP COLUMN user_id, DROP COLUMN login_email;`

**Edge Function `create-staff-account`** (`supabase/functions/create-staff-account/index.ts`): the name must be exactly this (the app calls it by name). Deployed by hand: Studio → Edge Functions → create `create-staff-account` → paste the file → Deploy. Redeploy after every change of the file. Rules: admin callers only (403 otherwise); roles `teacher` / `admin`; 1–50 entries per call with one result each; an already registered e-mail is refused and the account is never changed; `@schulasset.local` is refused; a failing step after the user was created deletes the user again; passwords (12 characters, no look-alikes) come from `crypto.getRandomValues`, are returned once, never stored.

**Tested (2026-11-14):** one teacher; the same e-mail again → refused, account unchanged; `@schulasset.local`, invalid e-mail and unknown role → refused; new admin created; called as a teacher → 403 `Forbidden`; screens and CSV (rows with/without e-mail, duplicate and invalid e-mail, existing Kürzel, already registered e-mail → Lehrkraft saved without access).

**Removing access:** delete the user in Studio → Authentication → Users (the `user_roles` row goes with it, `staff.user_id` becomes empty), or delete only the `user_roles` row to keep the login but remove the role.

## 2026-11-16 — active status for pupils and staff

**Why:** OpenSpec change `add-active-status`. People who left the school are marked inactive (hidden from the default lists and the assign picker). `inactive_since` is the date since when — the start of the idle period for the later "export + delete old data" feature. The two CHECK constraints keep both columns consistent: inactive ⇔ date set. No new policy needed (admin UPDATE on both tables exists). Existing rows become active with an empty date.

```sql
ALTER TABLE public.pupils
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN inactive_since date,
  ADD CONSTRAINT pupils_active_date_check
    CHECK ((is_active AND inactive_since IS NULL) OR (NOT is_active AND inactive_since IS NOT NULL));

ALTER TABLE public.staff
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN inactive_since date,
  ADD CONSTRAINT staff_active_date_check
    CHECK ((is_active AND inactive_since IS NULL) OR (NOT is_active AND inactive_since IS NOT NULL));
```

**Check afterwards:**
```sql
SELECT count(*) FILTER (WHERE is_active) AS active, count(*) FILTER (WHERE NOT is_active) AS inactive FROM public.pupils;
-- must be refused (constraint):
-- UPDATE public.pupils SET is_active = false WHERE id = (SELECT id FROM public.pupils LIMIT 1);
```

**Rollback:**
```sql
ALTER TABLE public.pupils DROP COLUMN is_active, DROP COLUMN inactive_since;
ALTER TABLE public.staff  DROP COLUMN is_active, DROP COLUMN inactive_since;
```

## 2026-11-16 — lookup functions refuse locked logins

**Why:** OpenSpec change `manage-logins`. A locked (banned) login can no longer sign in, but a session that is already open keeps working until its token expires (default 1 hour; confirmed by a test). For teachers, the only access is the two lookup functions, so they now also refuse a caller whose `auth.users.banned_until` lies in the future.

**SQL:** `supabase/changes/2026-11-14-1-teacher-lookup.sql` PART 1 — the role check in `lookup_ipad` and `lookup_ipad_details` now joins `auth.users` and requires `banned_until IS NULL OR banned_until <= now()`. Re-run PART 1 (it is `CREATE OR REPLACE`; the REVOKE/GRANT lines are repeated harmlessly). Test D at the end of the file checks a locked teacher.

**Rollback:** re-run the previous version of PART 1 from git history (`git show cfc82c0:SchulAsset/supabase/changes/2026-11-14-1-teacher-lookup.sql`).

**Also:** the Edge Functions `create-ipad-account`, `create-staff-account` and `manage-staff-account` now answer 403 to a locked admin (code only; redeploy them).

## 2026-11-16 — Edge Function `manage-staff-account` (no SQL)

**Why:** OpenSpec change `manage-logins`. Lists, locks, unlocks, deletes and sets new passwords for teacher and admin logins (admin callers only).

**Deploy:** Studio → Edge Functions → `manage-staff-account` (exactly this name; the app calls it by name) → paste `supabase/functions/manage-staff-account/index.ts` → Deploy. Redeploy after every change. No new secrets, no database change: a lock is a Supabase Auth ban; `user_roles` and `staff.user_id` clear when a user is deleted (the function clears `staff.login_email` first). The functions `create-ipad-account` and `create-staff-account` were redeployed on the same day (they now answer 403 to a locked admin).

**Rules (server side):** only logins with the role `teacher` or `admin`, never `@schulasset.local`; your own login cannot be locked or deleted; the last active admin cannot be locked or deleted; 1–50 ids per call.

**Tested (2026-11-16):** all actions from the Lehrkraft page, the Lehrkräfte list (sorting, batch), the Admins page, "nicht aktiv" locking by hand and by CSV, lock of a teacher with an open session (refused by the lookup functions).

## 2026-12-26 — generated passwords are marked "must change" (Edge Functions only, no SQL)

**Why:** OpenSpec change `change-own-password`. New logins and passwords set by an admin get `user_metadata.must_change_password = true`; the app then asks for an own password at the next sign-in and removes the mark.

**Deploy:** Studio → Edge Functions → `create-staff-account` and `manage-staff-account`: replace the code with `supabase/functions/<name>/index.ts` → Deploy. The app also works with the old versions; the change is then only not forced.

**Rollback:** redeploy the previous files (`git show f23a516:SchulAsset/supabase/functions/<name>/index.ts`). A mark that is left over does no harm.

## 2026-12-26 — Auth setting: URL Configuration (no SQL)

**Why:** the link in the "Passwort vergessen?" e-mail led to `http://localhost:3000` (Supabase's default), because our address was not allowed.

**Setting:** Studio → Authentication → URL Configuration: Site URL `https://barretina-software.de/SchulAsset/login.html`; Redirect URLs `https://barretina-software.de/SchulAsset/**`. When the app moves to the school's hosting, change both to the new address.

**Rollback:** Site URL back to `http://localhost:3000`, remove the redirect URL (the reset link then no longer works).

## 2026-12-26 — pupil's name and address stored with each signed Leihvertrag

**Why:** OpenSpec change `version-leihvertrag`. The signed PDF is generated from the stored record. Without the name, an old contract was filled with the name of the pupil who has the iPad now. Existing rows keep empty columns. No new policy: a portal login may already insert its own row.

```sql
ALTER TABLE public.terms_acceptance
  ADD COLUMN pupil_first_name text,
  ADD COLUMN pupil_last_name  text,
  ADD COLUMN pupil_address    text;
```

**Check afterwards** (must list three rows):
```sql
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'terms_acceptance' AND column_name LIKE 'pupil_%';
```

**Rollback** (deletes the stored names):
```sql
ALTER TABLE public.terms_acceptance DROP COLUMN pupil_first_name, DROP COLUMN pupil_last_name, DROP COLUMN pupil_address;
```

## 2026-12-27 — person and guardian stored with each damage and loss report

**Why:** OpenSpec change `store-report-person`. Without these columns the PDF of an old report was filled with the pupil who has the iPad now and the guardian of the latest Leihvertrag. Existing rows keep empty columns. No new policy: a portal login may already insert its own reports. Run it BEFORE the new pages are published, otherwise filing a report fails.

```sql
ALTER TABLE public.schadenmeldung
  ADD COLUMN person_first_name text,
  ADD COLUMN person_last_name  text,
  ADD COLUMN erz_first_name    text,
  ADD COLUMN erz_last_name     text,
  ADD COLUMN erz_address       text;

ALTER TABLE public.verlustmeldung
  ADD COLUMN person_first_name text,
  ADD COLUMN person_last_name  text,
  ADD COLUMN erz_first_name    text,
  ADD COLUMN erz_last_name     text,
  ADD COLUMN erz_address       text;
```

**Check afterwards** (must list ten rows):
```sql
SELECT table_name, column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name IN ('schadenmeldung', 'verlustmeldung')
  AND (column_name LIKE 'person_%' OR column_name LIKE 'erz_%')
ORDER BY table_name, column_name;
```

**Rollback** (deletes the stored names; first put the previous pages online again):
```sql
ALTER TABLE public.schadenmeldung DROP COLUMN person_first_name, DROP COLUMN person_last_name, DROP COLUMN erz_first_name, DROP COLUMN erz_last_name, DROP COLUMN erz_address;
ALTER TABLE public.verlustmeldung DROP COLUMN person_first_name, DROP COLUMN person_last_name, DROP COLUMN erz_first_name, DROP COLUMN erz_last_name, DROP COLUMN erz_address;
```

## 2026-12-27 — missing accessories and pupil stored with each Rückgabeprotokoll

**Why:** OpenSpec change `leaver-return-desk`. The protocol always said that Schutzhülle, Netzgerät and Netzkabel were returned. `missing_items` holds the parts that were not (`huelle`, `netzgeraet`, `netzkabel`; empty = all returned, NULL = not recorded, protocols before this change). `pupil_id` gives the list "Fehlendes Zubehör" the address. No new policy: admins may already read and write the table. Run it BEFORE the new pages are published, otherwise creating a Rückgabeprotokoll and the page "Pending" fail.

```sql
ALTER TABLE public.rueckgabeprotokoll
  ADD COLUMN pupil_id            uuid REFERENCES public.pupils(id) ON DELETE SET NULL,
  ADD COLUMN missing_items       text[],
  ADD COLUMN missing_resolved_at timestamptz,
  ADD COLUMN missing_resolved_by text;

NOTIFY pgrst, 'reload schema';
```

**Check afterwards** (must list five rows; `id` and `pupil_id` must be `uuid`):
```sql
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'rueckgabeprotokoll'
  AND column_name IN ('id', 'pupil_id', 'missing_items', 'missing_resolved_at', 'missing_resolved_by');
```

**Rollback** (deletes the recorded missing parts; first put the previous pages online again):
```sql
ALTER TABLE public.rueckgabeprotokoll DROP COLUMN pupil_id, DROP COLUMN missing_items, DROP COLUMN missing_resolved_at, DROP COLUMN missing_resolved_by;
```

## 2026-12-27 — portal logins may only do what the portal offers

**Why:** OpenSpec change `restrict-portal-access`. The page hid data and actions that the database allowed: with its own login and hand-written requests, a family could read the previous family's Leihvertrag and protocols, change signed documents, change the assignment of its iPad while reporting a loss, and write history entries under any name.

**SQL:** `supabase/changes/2026-12-27-1-portal-access.sql` (whole file; safe to run again). New rules for all `student_…` policies based on `portal_ipad_id()` (complete login address, iPad assigned to a pupil), only documents of the current assignment, and `guard_portal_…` triggers that protect the content. `TRUNCATE`, `REFERENCES` and `TRIGGER` withdrawn from `anon` and `authenticated`. No column and no stored data changed.

**Check afterwards:** PART 2 of the file, four lines "OK" (seen by Marçal). **Rollback:** PART 3 of the file.

**Good to know**
- The database sets name and time in signatures, reports and history entries of a family. A history entry gets exactly the time of its document, because the admin pages find the document by it.
- A new column in `ipads`, `uebergabeprotokoll` or `rueckgabeprotokoll` is protected automatically. A new field that a family should fill in needs a change in the triggers.
- Edge Functions, the SQL Editor and admins are not limited by the triggers.

**Tested (2026-12-27):** 101 checks in a local copy, the real pages against it (11), and 37 checks on the real database with the test iPad `ZZTESTMY50RMJV` and two test families, including forbidden requests with a family's login.

## 2026-12-27 — Leihvertrag versions in the database

**Why:** OpenSpec change `manage-leihvertrag-in-app`. A new version of the Leihvertrag needed a new folder, an entry in a list and a push. Now it is prepared and published on the admin page "Leihvertrag".

**SQL (in this order):**
1. `supabase/changes/2026-12-27-2-contract-versions.sql` — table `contract_versions` (text, PDF as base64, positions of signature and parent's name), access rules (everybody with a login reads published versions, only admins see the draft and write), trigger `guard_contract_version`: published versions cannot be changed or deleted, by nobody. Check: four lines "OK" (seen by Marçal).
2. Version 2.1_2025 published from the local page; text and PDF have the same SHA-256 fingerprints as the files in `leihvertrag/2.1_2025/` (folder removed afterwards; still in the git history, commit `2e22893`).
3. `supabase/changes/2026-12-27-3-contract-versions-signing.sql` — `guard_portal_terms()` accepts only the current version or one replaced less than 24 hours ago. `portal-access.sql` contains the same function. Check: two lines "OK" (seen by Marçal).

**Tested (2026-12-27):** on the live site with the test iPad `ZZTESTMY50RMJV` (sign, download as family and admin, earlier family from the history, Lehrkräfte page, unknown version refused); PDF opened on an iPhone by Marçal.

**Rollback:** the function without the version check is at the end of the second file. The table can stay. The pages before this change need the folder `leihvertrag/` from the git history.

**Emergency only:** to correct a published version by hand, the trigger has to be switched off in the SQL Editor (command in the first file). Never do this once a family has signed the version.

## 2026-12-27 — every row and login belongs to one school

**Why:** OpenSpec change `separate-schools`. Other schools of the Stadt Marl may use the same database later. With one school nothing changes for anybody.

**SQL (in this order):**
1. `supabase/changes/2026-12-27-4-schools.sql` (whole file) — table `schools` (188876 Martin-Luther-King-Schule Marl), column `school_number` in all 11 tables, rule `own_school` (in addition to the existing rules), triggers `school_fill` (enters the school by itself) and `school_same` (no assignment across schools); Kürzel and contract versions unique per school. Check: six lines "OK" (seen by Marçal).
2. `supabase/changes/2026-11-14-1-teacher-lookup.sql` (PART 1) — both lookup functions limited to the own school. Check: two lines "OK" (seen by Marçal).

**Edge Functions (deployed by Marçal):** `create-ipad-account`, `create-staff-account`, `manage-staff-account` check the caller's school.

**Tested (2026-12-27):** locally with the real structure (`supabase/read-structure.sql` shows it), and 134 checks on the live site with one school and with a made-up second one (999999), which was removed again.

**Adding a school:** task 1 in `supabase/operator-tasks.sql`. Before the first further school joins, the data protection officer has to agree.

**New tables or functions:** a new table needs the column, the triggers and the rule `own_school`; a new `SECURITY DEFINER` function or Edge Function has to check the school itself. `check-schema.sql` reports a table without the rule.

**Rollback:** PART 3 of `schools.sql`, only while there is one school.

## 2026-12-27 — admins need a second sign-in step

**Why:** OpenSpec change `admin-second-step`. A stolen or guessed admin password alone opens nothing any more: admins also enter a 6-digit code from an authenticator app (free plan, any app with TOTP).

**SQL:** `supabase/changes/2026-12-27-5-admin-second-step.sql` — `my_school()` answers an admin only if the login's token has the level `aal2` (password and code). All tables, both lookup functions and the Edge Functions ask it. `schools.sql` contains the same function. Check: three lines "OK" (seen by Marçal).

**Edge Functions (deployed by Marçal):** all three ask `my_school()` with the caller's token (403 without the code); `manage-staff-account` shows who has set up the app and has the action `reset_second_step`.

**Tested (2026-12-27):** locally, and on the live site with made-up admins (removed again): set up, sign in, replace the app, change the password, reset by a colleague, password only reaches nothing, Lehrkraft and family as before.

**Lost phone:**
- Another admin of the school: Verwaltung → Admins → "Zwei-Schritt zurücksetzen". The person then signs in with the password and sets up a new app.
- The only admin: in the SQL Editor (tested on the live database):
  `DELETE FROM auth.mfa_factors WHERE user_id = (SELECT id FROM auth.users WHERE email = '…');`
- Phone stolen: also set a new password or lock the login. Sessions that are already open lose their access at the next renewal (after an hour at most).

**Rollback:** PART 3 of the file; the password alone is enough again.

## 2026-12-27 — each school sets its name, address, logo and legal texts itself

**Why:** OpenSpec change `school-identity-in-database`. The values were in files of the website, so a second school would have needed its own copy.

**SQL:** `supabase/changes/2026-12-27-6-school-identity.sql` — new columns in `schools`, admins may change their own row (never the number), function `school_legal_text()` (the only thing readable without signing in), `terms_acceptance.school_name` keeps the name at signing. Check: four lines "OK" (seen by Marçal).

**Tested (2026-12-27):** locally, and 27 checks on the live site with a made-up second school (999999), removed again. The name saved with a signature was tested locally only.

**Rollback:** PART 3 of the file, after putting the previous pages back. Logo and legal texts are lost, download them before.

## 2026-12-27 — structure exported (no change of the database)

**What:** OpenSpec change `export-database-schema`. The structure was read from the live database with `supabase/read-structure.sql` and written into `supabase/schema.sql`: 395 items, no difference.

**Tested (2026-12-27):** `check-schema.sql` says OK on the live database and in a temporary, empty Supabase project that was built only with `schema.sql`; there also task 1 of `operator-tasks.sql` (first school and admin). The app itself was tested on a local database built from the file, not in that project.

**Not taken over:** the function `rls_auto_enable()` and its event trigger `ensure_rls`. Supabase makes them itself in some projects; `schema.sql` switches on row level security for every table anyway.

**Seen, left as it is:** `anon` and `authenticated` have the right `MAINTAIN` on most tables (given by Supabase, cannot be used through the API); `ipads.portal_password_hash` is not used; `ipads.serial_number` has two unique indexes; `handle_ipad_auth_user()` and `handle_uebergabe_accepted()` have no fixed `search_path`.

## 2026-12-27 — new API keys in the Edge Functions, old keys switched off (no SQL)

**Why:** OpenSpec change `new-api-keys`. Supabase ends the keys `anon` and `service_role` in early 2027. The three functions now read `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS` (key named `default`).

**Done:** all three functions deployed; then Studio → Project Settings → API Keys → "View legacy API keys" → "Disable JWT-based API keys".

**Tested on the live project:** creating and managing logins with made-up accounts, before and after switching off (37 checks).

**Rollback:** enable the old keys on the same page; only then deploy the previous functions (`git show 2436ecd:SchulAsset/supabase/functions/<name>/index.ts`).

## 2026-12-27 — Auth setting: own mail server (no SQL)

**Why:** without it Supabase sends e-mails only to members of the project's team, 2 per hour, so "Passwort vergessen?" did not reach colleagues.

**Setting:** Studio → Authentication → SMTP Settings → "Enable custom SMTP": mailbox only for SchulAsset, sender name `SchulAsset`. One sender for all schools of the project; use a neutral mailbox when a second school joins. Address and password are only in Supabase.

**Tested:** e-mail arrives with the new sender, link opens the page for the new password (own admin login). The text of the e-mail is still Supabase's English standard text. Still to test: a colleague outside the Supabase team.

**Rollback:** switch "Enable custom SMTP" off.

## 2026-12-27 — small clean-up

**Why:** OpenSpec change `small-cleanups`; leftovers found by the export of the structure (see "Seen, left as it is" above).

**SQL:** `supabase/changes/2026-12-27-7-small-cleanups.sql`: column `ipads.portal_password_hash` and the second unique rule on the serial number removed (the index that ignores upper and lower case stays), fixed `search_path` for `handle_ipad_auth_user()` and `handle_uebergabe_accepted()`, rights nobody needs taken away.

**Tested (2026-12-27):** on a local copy of the structure, with rollback; on the live database `check-schema.sql` says OK in every line (370 items).

**Rollback:** at the end of the SQL file.

## 2026-12-27 — longer portal passwords, German e-mail text (no SQL)

**Why:** OpenSpec change `small-cleanups`.

**Done:** Edge Function `create-ipad-account` deployed: new passwords like `Blau-Hund-4827`, made with the secure random generator; existing passwords stay valid. Studio → Authentication → Emails → Templates → Reset Password: German text and subject from `supabase/email-reset-password.html`.

**Tested on the live project:** new password for a test iPad and sign-in with it; e-mail arrives in German and its button opens the page for the new password (own admin login).

**Rollback:** deploy the previous function (`git show a9fdfd7:SchulAsset/supabase/functions/create-ipad-account/index.ts`); in Studio, reset the template to the standard text.

## 2026-12-27 — documents linked to the pupil, deletion of former pupils

**Why:** OpenSpec change `delete-former-pupils`. Documents and history belonged to a pupil only through the name; data of former pupils could not be deleted.

**SQL:** `supabase/changes/2026-12-27-8-delete-former-pupils.sql`: `schools.retention_years` (default 5); `pupil_id` in `terms_acceptance`, `uebergabeprotokoll`, `schadenmeldung`, `verlustmeldung` and `ipad_history`, filled in by the trigger `fill_pupil`; older rows linked where the name fits exactly one pupil; function `delete_former_pupils()`, the only way to delete a pupil and the only exception to "history is never changed".

**Tested (2026-12-27):** 34 checks on a local copy of the structure, with rollback; on the live database `check-schema.sql` says OK in every line (402 items). On the live website one former test pupil was backed up and deleted; the history of the iPad shows "gelöschte Person".

**Rollback:** at the end of the SQL file; publish the earlier website first. Deleted pupils do not come back.

## 2026-12-27 — former Lehrkräfte and decommissioned iPads can be deleted after the retention period

**Why:** OpenSpec change `delete-old-staff-and-ipads`. Same rule as for former pupils: only by hand, only after `schools.retention_years`, with a backup before.

- `ipads.decommissioned_since`, set by the trigger `note_decommissioned`; pages cannot choose the date
- `staff_id` on `ipad_history`, `schadenmeldung` and `verlustmeldung`, filled in by the trigger `fill_staff`; older rows linked where possible
- functions `delete_former_staff`, `ipad_has_people`, `old_ipads`, `delete_old_ipads`; an iPad only when nobody who had it is stored any more

SQL: `supabase/changes/2026-12-27-9-delete-old-staff-and-ipads.sql` (with the way back at the end). `check-schema.sql` afterwards: every line OK.

**Tested (2026-12-27):** 36 checks on a local copy of the structure, with rollback; `check-schema.sql` OK on the live database. On the live website one ZZ Lehrkraft (without login) and one ZZ iPad (never assigned) were backed up and deleted. Not yet tried live: an iPad with a portal login.
