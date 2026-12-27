-- schema.sql — builds the complete structure of the SchulAsset database in an EMPTY Supabase project.
-- Contains no data: no school, no person, no login.
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run. Everything or nothing: it
--   stops if there is already a table, so it cannot damage a database that is in use.
--   Then run check-schema.sql (must show only OK), then operator-tasks.sql, task 1 (first school and admin).
--
-- THIS FILE IS THE REFERENCE for how the live database has to look. After every change of the live
--   database: make the same change here, run `node supabase/make-check.mjs`, run the new
--   check-schema.sql on the live database, and add an entry to db-changes.md.
--
-- NOT IN THIS FILE, because they are not SQL (set in Supabase Studio):
--   · Authentication: sign-ups off, e-mail confirmation off, second step (TOTP) on, address of the website
--   · Edge Functions: supabase/functions/ (create-ipad-account, create-staff-account, manage-staff-account)
--
-- Who is who: `anon` = not signed in, `authenticated` = every signed-in login (admin, Lehrkraft, family),
--   `service_role` = the Edge Functions.

BEGIN;
SET LOCAL search_path = public, extensions;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm')) THEN
    RAISE EXCEPTION 'Nothing was changed. This database is not empty: schema.sql is only for a new project.';
  END IF;
END $$;

-- ======================================================================
-- 1. TABLES
-- ======================================================================

-- The schools. Each row holds the identity of a school; admins edit their own on the page "Schule".
CREATE TABLE public.schools (
  school_number         integer PRIMARY KEY   -- official number
                        CHECK (school_number >= 100000 AND school_number <= 999999),
  name                  text NOT NULL CHECK (name <> ''),
  short_name            text,                             -- in the Leihvertrag and the Schadenmeldung
  address               text,
  authority             text,                             -- Schulträger, owner of the iPads
  logo                  text,                             -- PNG or JPEG as data URL; no SVG, it could contain scripts
  privacy_text          text,                             -- readable without signing in (school_legal_text)
  imprint_text          text,                             -- readable without signing in (school_legal_text)
  retention_years       smallint NOT NULL DEFAULT 5,      -- old data (people who left, iPads) is kept so long
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  updated_by            text,
  CONSTRAINT schools_lengths CHECK
    (length(name) <= 120 AND length(short_name) <= 120 AND length(address) <= 300 AND length(authority) <= 120
     AND length(privacy_text) <= 200000 AND length(imprint_text) <= 200000),
  CONSTRAINT schools_retention CHECK (retention_years >= 1 AND retention_years <= 30),
  CONSTRAINT schools_logo CHECK
    (length(logo) <= 410000 AND logo ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$')
);

-- Pupils. Somebody who leaves becomes inactive and keeps the row until it is deleted (delete_former_pupils).
CREATE TABLE public.pupils (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  first_name            text NOT NULL,
  last_name             text NOT NULL,
  address               text,
  is_active             boolean NOT NULL DEFAULT true,
  inactive_since        date,
  created_at            timestamptz DEFAULT now(),
  CONSTRAINT pupils_active_date_check CHECK
    ((is_active AND inactive_since IS NULL) OR (NOT is_active AND inactive_since IS NOT NULL))
);

-- Lehrkräfte and other staff.
CREATE TABLE public.staff (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  first_name            text NOT NULL,
  last_name             text NOT NULL,
  kuerzel               text NOT NULL,                    -- unique per school (index)
  is_active             boolean NOT NULL DEFAULT true,
  inactive_since        date,
  user_id               uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL, -- the login, if there is one
  login_email           text,                             -- only to show it; the browser cannot read the logins
  created_at            timestamptz DEFAULT now(),
  CONSTRAINT staff_active_date_check CHECK
    ((is_active AND inactive_since IS NULL) OR (NOT is_active AND inactive_since IS NOT NULL))
);

-- The iPads. An iPad belongs to one pupil or one Lehrkraft or nobody, never to both.
CREATE TABLE public.ipads (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  serial_number         text NOT NULL,                    -- user name of the family, unique across all schools (index)
  ipad_type             text NOT NULL,                    -- student, staff
  storage_capacity      text NOT NULL,                    -- 64gb, 128gb, 256gb
  status                text NOT NULL,                    -- available, in_use, lost, … (list in CLAUDE.md)
  assigned_pupil_id     uuid REFERENCES public.pupils(id) ON DELETE SET NULL,
  assigned_staff_id     uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  assigned_date         timestamptz,
  decommissioned_since  date,                             -- set by note_decommissioned()
  created_at            timestamptz DEFAULT now(),
  CONSTRAINT only_one_assignment CHECK
    (NOT (assigned_pupil_id IS NOT NULL AND assigned_staff_id IS NOT NULL))
);

-- One row per login: what it may do and to which school it belongs.
CREATE TABLE public.user_roles (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role                  text NOT NULL,                    -- admin, teacher, student (= family)
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  created_at            timestamptz DEFAULT now()
);

-- Versions of the Leihvertrag. One draft per school; published versions are final (trigger).
CREATE TABLE public.contract_versions (
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  id                    text NOT NULL CHECK (id ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$'), -- name of the version, e.g. 2.1_2025
  body_text             text NOT NULL CHECK (length(body_text) <= 200000),
  pdf_base64            text CHECK (length(pdf_base64) <= 2800000),
  has_pdf               boolean GENERATED ALWAYS AS (pdf_base64 IS NOT NULL) STORED,
  signature_pos         jsonb,                            -- where the signature goes in the PDF
  guardian_pos          jsonb,                            -- where the guardian goes in the PDF
  updated_at            timestamptz NOT NULL DEFAULT now(),
  updated_by            text,
  published_at          timestamptz,                      -- empty = draft
  published_by          text,
  PRIMARY KEY (school_number, id)
);

-- Signed Leihverträge. Names are stored as text, so they stay as they were at signing.
CREATE TABLE public.terms_acceptance (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id) ON DELETE CASCADE,
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,   -- set by fill_pupil()
  terms_version         text NOT NULL,
  accepted_at           timestamptz DEFAULT now(),
  invalidated_at        timestamptz,                      -- set when the iPad goes to somebody else
  signature_url         text,                             -- the signature as picture
  school_name           text,                             -- name of the school at signing (trigger)
  pupil_first_name      text,
  pupil_last_name       text,
  pupil_address         text,
  erz_first_name        text,
  erz_last_name         text,
  erz_address           text,
  ip_address            text                              -- not used
);

-- Handover protocols: written by an admin, signed by the family.
CREATE TABLE public.uebergabeprotokoll (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id),
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,   -- set by fill_pupil()
  serial_number         text NOT NULL,
  pupil_name            text NOT NULL,
  kurzel                text NOT NULL,
  condition             text NOT NULL,
  maengel               text,
  notes                 text,
  created_at            timestamptz DEFAULT now(),
  accepted_at           timestamptz,                      -- signed by the family
  accepted_by           text,
  signature_url         text
);

