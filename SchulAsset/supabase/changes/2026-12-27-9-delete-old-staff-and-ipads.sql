-- delete-old-staff-and-ipads.sql — former Lehrkräfte and decommissioned iPads can be deleted after the
-- waiting period, like former pupils (OpenSpec change `delete-old-staff-and-ipads`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run, then check-schema.sql.
--   Everything or nothing. It deletes no data. The rollback at the end is commented out.
-- Needs delete-former-pupils.sql. Logged in supabase/db-changes.md.

BEGIN;

DO $$
BEGIN
  IF NOT has_table_privilege(current_user, 'auth.users', 'DELETE') THEN
    RAISE EXCEPTION 'Nothing was changed. This project does not allow deleting the login of an iPad.';
  END IF;
END $$;

-- ── Columns and indexes ───────────────────────────────────────────
ALTER TABLE public.ipads ADD COLUMN IF NOT EXISTS decommissioned_since date;
ALTER TABLE public.ipad_history   ADD COLUMN IF NOT EXISTS staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL;
ALTER TABLE public.schadenmeldung ADD COLUMN IF NOT EXISTS staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL;
ALTER TABLE public.verlustmeldung ADD COLUMN IF NOT EXISTS staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ipad_history_staff ON public.ipad_history (staff_id);
CREATE INDEX IF NOT EXISTS schadenmeldung_staff ON public.schadenmeldung (staff_id);
CREATE INDEX IF NOT EXISTS verlustmeldung_staff ON public.verlustmeldung (staff_id);
CREATE INDEX IF NOT EXISTS ipad_history_ipad ON public.ipad_history (ipad_id);
CREATE INDEX IF NOT EXISTS rueckgabeprotokoll_ipad ON public.rueckgabeprotokoll (ipad_id);
CREATE INDEX IF NOT EXISTS schadenmeldung_ipad ON public.schadenmeldung (ipad_id);
CREATE INDEX IF NOT EXISTS terms_acceptance_ipad ON public.terms_acceptance (ipad_id);
CREATE INDEX IF NOT EXISTS uebergabeprotokoll_ipad ON public.uebergabeprotokoll (ipad_id);
CREATE INDEX IF NOT EXISTS verlustmeldung_ipad ON public.verlustmeldung (ipad_id);

-- ── Since when is an iPad decommissioned? ─────────────────────────
CREATE OR REPLACE FUNCTION public.note_decommissioned()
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

-- iPads that are decommissioned already: the last matching history entry, otherwise the day of entry.
UPDATE public.ipads i
   SET decommissioned_since = COALESCE(
         (SELECT max(h.changed_at) FROM public.ipad_history h WHERE h.ipad_id = i.id AND h.status = 'decommissioned'
             AND h.event_type = 'status_change'), i.created_at, now())::date
 WHERE i.status = 'decommissioned' AND i.decommissioned_since IS NULL;
DROP TRIGGER IF EXISTS note_decommissioned ON public.ipads;
CREATE TRIGGER note_decommissioned BEFORE INSERT OR UPDATE ON public.ipads FOR EACH ROW EXECUTE FUNCTION public.note_decommissioned();

-- ── Link to the Lehrkraft ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.fill_staff()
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

CREATE OR REPLACE FUNCTION public.check_same_school()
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
DROP TRIGGER IF EXISTS school_same ON public.ipad_history;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS staff_fill ON public.ipad_history;
CREATE TRIGGER staff_fill BEFORE INSERT ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.fill_staff();
DROP TRIGGER IF EXISTS school_same ON public.schadenmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS staff_fill ON public.schadenmeldung;
CREATE TRIGGER staff_fill BEFORE INSERT ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_staff();
DROP TRIGGER IF EXISTS school_same ON public.verlustmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, staff_id, ipad_id ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS staff_fill ON public.verlustmeldung;
CREATE TRIGGER staff_fill BEFORE INSERT ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_staff();

-- Older rows: only where the name fits exactly one Lehrkraft (and no pupil) of the school.
CREATE TEMP TABLE one_staff ON COMMIT DROP AS
  SELECT s.school_number, s.first_name || ' ' || s.last_name AS name, (array_agg(s.id))[1] AS id
    FROM public.staff s
   WHERE NOT EXISTS (SELECT 1 FROM public.pupils p WHERE p.school_number = s.school_number
                       AND p.first_name || ' ' || p.last_name = s.first_name || ' ' || s.last_name)
   GROUP BY 1, 2 HAVING count(*) = 1;
UPDATE public.schadenmeldung d SET staff_id = o.id FROM one_staff o
 WHERE d.staff_id IS NULL AND d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.person_first_name || ' ' || d.person_last_name;
UPDATE public.verlustmeldung d SET staff_id = o.id FROM one_staff o
 WHERE d.staff_id IS NULL AND d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.person_first_name || ' ' || d.person_last_name;
UPDATE public.ipad_history d SET staff_id = o.id FROM one_staff o
 WHERE d.staff_id IS NULL AND d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.assigned_to;

-- ── Deletion ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.delete_former_staff(p_staff uuid[], p_records integer)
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

CREATE OR REPLACE FUNCTION public.ipad_has_people(p_ipad uuid)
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

CREATE OR REPLACE FUNCTION public.old_ipads()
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

CREATE OR REPLACE FUNCTION public.delete_old_ipads(p_ipads uuid[], p_records integer)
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

REVOKE ALL ON FUNCTION public.note_decommissioned(), public.fill_staff(), public.delete_former_staff(uuid[],integer),
  public.ipad_has_people(uuid), public.old_ipads(), public.delete_old_ipads(uuid[],integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_former_staff(uuid[],integer), public.ipad_has_people(uuid),
  public.old_ipads(), public.delete_old_ipads(uuid[],integer) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new columns and functions

-- ======================================================================
-- ROLLBACK: removes the structure again. Publish the earlier website first.
-- Deleted data does not come back. Copy the lines between the markers.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
DROP FUNCTION public.delete_old_ipads(uuid[],integer), public.old_ipads(), public.ipad_has_people(uuid), public.delete_former_staff(uuid[],integer);
DROP TRIGGER note_decommissioned ON public.ipads;
DROP FUNCTION public.note_decommissioned();
DROP TRIGGER staff_fill ON public.ipad_history;
DROP TRIGGER school_same ON public.ipad_history;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER staff_fill ON public.schadenmeldung;
DROP TRIGGER school_same ON public.schadenmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER staff_fill ON public.verlustmeldung;
DROP TRIGGER school_same ON public.verlustmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP FUNCTION public.fill_staff();
CREATE OR REPLACE FUNCTION public.check_same_school()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_pupil uuid := to_jsonb(NEW) ->> CASE TG_TABLE_NAME WHEN 'ipads' THEN 'assigned_pupil_id' ELSE 'pupil_id' END;
  v_staff uuid := to_jsonb(NEW) ->> 'assigned_staff_id';
BEGIN
  IF EXISTS (SELECT 1 FROM public.pupils p WHERE p.id = v_pupil AND p.school_number <> NEW.school_number)
     OR EXISTS (SELECT 1 FROM public.staff s WHERE s.id = v_staff AND s.school_number <> NEW.school_number) THEN
    RAISE EXCEPTION 'This person belongs to another school' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
DROP INDEX public.ipad_history_ipad;
DROP INDEX public.rueckgabeprotokoll_ipad;
DROP INDEX public.schadenmeldung_ipad;
DROP INDEX public.terms_acceptance_ipad;
DROP INDEX public.uebergabeprotokoll_ipad;
DROP INDEX public.verlustmeldung_ipad;
ALTER TABLE public.ipad_history DROP COLUMN staff_id;
ALTER TABLE public.schadenmeldung DROP COLUMN staff_id;
ALTER TABLE public.verlustmeldung DROP COLUMN staff_id;
ALTER TABLE public.ipads DROP COLUMN decommissioned_since;
COMMIT;
NOTIFY pgrst, 'reload schema';
ROLLBACK-END */
