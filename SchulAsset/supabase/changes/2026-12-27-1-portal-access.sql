-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- portal-access.sql — what a family's login may read and write (OpenSpec change `restrict-portal-access`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run.
--   PART 1 makes the changes (all or nothing), PART 2 shows the check as the result.
--   PART 3 (rollback) is commented out, so it does not run by accident.
-- Running it again is safe. No column and no stored data is changed.
-- Logged in supabase/db-changes.md.
-- Needs the table contract_versions (contract-versions.sql) since the change `manage-leihvertrag-in-app`.
--
-- Why: the browser talks directly to the database. What the portal page hides is only protected
-- if these rules protect it. Policies choose the ROWS, the triggers protect the CONTENT.

-- ======================================================================
-- PART 1 — rules
-- ======================================================================
BEGIN;

-- The rules compare exact times. Stop before changing anything if a column has another type.
DO $$
DECLARE
  v_wrong text;
BEGIN
  SELECT string_agg(e.t || '.' || e.c || ' is ' || COALESCE(i.data_type, 'missing'), ', ') INTO v_wrong
    FROM (VALUES ('ipads','assigned_date'), ('terms_acceptance','accepted_at'), ('terms_acceptance','invalidated_at'),
                 ('uebergabeprotokoll','created_at'), ('uebergabeprotokoll','accepted_at'),
                 ('rueckgabeprotokoll','created_at'), ('rueckgabeprotokoll','accepted_at'),
                 ('schadenmeldung','filed_at'), ('verlustmeldung','filed_at'), ('ipad_history','changed_at')) AS e(t, c)
    LEFT JOIN information_schema.columns i
      ON i.table_schema = 'public' AND i.table_name = e.t AND i.column_name = e.c
   WHERE i.data_type IS DISTINCT FROM 'timestamp with time zone';
  IF v_wrong IS NOT NULL THEN
    RAISE EXCEPTION 'Nothing was changed. Unexpected column type: %', v_wrong;
  END IF;
END $$;

-- ── Helpers ───────────────────────────────────────────────────────

-- The iPad of the portal login that asks, or NULL. The complete address must match, and the iPad
-- must be assigned to a pupil. No parameter, so nobody can ask about another iPad.
CREATE OR REPLACE FUNCTION public.portal_ipad_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT i.id FROM public.ipads i
   WHERE upper(i.serial_number) || '@SCHULASSET.LOCAL' = upper(auth.email())
     AND i.assigned_pupil_id IS NOT NULL
$$;

-- Start of the current assignment of that iPad. Older documents belong to earlier families.
CREATE OR REPLACE FUNCTION public.portal_assigned_since()
RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT i.assigned_date FROM public.ipads i WHERE i.id = public.portal_ipad_id()
$$;

-- Name of the pupil who has that iPad; the serial number if the name is incomplete (as in portal.js).
CREATE OR REPLACE FUNCTION public.portal_pupil_name()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT COALESCE(NULLIF(p.first_name, '') || ' ' || NULLIF(p.last_name, ''), upper(i.serial_number))
    FROM public.ipads i JOIN public.pupils p ON p.id = i.assigned_pupil_id
   WHERE i.id = public.portal_ipad_id()
$$;

-- Time of the newest document of this assignment that belongs to a history entry, or NULL.
CREATE OR REPLACE FUNCTION public.portal_document_time(p_event text, p_status text)
RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_event = 'terms_accepted' THEN
      (SELECT max(d.accepted_at) FROM public.terms_acceptance d
        WHERE d.ipad_id = public.portal_ipad_id() AND d.invalidated_at IS NULL
          AND d.accepted_at >= public.portal_assigned_since())
    WHEN p_event = 'status_change' AND p_status = 'in_use' THEN
      (SELECT max(d.accepted_at) FROM public.uebergabeprotokoll d
        WHERE d.ipad_id = public.portal_ipad_id() AND d.created_at >= public.portal_assigned_since())
    WHEN p_event = 'returned' THEN
      (SELECT max(d.accepted_at) FROM public.rueckgabeprotokoll d
        WHERE d.ipad_id = public.portal_ipad_id() AND d.created_at >= public.portal_assigned_since())
    WHEN p_event = 'schadenmeldung' THEN
      (SELECT max(d.filed_at) FROM public.schadenmeldung d
        WHERE d.ipad_id = public.portal_ipad_id() AND d.filed_at >= public.portal_assigned_since())
    WHEN p_event = 'verlustmeldung' OR (p_event = 'status_change' AND p_status = 'lost') THEN
      (SELECT max(d.filed_at) FROM public.verlustmeldung d
        WHERE d.ipad_id = public.portal_ipad_id() AND d.filed_at >= public.portal_assigned_since())
  END