-- Return protocols: written by an admin, signed by the family.
CREATE TABLE public.rueckgabeprotokoll (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id),
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,
  serial_number         text NOT NULL,
  pupil_name            text NOT NULL,
  kurzel                text NOT NULL,
  condition             text NOT NULL,
  maengel               text,
  defekt_beschreibung   text,
  missing_items         text[],                           -- missing accessories
  missing_resolved_at   timestamptz,
  missing_resolved_by   text,
  notes                 text,
  created_at            timestamptz DEFAULT now(),
  accepted_at           timestamptz,                      -- signed by the family
  accepted_by           text,
  signature_url         text
);

-- Damage reports.
CREATE TABLE public.schadenmeldung (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id) ON DELETE CASCADE,
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,   -- set by fill_pupil()
  staff_id              uuid REFERENCES public.staff(id) ON DELETE SET NULL,    -- set by fill_staff()
  damage_type           text NOT NULL,                    -- screen, water, other
  description           text NOT NULL,
  datum_eingetreten     date,
  datum_entdeckt        date,
  perpetrator           text,
  filed_by              text NOT NULL,
  filed_at              timestamptz DEFAULT now(),
  person_first_name     text,                             -- who had the iPad
  person_last_name      text,
  erz_first_name        text,
  erz_last_name         text,
  erz_address           text,
  resolved_at           timestamptz,
  pdf_url               text                              -- not used
);

-- Reports of lost or stolen iPads.
CREATE TABLE public.verlustmeldung (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id) ON DELETE CASCADE,
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,   -- set by fill_pupil()
  staff_id              uuid REFERENCES public.staff(id) ON DELETE SET NULL,    -- set by fill_staff()
  date_of_loss          timestamptz NOT NULL,
  datum_bemerkt         date,
  ort_verlust           text,
  circumstances         text NOT NULL,
  police_report_number  text,
  notitzen              text,
  filed_by              text NOT NULL,
  filed_at              timestamptz DEFAULT now(),
  person_first_name     text,                             -- who had the iPad
  person_last_name      text,
  erz_first_name        text,
  erz_last_name         text,
  erz_address           text,
  resolved_at           timestamptz,
  pdf_url               text                              -- not used
);

-- What happened to each iPad. Rows are only added, never changed or deleted. Only exception: when a
-- person is deleted, the name in the rows is replaced; when an old iPad is deleted, its rows go with it.
CREATE TABLE public.ipad_history (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_number         integer NOT NULL REFERENCES public.schools(school_number),
  ipad_id               uuid NOT NULL REFERENCES public.ipads(id) ON DELETE CASCADE,
  pupil_id              uuid REFERENCES public.pupils(id) ON DELETE SET NULL,   -- set by fill_pupil()
  staff_id              uuid REFERENCES public.staff(id) ON DELETE SET NULL,    -- set by fill_staff()
  event_type            text NOT NULL,
  status                text NOT NULL,
  assigned_to           text,                             -- name as text
  changed_by            text NOT NULL,
  changed_at            timestamptz DEFAULT now(),
  notes                 text
);

-- ======================================================================
-- 2. INDEXES
-- ======================================================================

CREATE UNIQUE INDEX contract_versions_id_lower ON public.contract_versions (school_number, lower(id));
CREATE UNIQUE INDEX contract_versions_one_draft ON public.contract_versions (school_number) WHERE (published_at IS NULL);
CREATE UNIQUE INDEX ipads_serial_number_unique ON public.ipads (upper(serial_number));
CREATE UNIQUE INDEX staff_kuerzel_upper_unique ON public.staff (school_number, upper(kuerzel));
-- For the school rule (own_school):
CREATE INDEX contract_versions_school ON public.contract_versions (school_number);
CREATE INDEX ipad_history_school ON public.ipad_history (school_number);
CREATE INDEX ipads_school ON public.ipads (school_number);
CREATE INDEX pupils_school ON public.pupils (school_number);
CREATE INDEX rueckgabeprotokoll_school ON public.rueckgabeprotokoll (school_number);
CREATE INDEX schadenmeldung_school ON public.schadenmeldung (school_number);
CREATE INDEX staff_school ON public.staff (school_number);
CREATE INDEX terms_acceptance_school ON public.terms_acceptance (school_number);
CREATE INDEX uebergabeprotokoll_school ON public.uebergabeprotokoll (school_number);
CREATE INDEX user_roles_school ON public.user_roles (school_number);
CREATE INDEX verlustmeldung_school ON public.verlustmeldung (school_number);
-- For the pupil page and the deletion of former pupils:
CREATE INDEX ipad_history_pupil ON public.ipad_history (pupil_id);
CREATE INDEX rueckgabeprotokoll_pupil ON public.rueckgabeprotokoll (pupil_id);
CREATE INDEX schadenmeldung_pupil ON public.schadenmeldung (pupil_id);
CREATE INDEX terms_acceptance_pupil ON public.terms_acceptance (pupil_id);
CREATE INDEX uebergabeprotokoll_pupil ON public.uebergabeprotokoll (pupil_id);
CREATE INDEX verlustmeldung_pupil ON public.verlustmeldung (pupil_id);
CREATE INDEX ipad_history_staff ON public.ipad_history (staff_id);
CREATE INDEX schadenmeldung_staff ON public.schadenmeldung (staff_id);
CREATE INDEX verlustmeldung_staff ON public.verlustmeldung (staff_id);
-- Everything about one iPad:
CREATE INDEX ipad_history_ipad ON public.ipad_history (ipad_id);
CREATE INDEX rueckgabeprotokoll_ipad ON public.rueckgabeprotokoll (ipad_id);
CREATE INDEX schadenmeldung_ipad ON public.schadenmeldung (ipad_id);
CREATE INDEX terms_acceptance_ipad ON public.terms_acceptance (ipad_id);
CREATE INDEX uebergabeprotokoll_ipad ON public.uebergabeprotokoll (ipad_id);
CREATE INDEX verlustmeldung_ipad ON public.verlustmeldung (ipad_id);

