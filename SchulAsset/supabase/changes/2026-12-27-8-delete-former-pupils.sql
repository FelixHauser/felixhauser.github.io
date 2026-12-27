-- delete-former-pupils.sql — documents are linked to the pupil; former pupils can be deleted after a
-- waiting period (OpenSpec change `delete-former-pupils`).
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run, then check-schema.sql.
--   Everything or nothing. It deletes no data. The rollback at the end is commented out.
-- Logged in supabase/db-changes.md.

BEGIN;

-- ── Columns ───────────────────────────────────────────────────────
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS retention_years smallint NOT NULL DEFAULT 5;
ALTER TABLE public.schools DROP CONSTRAINT IF EXISTS schools_retention;
ALTER TABLE public.schools ADD CONSTRAINT schools_retention CHECK (retention_years >= 1 AND retention_years <= 30);
GRANT SELECT (retention_years), UPDATE (retention_years) ON public.schools TO authenticated;

ALTER TABLE public.terms_acceptance   ADD COLUMN IF NOT EXISTS pupil_id uuid REFERENCES public.pupils(id) ON DELETE SET NULL;
ALTER TABLE public.uebergabeprotokoll ADD COLUMN IF NOT EXISTS pupil_id uuid REFERENCES public.pupils(id) ON DELETE SET NULL;
ALTER TABLE public.schadenmeldung     ADD COLUMN IF NOT EXISTS pupil_id uuid REFERENCES public.pupils(id) ON DELETE SET NULL;
ALTER TABLE public.verlustmeldung     ADD COLUMN IF NOT EXISTS pupil_id uuid REFERENCES public.pupils(id) ON DELETE SET NULL;
ALTER TABLE public.ipad_history       ADD COLUMN IF NOT EXISTS pupil_id uuid REFERENCES public.pupils(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS terms_acceptance_pupil ON public.terms_acceptance (pupil_id);
CREATE INDEX IF NOT EXISTS uebergabeprotokoll_pupil ON public.uebergabeprotokoll (pupil_id);
CREATE INDEX IF NOT EXISTS rueckgabeprotokoll_pupil ON public.rueckgabeprotokoll (pupil_id);
CREATE INDEX IF NOT EXISTS schadenmeldung_pupil ON public.schadenmeldung (pupil_id);
CREATE INDEX IF NOT EXISTS verlustmeldung_pupil ON public.verlustmeldung (pupil_id);
CREATE INDEX IF NOT EXISTS ipad_history_pupil ON public.ipad_history (pupil_id);

-- ── New rows get the link by themselves ───────────────────────────
CREATE OR REPLACE FUNCTION public.fill_pupil()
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

DROP TRIGGER IF EXISTS pupil_fill ON public.terms_acceptance;
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
DROP TRIGGER IF EXISTS pupil_fill ON public.uebergabeprotokoll;
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
DROP TRIGGER IF EXISTS pupil_fill ON public.schadenmeldung;
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
DROP TRIGGER IF EXISTS pupil_fill ON public.verlustmeldung;
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
DROP TRIGGER IF EXISTS pupil_fill ON public.ipad_history;
CREATE TRIGGER pupil_fill BEFORE INSERT ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.fill_pupil();
DROP TRIGGER IF EXISTS school_same ON public.terms_acceptance;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.terms_acceptance FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS school_same ON public.uebergabeprotokoll;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.uebergabeprotokoll FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS school_same ON public.schadenmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.schadenmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS school_same ON public.verlustmeldung;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.verlustmeldung FOR EACH ROW EXECUTE FUNCTION public.check_same_school();
DROP TRIGGER IF EXISTS school_same ON public.ipad_history;
CREATE TRIGGER school_same BEFORE INSERT OR UPDATE OF pupil_id, ipad_id ON public.ipad_history FOR EACH ROW EXECUTE FUNCTION public.check_same_school();

-- ── Older rows: only where the name fits exactly one pupil (and no Lehrkraft) of the school ──
CREATE TEMP TABLE one_pupil ON COMMIT DROP AS
  SELECT p.school_number, p.first_name || ' ' || p.last_name AS name, (array_agg(p.id))[1] AS id
    FROM public.pupils p
   WHERE NOT EXISTS (SELECT 1 FROM public.staff s WHERE s.school_number = p.school_number
                       AND s.first_name || ' ' || s.last_name = p.first_name || ' ' || p.last_name)
   GROUP BY 1, 2 HAVING count(*) = 1;
UPDATE public.terms_acceptance d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.pupil_first_name || ' ' || d.pupil_last_name;
UPDATE public.uebergabeprotokoll d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.pupil_name;
UPDATE public.rueckgabeprotokoll d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.pupil_name;
UPDATE public.schadenmeldung d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.person_first_name || ' ' || d.person_last_name;
UPDATE public.verlustmeldung d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.person_first_name || ' ' || d.person_last_name;
UPDATE public.ipad_history d SET pupil_id = o.id FROM one_pupil o
 WHERE d.pupil_id IS NULL AND o.school_number = d.school_number AND o.name = d.assigned_to;

-- ── Deletion ──────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.delete_former_pupils(p_pupils uuid[], p_records integer)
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

REVOKE ALL ON FUNCTION public.fill_pupil(), public.delete_former_pupils(uuid[],integer)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_former_pupils(uuid[],integer) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new columns and the function

-- ======================================================================
-- ROLLBACK: removes the link and the function. Publish the earlier website first.
-- Deleted pupils do not come back. Copy the lines between the markers.
-- ======================================================================
/* ROLLBACK-START
BEGIN;
DROP FUNCTION public.delete_former_pupils(uuid[],integer);
DROP TRIGGER pupil_fill ON public.terms_acceptance;
DROP TRIGGER school_same ON public.terms_acceptance;
DROP TRIGGER pupil_fill ON public.uebergabeprotokoll;
DROP TRIGGER school_same ON public.uebergabeprotokoll;
DROP TRIGGER pupil_fill ON public.schadenmeldung;
DROP TRIGGER school_same ON public.schadenmeldung;
DROP TRIGGER pupil_fill ON public.verlustmeldung;
DROP TRIGGER school_same ON public.verlustmeldung;
DROP TRIGGER pupil_fill ON public.ipad_history;
DROP TRIGGER school_same ON public.ipad_history;
DROP FUNCTION public.fill_pupil();
DROP INDEX public.rueckgabeprotokoll_pupil;
ALTER TABLE public.terms_acceptance DROP COLUMN pupil_id;
ALTER TABLE public.uebergabeprotokoll DROP COLUMN pupil_id;
ALTER TABLE public.schadenmeldung DROP COLUMN pupil_id;
ALTER TABLE public.verlustmeldung DROP COLUMN pupil_id;
ALTER TABLE public.ipad_history DROP COLUMN pupil_id;
ALTER TABLE public.schools DROP COLUMN retention_years;
COMMIT;
NOTIFY pgrst, 'reload schema';
ROLLBACK-END */