$$;

-- Is there already a history entry of this kind for this document?
CREATE OR REPLACE FUNCTION public.portal_history_exists(p_event text, p_time timestamptz)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.ipad_history h
                  WHERE h.ipad_id = public.portal_ipad_id() AND h.event_type = p_event AND h.changed_at = p_time)
$$;

-- True for a request from the browser by somebody who is not an admin.
-- NOT "security definer": inside the existing trigger handle_uebergabe_accepted() (which runs as
-- its owner) and for Edge Functions and the SQL Editor, current_user is another role → false.
CREATE OR REPLACE FUNCTION public.is_portal_request()
RETURNS boolean
LANGUAGE plpgsql STABLE SET search_path = ''
AS $$
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin');
END $$;

-- ── Triggers: the content ─────────────────────────────────────────
-- Times are cut to milliseconds, as the browser sends them.

-- iPad: a family may only change the status (which status: see the policy below).
CREATE OR REPLACE FUNCTION public.guard_portal_ipad()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF public.is_portal_request()
     AND (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'Only the status may be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- Übergabe- and Rückgabeprotokoll: a family signs once and changes nothing else.
CREATE OR REPLACE FUNCTION public.guard_portal_protocol()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_portal_request() THEN
    RETURN NEW;
  END IF;
  IF OLD.accepted_at IS NOT NULL OR OLD.signature_url IS NOT NULL THEN
    RAISE EXCEPTION 'This protocol is already signed' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(NEW.signature_url, '') = '' THEN
    RAISE EXCEPTION 'A signature is required' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['accepted_at', 'accepted_by', 'signature_url'])
     IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['accepted_at', 'accepted_by', 'signature_url']) THEN
    RAISE EXCEPTION 'A protocol can only be signed, not changed' USING ERRCODE = '42501';
  END IF;
  NEW.accepted_at := date_trunc('milliseconds', now());
  NEW.accepted_by := public.portal_pupil_name();
  RETURN NEW;
END $$;