-- ======================================================================
-- 3. FUNCTIONS
-- ======================================================================
-- SECURITY DEFINER = runs with the rights of the owner and ignores the rules, so each of these checks
-- by itself what the login may see. Needed wherever a login must not read the table directly.

-- ── Which school? Every rule below asks these ──

-- The number, if there is exactly one school.
CREATE FUNCTION public.only_school()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN count(*) = 1 THEN min(s.school_number) END FROM public.schools s
$function$;

-- The school of the login. For an admin only with the second sign-in step (level aal2).
CREATE FUNCTION public.my_school()
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT r.school_number FROM public.user_roles r
   WHERE r.user_id = auth.uid()
     AND (r.role <> 'admin' OR COALESCE(auth.jwt() ->> 'aal', '') = 'aal2')
$function$;

-- ── The school of a new row: filled in here, never sent by a page ──

CREATE FUNCTION public.fill_school_from_login()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  NEW.school_number := COALESCE(NEW.school_number, public.my_school(), public.only_school());
  IF NEW.school_number IS NULL THEN
    RAISE EXCEPTION 'school_number is missing (there are several schools)' USING ERRCODE = '23502';
  END IF;
  RETURN NEW;
END $function$;

CREATE FUNCTION public.fill_school_from_ipad()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.ipad_id IS DISTINCT FROM OLD.ipad_id THEN
    SELECT i.school_number INTO NEW.school_number FROM public.ipads i WHERE i.id = NEW.ipad_id;
  END IF;
  RETURN NEW;
END $function$;

CREATE FUNCTION public.fill_school_of_login()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
END $function$;

-- The pupil of a new document or history entry: whoever has the iPad now.
CREATE FUNCTION public.fill_pupil()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pupil uuid;
  v_name  text;
BEGIN
  SELECT p.id, p.first_name || ' ' || p.last_name INTO v_pupil, v_name
    FROM public.ipads i JOIN public.pupils p ON p.id = i.assigned_pupil_id
   WHERE i.id = NEW.ipad_id;
  IF auth.uid() IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin') THEN
    NEW.pupil_id := v_pupil;   -- a family: never what the page sent
  ELSIF NEW.pupil_id IS NULL
     -- An entry that names somebody else (for example an earlier pupil) is not about the present one.
     AND COALESCE(to_jsonb(NEW) ->> 'assigned_to', v_name) = v_name THEN
    NEW.pupil_id := v_pupil;
  END IF;
  RETURN NEW;
END $function$;

-- The same for a Lehrkraft.
CREATE FUNCTION public.fill_staff()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_staff uuid;
  v_name  text;
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin') THEN
    NEW.staff_id := NULL;   -- a family: never about a Lehrkraft
  ELSIF NEW.staff_id IS NULL AND NEW.pupil_id IS NULL THEN
    SELECT s.id, s.first_name || ' ' || s.last_name INTO v_staff, v_name
      FROM public.ipads i JOIN public.staff s ON s.id = i.assigned_staff_id
     WHERE i.id = NEW.ipad_id;
    IF COALESCE(to_jsonb(NEW) ->> 'assigned_to', v_name) = v_name THEN
      NEW.staff_id := v_staff;
    END IF;
  END IF;
  RETURN NEW;
END $function$;

CREATE FUNCTION public.check_same_school()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pupil uuid := to_jsonb(NEW) ->> CASE TG_TABLE_NAME WHEN 'ipads' THEN 'assigned_pupil_id' ELSE 'pupil_id' END;
  v_staff uuid := to_jsonb(NEW) ->> CASE TG_TABLE_NAME WHEN 'ipads' THEN 'assigned_staff_id' ELSE 'staff_id' END;
BEGIN
  IF EXISTS (SELECT 1 FROM public.pupils p WHERE p.id = v_pupil AND p.school_number <> NEW.school_number)
     OR EXISTS (SELECT 1 FROM public.staff s WHERE s.id = v_staff AND s.school_number <> NEW.school_number) THEN
    RAISE EXCEPTION 'This person belongs to another school' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;

-- ── Logins and schools ──

-- A new login of an iPad gets the role of a family.
CREATE FUNCTION public.handle_ipad_auth_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
    IF NEW.email LIKE '%@schulasset.local' THEN
      INSERT INTO public.user_roles (user_id, role)
      VALUES (NEW.id, 'student')
      ON CONFLICT (user_id) DO UPDATE SET role = 'student';
    END IF;
    RETURN NEW;
  END;
  $function$;

CREATE FUNCTION public.note_school_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$;

-- The only thing that can be read without signing in.
CREATE FUNCTION public.school_legal_text(p_text text, p_school integer DEFAULT NULL::integer)
 RETURNS TABLE(school_name text, body text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT t.name, t.body
    FROM (SELECT s.name, CASE p_text WHEN 'privacy' THEN s.privacy_text WHEN 'imprint' THEN s.imprint_text END AS body
            FROM public.schools s
           WHERE s.school_number = COALESCE(p_school, public.only_school())) t
   WHERE t.body IS NOT NULL
$function$;

-- ── Leihvertrag ──

CREATE FUNCTION public.guard_contract_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.published_at IS NOT NULL THEN
    RAISE EXCEPTION 'A published contract version cannot be changed or deleted' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  NEW.updated_at := date_trunc('milliseconds', clock_timestamp());
  NEW.updated_by := COALESCE(auth.email(), current_user);
  NEW.published_by := NULL;

  IF NEW.published_at IS NOT NULL THEN
    IF NEW.pdf_base64 IS NULL OR strpos(NEW.body_text, NEW.id) = 0
       OR ((NEW.signature_pos->>'x')::numeric > 0 AND (NEW.signature_pos->>'y')::numeric > 0
           AND (NEW.signature_pos->>'width')::numeric > 0 AND (NEW.signature_pos->>'height')::numeric > 0) IS NOT TRUE
       OR ((NEW.guardian_pos->>'x')::numeric > 0 AND (NEW.guardian_pos->>'y')::numeric > 0
           AND (NEW.guardian_pos->>'width')::numeric > 0) IS NOT TRUE THEN
      RAISE EXCEPTION 'This contract version is not complete' USING ERRCODE = '23514';
    END IF;
    NEW.published_at := NEW.updated_at;
    NEW.published_by := NEW.updated_by;
  END IF;
  RETURN NEW;
END $function$;

CREATE FUNCTION public.keep_school_name()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.school_name := OLD.school_name;
  ELSE
    SELECT COALESCE(s.short_name, s.name) INTO NEW.school_name FROM public.schools s WHERE s.school_number = NEW.school_number;
  END IF;
  RETURN NEW;
END $function$;

-- ── iPads ──

-- The day an iPad was decommissioned. A page cannot change it.
CREATE FUNCTION public.note_decommissioned()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status IS DISTINCT FROM 'decommissioned' THEN
    NEW.decommissioned_since := NULL;
  ELSIF auth.uid() IS NULL THEN   -- SQL Editor: may enter an earlier date
    NEW.decommissioned_since := COALESCE(NEW.decommissioned_since, current_date);
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'decommissioned' THEN
    NEW.decommissioned_since := OLD.decommissioned_since;
  ELSE
    NEW.decommissioned_since := current_date;
  END IF;
  RETURN NEW;
END $function$;

-- ── Families: what belongs to the iPad of the login ──

CREATE FUNCTION public.portal_ipad_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT i.id FROM public.ipads i
   WHERE upper(i.serial_number) || '@SCHULASSET.LOCAL' = upper(auth.email())
     AND i.assigned_pupil_id IS NOT NULL
$function$;

CREATE FUNCTION public.portal_assigned_since()
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT i.assigned_date FROM public.ipads i WHERE i.id = public.portal_ipad_id()
$function$;

CREATE FUNCTION public.is_portal_request()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
  IF current_user <> 'authenticated' THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin');
END $function$;

CREATE FUNCTION public.portal_pupil_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(NULLIF(p.first_name, '') || ' ' || NULLIF(p.last_name, ''), upper(i.serial_number))
    FROM public.ipads i JOIN public.pupils p ON p.id = i.assigned_pupil_id
   WHERE i.id = public.portal_ipad_id()
$function$;

CREATE FUNCTION public.portal_document_time(p_event text, p_status text)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE FUNCTION public.portal_history_exists(p_event text, p_time timestamp with time zone)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.ipad_history h
                  WHERE h.ipad_id = public.portal_ipad_id() AND h.event_type = p_event AND h.changed_at = p_time)
$function$;

-- ── Families may only do what the portal offers ──