-- Leihvertrag: once per assignment, with the pupil's data from the database.
CREATE OR REPLACE FUNCTION public.guard_portal_terms()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_portal_request() THEN
    RETURN NEW;
  END IF;
  IF COALESCE(NEW.signature_url, '') = '' THEN
    RAISE EXCEPTION 'A signature is required' USING ERRCODE = '42501';
  END IF;
  -- Two requests at the same moment: the second one waits here and then sees the first.
  PERFORM pg_advisory_xact_lock(hashtext('portal_terms'), hashtext(NEW.ipad_id::text));
  IF public.portal_document_time('terms_accepted', NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'The Leihvertrag is already signed' USING ERRCODE = '42501';
  END IF;
  -- Only the current version, or one that was replaced less than 24 hours ago (the family may have
  -- had it open while the new one was published).
  IF NOT EXISTS (SELECT 1 FROM public.contract_versions v
                  WHERE v.id = NEW.terms_version AND v.published_at IS NOT NULL
                    AND NOT EXISTS (SELECT 1 FROM public.contract_versions n
                                     WHERE n.published_at > v.published_at
                                       AND n.published_at <= now() - interval '24 hours')) THEN
    RAISE EXCEPTION 'This version of the Leihvertrag is not valid' USING ERRCODE = '42501';
  END IF;
  NEW.accepted_at    := date_trunc('milliseconds', now());
  NEW.invalidated_at := NULL;
  NEW.pupil_first_name := NULL;
  NEW.pupil_last_name  := NULL;
  NEW.pupil_address    := NULL;
  SELECT p.first_name, p.last_name, p.address
    INTO NEW.pupil_first_name, NEW.pupil_last_name, NEW.pupil_address
    FROM public.pupils p JOIN public.ipads i ON i.assigned_pupil_id = p.id
   WHERE i.id = NEW.ipad_id;
  RETURN NEW;
END $$;

-- Damage and loss reports: the right people and time, always pending.
CREATE OR REPLACE FUNCTION public.guard_portal_report()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_portal_request() THEN
    RETURN NEW;
  END IF;
  NEW.filed_by    := public.portal_pupil_name();
  NEW.filed_at    := date_trunc('milliseconds', now());
  NEW.resolved_at := NULL;
  NEW.pdf_url     := NULL;
  SELECT p.first_name, p.last_name
    INTO NEW.person_first_name, NEW.person_last_name
    FROM public.pupils p JOIN public.ipads i ON i.assigned_pupil_id = p.id
   WHERE i.id = NEW.ipad_id;
  -- Guardian from the valid Leihvertrag (the policy shows only the one of this assignment);
  -- empty if the family has not signed yet.
  SELECT t.erz_first_name, t.erz_last_name, t.erz_address
    INTO NEW.erz_first_name, NEW.erz_last_name, NEW.erz_address
    FROM public.terms_acceptance t
   WHERE t.ipad_id = NEW.ipad_id
   ORDER BY t.accepted_at DESC LIMIT 1;
  RETURN NEW;
END $$;

-- History: only with a matching document, and with exactly its time. The iPad page in the admin
-- area finds the document of an entry by this time (views/ipad-detail.js).
CREATE OR REPLACE FUNCTION public.guard_portal_history()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_time timestamptz;
BEGIN
  IF NOT public.is_portal_request() THEN
    RETURN NEW;
  END IF;
  v_time := public.portal_document_time(NEW.event_type, NEW.status);
  IF v_time IS NULL THEN
    RAISE EXCEPTION 'No matching document for this history entry' USING ERRCODE = '42501';
  END IF;
  -- 23505 = duplicate: addHistory() in follow-up-writes.js understands it as "already saved".
  IF public.portal_history_exists(NEW.event_type, v_time) THEN
    RAISE EXCEPTION 'This history entry already exists' USING ERRCODE = '23505';
  END IF;
  NEW.changed_at  := v_time;
  NEW.changed_by  := public.portal_pupil_name();
  NEW.assigned_to := public.portal_pupil_name();
  SELECT i.status INTO NEW.status FROM public.ipads i WHERE i.id = NEW.ipad_id;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_portal_ipad     ON public.ipads;
DROP TRIGGER IF EXISTS guard_portal_protocol ON public.uebergabeprotokoll;
DROP TRIGGER IF EXISTS guard_portal_protocol ON public.rueckgabeprotokoll;
DROP TRIGGER IF EXISTS guard_portal_terms    ON public.terms_acceptance;
DROP TRIGGER IF EXISTS guard_portal_report   ON public.schadenmeldung;
DROP TRIGGER IF EXISTS guard_portal_report   ON public.verlustmeldung;
DROP TRIGGER IF EXISTS guard_portal_history  ON public.ipad_history;

CREATE TRIGGER guard_portal_ipad     BEFORE UPDATE ON public.ipads              FOR EACH ROW EXECUTE FUNCTION public.guard_portal_ipad();
CREATE TRIGGER guard_portal_protocol BEFORE UPDATE ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.guard_portal_protocol();
CREATE TRIGGER guard_portal_protocol BEFORE UPDATE ON public.rueckgabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.guard_portal_protocol();
CREATE TRIGGER guard_portal_terms    BEFORE INSERT ON public.terms_acceptance   FOR EACH ROW EXECUTE FUNCTION public.guard_portal_terms();
CREATE TRIGGER guard_portal_report   BEFORE INSERT ON public.schadenmeldung     FOR EACH ROW EXECUTE FUNCTION public.guard_portal_report();
CREATE TRIGGER guard_portal_report   BEFORE INSERT ON public.verlustmeldung     FOR EACH ROW EXECUTE FUNCTION public.guard_portal_report();
CREATE TRIGGER guard_portal_history  BEFORE INSERT ON public.ipad_history       FOR EACH ROW EXECUTE FUNCTION public.guard_portal_history();

-- ── Policies: the rows ────────────────────────────────────────────
-- "(SELECT f())" lets Postgres call the function once per request instead of once per row.

DROP POLICY IF EXISTS student_read_own_ipad     ON public.ipads;
DROP POLICY IF EXISTS student_update_own_status ON public.ipads;
CREATE POLICY student_read_own_ipad ON public.ipads FOR SELECT TO authenticated
  USING (id = (SELECT public.portal_ipad_id()));
-- "lost" is allowed as the old status too, because the portal repeats a step whose answer got lost.
CREATE POLICY student_update_own_status ON public.ipads FOR UPDATE TO authenticated
  USING (id = (SELECT public.portal_ipad_id()) AND status IN ('in_use', 'lost'))
  WITH CHECK (id = (SELECT public.portal_ipad_id()) AND status = 'lost');

DROP POLICY IF EXISTS student_read_own_pupil ON public.pupils;
CREATE POLICY student_read_own_pupil ON public.pupils FOR SELECT TO authenticated
  USING (id = (SELECT i.assigned_pupil_id FROM public.ipads i WHERE i.id = public.portal_ipad_id()));

DROP POLICY IF EXISTS student_terms        ON public.terms_acceptance;   -- was: read, insert, change, delete
DROP POLICY IF EXISTS student_terms_select ON public.terms_acceptance;
DROP POLICY IF EXISTS student_terms_insert ON public.terms_acceptance;
CREATE POLICY student_terms_select ON public.terms_acceptance FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND invalidated_at IS NULL
         AND accepted_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_terms_insert ON public.terms_acceptance FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));