CREATE FUNCTION public.guard_portal_ipad()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF public.is_portal_request()
     AND (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'Only the status may be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;

CREATE FUNCTION public.guard_portal_terms()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$;

CREATE FUNCTION public.guard_portal_protocol()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$;

CREATE FUNCTION public.guard_portal_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$;

CREATE FUNCTION public.guard_portal_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
END $function$;

-- After the family signed the handover, the iPad is in use.
CREATE FUNCTION public.handle_uebergabe_accepted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  BEGIN
    IF OLD.accepted_at IS NULL AND NEW.accepted_at IS NOT NULL THEN
      UPDATE public.ipads
      SET status = 'in_use'
      WHERE id = NEW.ipad_id AND status = 'handover_pending';
    END IF;
    RETURN NEW;
  END;
  $function$;

-- ── Old data: deletion after the waiting period (views/old-data.js) ──

-- All or none. p_records = number of documents and history entries in the backup.
CREATE FUNCTION public.delete_former_pupils(p_pupils uuid[], p_records integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_school  integer := public.my_school();   -- for an admin only with the second sign-in step
  v_pupils  uuid[];
  v_records integer;
BEGIN
  IF v_school IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin') THEN
    RAISE EXCEPTION 'Only an admin may delete pupils' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(DISTINCT x) INTO v_pupils FROM unnest(p_pupils) x;
  IF v_pupils IS NULL OR cardinality(v_pupils) > 100 THEN
    RAISE EXCEPTION 'Between 1 and 100 pupils at a time' USING ERRCODE = '22023';
  END IF;

  -- Locked until the end: nobody can add a document or make the pupil active again meanwhile.
  PERFORM 1 FROM public.pupils p WHERE p.id = ANY (v_pupils) ORDER BY p.id FOR UPDATE;
  IF (SELECT count(*) FROM public.pupils p JOIN public.schools s ON s.school_number = p.school_number
       WHERE p.id = ANY (v_pupils) AND p.school_number = v_school AND NOT p.is_active
         AND (p.inactive_since + make_interval(years => s.retention_years))::date <= current_date
         AND NOT EXISTS (SELECT 1 FROM public.ipads i WHERE i.assigned_pupil_id = p.id))
     <> cardinality(v_pupils) THEN
    RAISE EXCEPTION 'Not all of these pupils may be deleted yet' USING ERRCODE = '42501';
  END IF;

  SELECT (SELECT count(*) FROM public.terms_acceptance   d WHERE d.pupil_id = ANY (v_pupils))
       + (SELECT count(*) FROM public.uebergabeprotokoll d WHERE d.pupil_id = ANY (v_pupils))
       + (SELECT count(*) FROM public.rueckgabeprotokoll d WHERE d.pupil_id = ANY (v_pupils))
       + (SELECT count(*) FROM public.schadenmeldung     d WHERE d.pupil_id = ANY (v_pupils))
       + (SELECT count(*) FROM public.verlustmeldung     d WHERE d.pupil_id = ANY (v_pupils))
       + (SELECT count(*) FROM public.ipad_history       d WHERE d.pupil_id = ANY (v_pupils))
    INTO v_records;
  IF v_records IS DISTINCT FROM p_records THEN
    RAISE EXCEPTION 'The records have changed since the backup' USING ERRCODE = '55000';
  END IF;

  -- The iPad keeps its history, without the person. The free text may contain names, too.
  UPDATE public.ipad_history h
     SET assigned_to = 'gelöschte Person',
         changed_by  = CASE WHEN h.changed_by IN (h.assigned_to, p.first_name || ' ' || p.last_name)
                            THEN 'gelöschte Person' ELSE h.changed_by END,
         notes       = NULL
    FROM public.pupils p
   WHERE p.id = h.pupil_id AND h.pupil_id = ANY (v_pupils);
  DELETE FROM public.terms_acceptance   d WHERE d.pupil_id = ANY (v_pupils);
  DELETE FROM public.uebergabeprotokoll d WHERE d.pupil_id = ANY (v_pupils);
  DELETE FROM public.rueckgabeprotokoll d WHERE d.pupil_id = ANY (v_pupils);
  DELETE FROM public.schadenmeldung     d WHERE d.pupil_id = ANY (v_pupils);
  DELETE FROM public.verlustmeldung     d WHERE d.pupil_id = ANY (v_pupils);
  DELETE FROM public.pupils             p WHERE p.id       = ANY (v_pupils);
  RETURN cardinality(v_pupils);
END $function$;

CREATE FUNCTION public.delete_former_staff(p_staff uuid[], p_records integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_school  integer := public.my_school();   -- for an admin only with the second sign-in step
  v_ids     uuid[];
  v_records integer;
BEGIN
  IF v_school IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin') THEN
    RAISE EXCEPTION 'Only an admin may delete staff' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(DISTINCT x) INTO v_ids FROM unnest(p_staff) x;
  IF v_ids IS NULL OR cardinality(v_ids) > 100 THEN
    RAISE EXCEPTION 'Between 1 and 100 persons at a time' USING ERRCODE = '22023';
  END IF;

  -- Locked until the end, as in delete_former_pupils().
  PERFORM 1 FROM public.staff p WHERE p.id = ANY (v_ids) ORDER BY p.id FOR UPDATE;
  IF (SELECT count(*) FROM public.staff p JOIN public.schools s ON s.school_number = p.school_number
       WHERE p.id = ANY (v_ids) AND p.school_number = v_school AND NOT p.is_active AND p.user_id IS NULL
         AND (p.inactive_since + make_interval(years => s.retention_years))::date <= current_date
         AND NOT EXISTS (SELECT 1 FROM public.ipads i WHERE i.assigned_staff_id = p.id))
     <> cardinality(v_ids) THEN
    RAISE EXCEPTION 'Not all of these persons may be deleted yet' USING ERRCODE = '42501';
  END IF;

  SELECT (SELECT count(*) FROM public.schadenmeldung d WHERE d.staff_id = ANY (v_ids))
       + (SELECT count(*) FROM public.verlustmeldung d WHERE d.staff_id = ANY (v_ids))
       + (SELECT count(*) FROM public.ipad_history   d WHERE d.staff_id = ANY (v_ids))
    INTO v_records;
  IF v_records IS DISTINCT FROM p_records THEN
    RAISE EXCEPTION 'The records have changed since the backup' USING ERRCODE = '55000';
  END IF;

  UPDATE public.ipad_history h SET assigned_to = 'gelöschte Person', notes = NULL WHERE h.staff_id = ANY (v_ids);
  DELETE FROM public.schadenmeldung d WHERE d.staff_id = ANY (v_ids);
  DELETE FROM public.verlustmeldung d WHERE d.staff_id = ANY (v_ids);
  DELETE FROM public.staff          p WHERE p.id       = ANY (v_ids);
  RETURN cardinality(v_ids);
END $function$;

-- Is a pupil or a Lehrkraft who had this iPad still stored?
CREATE FUNCTION public.ipad_has_people(p_ipad uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.ipads              d WHERE d.id      = p_ipad AND COALESCE(d.assigned_pupil_id, d.assigned_staff_id) IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.terms_acceptance   d WHERE d.ipad_id = p_ipad AND d.pupil_id IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.uebergabeprotokoll d WHERE d.ipad_id = p_ipad AND d.pupil_id IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.rueckgabeprotokoll d WHERE d.ipad_id = p_ipad AND d.pupil_id IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.schadenmeldung     d WHERE d.ipad_id = p_ipad AND COALESCE(d.pupil_id, d.staff_id) IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.verlustmeldung     d WHERE d.ipad_id = p_ipad AND COALESCE(d.pupil_id, d.staff_id) IS NOT NULL)
      OR EXISTS (SELECT 1 FROM public.ipad_history       d WHERE d.ipad_id = p_ipad AND COALESCE(d.pupil_id, d.staff_id) IS NOT NULL)
$function$;

-- The iPads whose waiting period is over. waiting = first the people must be deleted.
CREATE FUNCTION public.old_ipads()
 RETURNS TABLE(id uuid, serial_number text, ipad_type text, storage_capacity text, decommissioned_since date, created_at timestamp with time zone, waiting boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT i.id, i.serial_number, i.ipad_type, i.storage_capacity, i.decommissioned_since, i.created_at,
         public.ipad_has_people(i.id)
    FROM public.ipads i JOIN public.schools s ON s.school_number = i.school_number
   WHERE i.status = 'decommissioned'
     AND (i.decommissioned_since + make_interval(years => s.retention_years))::date <= current_date
$function$;

CREATE FUNCTION public.delete_old_ipads(p_ipads uuid[], p_records integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_school  integer := public.my_school();   -- for an admin only with the second sign-in step
  v_ids     uuid[];
  v_records integer;
BEGIN
  IF v_school IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin') THEN
    RAISE EXCEPTION 'Only an admin may delete iPads' USING ERRCODE = '42501';
  END IF;
  SELECT array_agg(DISTINCT x) INTO v_ids FROM unnest(p_ipads) x;
  IF v_ids IS NULL OR cardinality(v_ids) > 100 THEN
    RAISE EXCEPTION 'Between 1 and 100 iPads at a time' USING ERRCODE = '22023';
  END IF;

  -- Locked until the end: nobody can add a document or use the iPad again meanwhile.
  PERFORM 1 FROM public.ipads i WHERE i.id = ANY (v_ids) ORDER BY i.id FOR UPDATE;
  IF (SELECT count(*) FROM public.ipads i JOIN public.schools s ON s.school_number = i.school_number
       WHERE i.id = ANY (v_ids) AND i.school_number = v_school AND i.status = 'decommissioned'
         AND (i.decommissioned_since + make_interval(years => s.retention_years))::date <= current_date
         AND NOT public.ipad_has_people(i.id))   -- first the people, then the iPad
     <> cardinality(v_ids) THEN
    RAISE EXCEPTION 'Not all of these iPads may be deleted yet' USING ERRCODE = '42501';
  END IF;

  SELECT (SELECT count(*) FROM public.terms_acceptance   d WHERE d.ipad_id = ANY (v_ids))
       + (SELECT count(*) FROM public.uebergabeprotokoll d WHERE d.ipad_id = ANY (v_ids))
       + (SELECT count(*) FROM public.rueckgabeprotokoll d WHERE d.ipad_id = ANY (v_ids))
       + (SELECT count(*) FROM public.schadenmeldung     d WHERE d.ipad_id = ANY (v_ids))
       + (SELECT count(*) FROM public.verlustmeldung     d WHERE d.ipad_id = ANY (v_ids))
       + (SELECT count(*) FROM public.ipad_history       d WHERE d.ipad_id = ANY (v_ids))
    INTO v_records;
  IF v_records IS DISTINCT FROM p_records THEN
    RAISE EXCEPTION 'The records have changed since the backup' USING ERRCODE = '55000';
  END IF;

  -- The login of the portal; its role goes with it.
  DELETE FROM auth.users u USING public.ipads i
   WHERE i.id = ANY (v_ids) AND upper(u.email) = upper(i.serial_number) || '@SCHULASSET.LOCAL';
  DELETE FROM public.uebergabeprotokoll d WHERE d.ipad_id = ANY (v_ids);
  DELETE FROM public.rueckgabeprotokoll d WHERE d.ipad_id = ANY (v_ids);
  DELETE FROM public.ipads i WHERE i.id = ANY (v_ids);   -- contracts, reports and history go with it (CASCADE)
  RETURN cardinality(v_ids);
END $function$;

-- ── Lehrkräfte: the only way to read something (page lookup.html) ──

CREATE FUNCTION public.lookup_ipad(p_serial text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
BEGIN
  -- Teacher or admin, and NOT locked: a locked (banned) login may still hold a valid token for up
  -- to an hour, so the ban is checked here too (OpenSpec change `manage-logins`).
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles r
      JOIN auth.users u ON u.id = r.user_id
    WHERE r.user_id = auth.uid() AND r.role IN ('teacher', 'admin')
      AND (u.banned_until IS NULL OR u.banned_until <= now())
  ) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
           'ipad_id',       i.id,
           'serial_number', i.serial_number,
           'owner_name',    COALESCE(p.first_name || ' ' || p.last_name,
                                     s.first_name || ' ' || s.last_name)
         )
    INTO v_result
    FROM public.ipads i
    LEFT JOIN public.pupils p ON p.id = i.assigned_pupil_id
    LEFT JOIN public.staff  s ON s.id = i.assigned_staff_id
   WHERE upper(i.serial_number) = upper(trim(p_serial))
     AND i.school_number = public.my_school()
   LIMIT 1;

  RETURN v_result;   -- null when no iPad has exactly this serial number
END;
$function$;

CREATE FUNCTION public.lookup_ipad_details(p_ipad_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ipad      public.ipads%ROWTYPE;
  v_terms     public.terms_acceptance%ROWTYPE;
  v_has_terms boolean;
  v_result    jsonb;
BEGIN
  -- Teacher or admin, and NOT locked: a locked (banned) login may still hold a valid token for up
  -- to an hour, so the ban is checked here too (OpenSpec change `manage-logins`).
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles r
      JOIN auth.users u ON u.id = r.user_id
    WHERE r.user_id = auth.uid() AND r.role IN ('teacher', 'admin')
      AND (u.banned_until IS NULL OR u.banned_until <= now())
  ) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ipad FROM public.ipads
   WHERE id = p_ipad_id AND school_number = public.my_school();
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Current Leihvertrag acceptance (not invalidated), newest first.
  SELECT * INTO v_terms
    FROM public.terms_acceptance
   WHERE ipad_id = p_ipad_id AND invalidated_at IS NULL AND school_number = v_ipad.school_number
   ORDER BY accepted_at DESC
   LIMIT 1;
  v_has_terms := FOUND;

  SELECT jsonb_build_object(
    'ipad', jsonb_build_object(
      'serial_number',    v_ipad.serial_number,
      'ipad_type',        v_ipad.ipad_type,
      'storage_capacity', v_ipad.storage_capacity,
      'status',           v_ipad.status,
      'assigned_date',    v_ipad.assigned_date
    ),

    -- Owner: name for everybody, address for pupils only.
    'owner', CASE
      WHEN v_ipad.assigned_pupil_id IS NOT NULL THEN
        (SELECT jsonb_build_object('kind', 'pupil', 'first_name', p.first_name,
                                   'last_name', p.last_name, 'address', p.address)
           FROM public.pupils p WHERE p.id = v_ipad.assigned_pupil_id)
      WHEN v_ipad.assigned_staff_id IS NOT NULL THEN
        (SELECT jsonb_build_object('kind', 'staff', 'first_name', s.first_name,
                                   'last_name', s.last_name)
           FROM public.staff s WHERE s.id = v_ipad.assigned_staff_id)
      ELSE NULL
    END,

    -- Guardian, only if the family entered one in the Leihvertrag.
    'guardian', CASE
      WHEN v_has_terms AND (v_terms.erz_first_name IS NOT NULL
                         OR v_terms.erz_last_name  IS NOT NULL
                         OR v_terms.erz_address    IS NOT NULL)
      THEN jsonb_build_object('first_name', v_terms.erz_first_name,
                              'last_name',  v_terms.erz_last_name,
                              'address',    v_terms.erz_address)
      ELSE NULL
    END,

    -- Leihvertrag: date and version only (no signature).
    'terms', CASE
      WHEN v_has_terms
      THEN jsonb_build_object('accepted_at', v_terms.accepted_at,
                              'terms_version', v_terms.terms_version)
      ELSE NULL
    END,

    -- Latest Übergabeprotokoll of the current assignment (same rule as the portal).
    'uebergabe', (
      SELECT jsonb_build_object('kurzel', u.kurzel, 'condition', u.condition,
                                'maengel', u.maengel, 'notes', u.notes,
                                'created_at', u.created_at, 'accepted_at', u.accepted_at)
        FROM public.uebergabeprotokoll u
       WHERE u.ipad_id = p_ipad_id AND u.school_number = v_ipad.school_number
         AND u.created_at >= COALESCE(v_ipad.assigned_date, '1970-01-01')
       ORDER BY u.created_at DESC
       LIMIT 1
    ),

    'history', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'event_type', h.event_type, 'status', h.status,
               'assigned_to', h.assigned_to, 'changed_by', h.changed_by,
               'changed_at', h.changed_at, 'notes', h.notes)
             ORDER BY h.changed_at DESC)
        FROM public.ipad_history h WHERE h.ipad_id = p_ipad_id AND h.school_number = v_ipad.school_number
    ), '[]'::jsonb),

    'schaden', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'damage_type', sm.damage_type, 'description', sm.description,
               'filed_by', sm.filed_by, 'filed_at', sm.filed_at,
               'datum_eingetreten', sm.datum_eingetreten, 'datum_entdeckt', sm.datum_entdeckt,
               'perpetrator', sm.perpetrator, 'resolved_at', sm.resolved_at)
             ORDER BY sm.filed_at DESC)
        FROM public.schadenmeldung sm WHERE sm.ipad_id = p_ipad_id AND sm.school_number = v_ipad.school_number
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

-- ======================================================================
-- 4. TRIGGERS
-- ======================================================================
-- Several triggers of a table run in alphabetical order: guard_… first, then note_…, pupil_fill, school_fill, school_name, school_same, staff_fill.

CREATE TRIGGER note_school_change BEFORE UPDATE ON public.schools FOR EACH ROW EXECUTE FUNCTION public.note_school_change();
CREATE TRIGGER school_fill BEFORE INSERT ON public.pupils FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_login();
CREATE TRIGGER school_fill BEFORE INSERT ON public.staff FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_login();
CREATE TRIGGER guard_portal_ipad BEFORE UPDATE ON public.ipads FOR EACH ROW EXECUTE FUNCTION public.guard_portal_ipad();
CREATE TRIGGER note_decommissioned BEFORE INSERT OR UPDATE ON public.ipads FOR EACH ROW EXECUTE FUNCTION public.note_decommissioned();
CREATE TRIGGER school_fill BEFORE INSERT ON public.ipads FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_login();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF assigned_pupil_id, assigned_staff_id, school_number ON public.ipads FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER school_fill BEFORE INSERT ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.fill_school_of_login();
CREATE TRIGGER guard_contract_version BEFORE INSERT OR DELETE OR UPDATE ON public.contract_versions FOR EACH ROW EXECUTE FUNCTION public.guard_contract_version();
CREATE TRIGGER school_fill BEFORE INSERT ON public.contract_versions FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_login();
CREATE TRIGGER guard_portal_terms BEFORE INSERT ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.guard_portal_terms();
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER school_name BEFORE INSERT OR UPDATE ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.keep_school_name();
CREATE TRIGGER guard_portal_protocol BEFORE UPDATE ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.guard_portal_protocol();
CREATE TRIGGER on_uebergabe_accepted AFTER UPDATE ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.handle_uebergabe_accepted();
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER guard_portal_protocol BEFORE UPDATE ON public.rueckgabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.guard_portal_protocol();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.rueckgabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.rueckgabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER guard_portal_report BEFORE INSERT ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.guard_portal_report();
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER staff_fill BEFORE INSERT ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_staff();
CREATE TRIGGER guard_portal_report BEFORE INSERT ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.guard_portal_report();
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER staff_fill BEFORE INSERT ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_staff();
CREATE TRIGGER guard_portal_history BEFORE INSERT ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.guard_portal_history();
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
CREATE TRIGGER school_fill BEFORE INSERT OR UPDATE OF ipad_id ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.fill_school_from_ipad();
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
CREATE TRIGGER staff_fill BEFORE INSERT ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.fill_staff();
CREATE TRIGGER on_ipad_auth_user AFTER INSERT OR UPDATE ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_ipad_auth_user();