DROP POLICY IF EXISTS student_uebergabe_select ON public.uebergabeprotokoll;
DROP POLICY IF EXISTS student_uebergabe_accept ON public.uebergabeprotokoll;
CREATE POLICY student_uebergabe_select ON public.uebergabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_uebergabe_accept ON public.uebergabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));

DROP POLICY IF EXISTS student_rueckgabe_select ON public.rueckgabeprotokoll;
DROP POLICY IF EXISTS student_rueckgabe_accept ON public.rueckgabeprotokoll;
CREATE POLICY student_rueckgabe_select ON public.rueckgabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_rueckgabe_accept ON public.rueckgabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));

DROP POLICY IF EXISTS student_schaden ON public.schadenmeldung;
CREATE POLICY student_schaden ON public.schadenmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));

DROP POLICY IF EXISTS student_verlust ON public.verlustmeldung;
CREATE POLICY student_verlust ON public.verlustmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));

DROP POLICY IF EXISTS student_history_insert ON public.ipad_history;
CREATE POLICY student_history_insert ON public.ipad_history FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));

-- ── Rights ────────────────────────────────────────────────────────

REVOKE ALL ON FUNCTION public.portal_ipad_id(), public.portal_assigned_since(), public.portal_pupil_name(),
  public.portal_document_time(text, text), public.portal_history_exists(text, timestamptz), public.is_portal_request(),
  public.guard_portal_ipad(), public.guard_portal_protocol(), public.guard_portal_terms(),
  public.guard_portal_report(), public.guard_portal_history()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.portal_ipad_id(), public.portal_assigned_since(), public.portal_pupil_name(),
  public.portal_document_time(text, text), public.portal_history_exists(text, timestamptz), public.is_portal_request()
  TO authenticated, service_role;

-- Not used by the app and not reachable through the API. TRUNCATE would ignore all row rules.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON
  public.ipads, public.pupils, public.staff, public.user_roles, public.ipad_history, public.terms_acceptance,
  public.uebergabeprotokoll, public.rueckgabeprotokoll, public.schadenmeldung, public.verlustmeldung
  FROM anon, authenticated;

COMMIT;

-- ======================================================================
-- PART 2 — check (reads only). Every line must say OK.
-- ======================================================================
SELECT 'triggers' AS "check", CASE WHEN count(*) = 7 THEN 'OK' ELSE 'WRONG: ' || count(*) || ' of 7' END AS result
  FROM pg_trigger WHERE tgname LIKE 'guard_portal_%' AND NOT tgisinternal AND tgenabled = 'O'
UNION ALL
SELECT 'family rules', CASE WHEN count(*) = 12 AND bool_and(COALESCE(qual, with_check) LIKE '%portal_ipad_id%') THEN 'OK'
                            ELSE 'WRONG: ' || string_agg(policyname, ', ') END
  FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE 'student_%'
UNION ALL
SELECT 'no other new rules', CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG: ' || string_agg(policyname, ', ') END
  FROM pg_policies WHERE schemaname = 'public' AND policyname NOT LIKE 'student_%'
   AND COALESCE(qual, with_check) NOT LIKE '%admin%' AND policyname NOT IN ('Users can read their own role', 'read_published_contracts', 'own_school', 'read_own_school')
UNION ALL
SELECT 'unused rights withdrawn', CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG: ' || count(*) END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated')
   AND privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER');