-- ======================================================================
-- 5. ACCESS RULES
-- ======================================================================
-- Without a matching rule nothing can be read or written, even with the rights in part 6.
-- Lehrkräfte have no rule at all: they only use the two lookup functions.

ALTER TABLE public.schools            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pupils             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ipads              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contract_versions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms_acceptance   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uebergabeprotokoll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rueckgabeprotokoll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schadenmeldung     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verlustmeldung     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ipad_history       ENABLE ROW LEVEL SECURITY;

-- ── Only the own school: applies on top of every other rule (RESTRICTIVE) ──

CREATE POLICY own_school ON public.pupils AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.staff AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.ipads AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.contract_versions AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.terms_acceptance AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.uebergabeprotokoll AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.rueckgabeprotokoll AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.schadenmeldung AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.verlustmeldung AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY own_school ON public.ipad_history AS RESTRICTIVE FOR ALL TO public
  USING (school_number = (SELECT public.my_school()))
  WITH CHECK (school_number = (SELECT public.my_school()));

-- ── Everybody who is signed in ──

CREATE POLICY read_own_school ON public.schools FOR SELECT TO authenticated
  USING (school_number = (SELECT public.my_school()));
CREATE POLICY "Users can read their own role" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY read_published_contracts ON public.contract_versions FOR SELECT TO authenticated
  USING (published_at IS NOT NULL);

-- ── Admins ──

CREATE POLICY admin_update_own_school ON public.schools FOR UPDATE TO authenticated
  USING (school_number = (SELECT public.my_school())
         AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'))
  WITH CHECK (school_number = (SELECT public.my_school()));
CREATE POLICY "Admins can read all pupils" ON public.pupils FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_insert_pupils ON public.pupils FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_pupils ON public.pupils FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY "Admins can read all staff" ON public.staff FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_insert_staff ON public.staff FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_staff ON public.staff FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY "Admins can read all iPads" ON public.ipads FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_insert_ipads ON public.ipads FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_ipads ON public.ipads FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_contracts_all ON public.contract_versions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_select_terms ON public.terms_acceptance FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_terms ON public.terms_acceptance FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_uebergabe_all ON public.uebergabeprotokoll FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_rueckgabe_all ON public.rueckgabeprotokoll FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_schaden_insert ON public.schadenmeldung FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_select_schadenmeldung ON public.schadenmeldung FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_schaden ON public.schadenmeldung FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_select_verlustmeldung ON public.verlustmeldung FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_update_verlust ON public.verlustmeldung FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_verlust_insert ON public.verlustmeldung FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY "Admins can read all history" ON public.ipad_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));
CREATE POLICY admin_history_insert ON public.ipad_history FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

-- ── Families: only their own iPad and the documents since it was assigned ──

CREATE POLICY student_read_own_pupil ON public.pupils FOR SELECT TO authenticated
  USING (id = (SELECT i.assigned_pupil_id FROM public.ipads i WHERE i.id = public.portal_ipad_id()));
CREATE POLICY student_read_own_ipad ON public.ipads FOR SELECT TO authenticated
  USING (id = (SELECT public.portal_ipad_id()));
CREATE POLICY student_update_own_status ON public.ipads FOR UPDATE TO authenticated
  USING (id = (SELECT public.portal_ipad_id()) AND status IN ('in_use', 'lost'))
  WITH CHECK (id = (SELECT public.portal_ipad_id()) AND status = 'lost');
CREATE POLICY student_terms_insert ON public.terms_acceptance FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));
CREATE POLICY student_terms_select ON public.terms_acceptance FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND invalidated_at IS NULL AND accepted_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_uebergabe_accept ON public.uebergabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_uebergabe_select ON public.uebergabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_rueckgabe_accept ON public.rueckgabeprotokoll FOR UPDATE TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_rueckgabe_select ON public.rueckgabeprotokoll FOR SELECT TO authenticated
  USING (ipad_id = (SELECT public.portal_ipad_id()) AND created_at >= (SELECT public.portal_assigned_since()));
CREATE POLICY student_schaden ON public.schadenmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));
CREATE POLICY student_verlust ON public.verlustmeldung FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));
CREATE POLICY student_history_insert ON public.ipad_history FOR INSERT TO authenticated
  WITH CHECK (ipad_id = (SELECT public.portal_ipad_id()));

-- ======================================================================
-- 6. RIGHTS
-- ======================================================================
-- First take everything away, then give what is needed. So the result does not depend on the rights
-- that a Supabase project gives by itself.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated, service_role;

-- Signed-in logins (what they reach in a table is decided by the rules above):
GRANT SELECT, INSERT, UPDATE ON
  public.pupils, public.staff, public.ipads, public.terms_acceptance,
  public.uebergabeprotokoll, public.rueckgabeprotokoll, public.schadenmeldung, public.verlustmeldung
  TO authenticated;
GRANT SELECT ON
  public.user_roles
  TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.contract_versions
  TO authenticated;
GRANT SELECT, INSERT ON
  public.ipad_history
  TO authenticated;
-- Single columns: not schools.updated_by, families read this table, too. The number cannot be changed.
GRANT SELECT (school_number, name, short_name, address, authority, logo, privacy_text, imprint_text, retention_years, created_at, updated_at)
  ON public.schools TO authenticated;
GRANT UPDATE (name, short_name, address, authority, logo, privacy_text, imprint_text, retention_years)
  ON public.schools TO authenticated;

-- The Edge Functions (service_role; it ignores the rules, not the rights):
GRANT SELECT, UPDATE ON
  public.staff
  TO service_role;
GRANT SELECT, INSERT, UPDATE ON
  public.user_roles
  TO service_role;

-- Functions: nobody, except
REVOKE ALL ON FUNCTION
  public.only_school(),
  public.my_school(),
  public.fill_school_from_login(),
  public.fill_school_from_ipad(),
  public.fill_school_of_login(),
  public.fill_pupil(),
  public.fill_staff(),
  public.note_decommissioned(),
  public.check_same_school(),
  public.handle_ipad_auth_user(),
  public.note_school_change(),
  public.school_legal_text(text,integer),
  public.guard_contract_version(),
  public.keep_school_name(),
  public.portal_ipad_id(),
  public.portal_assigned_since(),
  public.is_portal_request(),
  public.portal_pupil_name(),
  public.portal_document_time(text,text),
  public.portal_history_exists(text,timestamp with time zone),
  public.guard_portal_ipad(),
  public.guard_portal_terms(),
  public.guard_portal_protocol(),
  public.guard_portal_report(),
  public.guard_portal_history(),
  public.handle_uebergabe_accepted(),
  public.delete_former_pupils(uuid[],integer),
  public.delete_former_staff(uuid[],integer),
  public.ipad_has_people(uuid),
  public.old_ipads(),
  public.delete_old_ipads(uuid[],integer),
  public.lookup_ipad(text),
  public.lookup_ipad_details(uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
  public.my_school(),
  public.delete_former_pupils(uuid[],integer),
  public.delete_former_staff(uuid[],integer),
  public.ipad_has_people(uuid),
  public.old_ipads(),
  public.delete_old_ipads(uuid[],integer),
  public.lookup_ipad(text),
  public.lookup_ipad_details(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION
  public.school_legal_text(text,integer)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.portal_ipad_id(),
  public.portal_assigned_since(),
  public.is_portal_request(),
  public.portal_pupil_name(),
  public.portal_document_time(text,text),
  public.portal_history_exists(text,timestamp with time zone)
  TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new tables