-- ======================================================================
-- PART 3 — ROLLBACK to the rules of 2026-12-27. Only if something does not work:
-- copy the lines between the two markers and run them alone.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
DROP TRIGGER IF EXISTS guard_portal_ipad     ON public.ipads;
DROP TRIGGER IF EXISTS guard_portal_protocol ON public.uebergabeprotokoll;
DROP TRIGGER IF EXISTS guard_portal_protocol ON public.rueckgabeprotokoll;
DROP TRIGGER IF EXISTS guard_portal_terms    ON public.terms_acceptance;
DROP TRIGGER IF EXISTS guard_portal_report   ON public.schadenmeldung;
DROP TRIGGER IF EXISTS guard_portal_report   ON public.verlustmeldung;
DROP TRIGGER IF EXISTS guard_portal_history  ON public.ipad_history;

DROP POLICY IF EXISTS student_read_own_ipad     ON public.ipads;
DROP POLICY IF EXISTS student_update_own_status ON public.ipads;
DROP POLICY IF EXISTS student_read_own_pupil    ON public.pupils;
DROP POLICY IF EXISTS student_terms             ON public.terms_acceptance;
DROP POLICY IF EXISTS student_terms_select      ON public.terms_acceptance;
DROP POLICY IF EXISTS student_terms_insert      ON public.terms_acceptance;
DROP POLICY IF EXISTS student_uebergabe_select  ON public.uebergabeprotokoll;
DROP POLICY IF EXISTS student_uebergabe_accept  ON public.uebergabeprotokoll;
DROP POLICY IF EXISTS student_rueckgabe_select  ON public.rueckgabeprotokoll;
DROP POLICY IF EXISTS student_rueckgabe_accept  ON public.rueckgabeprotokoll;
DROP POLICY IF EXISTS student_schaden           ON public.schadenmeldung;
DROP POLICY IF EXISTS student_verlust           ON public.verlustmeldung;
DROP POLICY IF EXISTS student_history_insert    ON public.ipad_history;

CREATE POLICY student_read_own_ipad ON public.ipads FOR SELECT TO authenticated
  USING (serial_number = upper(split_part(auth.email(), '@', 1)));
CREATE POLICY student_update_own_status ON public.ipads FOR UPDATE TO authenticated
  USING (upper(serial_number) = upper(split_part(auth.email(), '@', 1)))
  WITH CHECK (status = ANY (ARRAY['lost', 'stolen']) AND upper(serial_number) = upper(split_part(auth.email(), '@', 1)));
CREATE POLICY student_read_own_pupil ON public.pupils FOR SELECT TO authenticated
  USING (id IN (SELECT ipads.assigned_pupil_id FROM public.ipads WHERE upper(ipads.serial_number) = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_terms ON public.terms_acceptance FOR ALL TO authenticated
  USING (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE ipads.serial_number = upper(split_part(auth.email(), '@', 1))))
  WITH CHECK (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE ipads.serial_number = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_uebergabe_select ON public.uebergabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE upper(ipads.serial_number) = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_uebergabe_accept ON public.uebergabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE upper(ipads.serial_number) = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_rueckgabe_select ON public.rueckgabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE upper(ipads.serial_number) = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_rueckgabe_accept ON public.rueckgabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE upper(ipads.serial_number) = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_schaden ON public.schadenmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE ipads.serial_number = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_verlust ON public.verlustmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE ipads.serial_number = upper(split_part(auth.email(), '@', 1))));
CREATE POLICY student_history_insert ON public.ipad_history FOR INSERT TO authenticated
  WITH CHECK (ipad_id IN (SELECT ipads.id FROM public.ipads WHERE ipads.serial_number = upper(split_part(auth.email(), '@', 1))));

DROP FUNCTION IF EXISTS public.guard_portal_ipad(), public.guard_portal_protocol(), public.guard_portal_terms(),
  public.guard_portal_report(), public.guard_portal_history(), public.is_portal_request(),
  public.portal_history_exists(text, timestamptz), public.portal_document_time(text, text),
  public.portal_pupil_name(), public.portal_assigned_since(), public.portal_ipad_id();

GRANT TRUNCATE, REFERENCES, TRIGGER ON
  public.ipads, public.pupils, public.staff, public.user_roles, public.ipad_history, public.terms_acceptance,
  public.uebergabeprotokoll, public.rueckgabeprotokoll, public.schadenmeldung, public.verlustmeldung
  TO anon, authenticated;
COMMIT;
ROLLBACK-END */
