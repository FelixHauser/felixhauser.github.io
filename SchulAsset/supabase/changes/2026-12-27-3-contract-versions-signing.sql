-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- contract-versions-signing.sql — families can only sign a valid version of the Leihvertrag
-- (OpenSpec change `manage-leihvertrag-in-app`), STEP 2 of 2.
--
-- HOW TO RUN: only AFTER version 2.1_2025 was published on the page "Leihvertrag".
-- Supabase Studio → SQL Editor → paste the WHOLE file → Run. The result must say OK twice.
-- It replaces one function of portal-access.sql (the same text is there). Running it again is safe.

BEGIN;

-- Stop if there is no published version: nobody could sign any more.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.contract_versions WHERE published_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Nothing was changed. Publish a version of the Leihvertrag first.';
  END IF;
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

COMMIT;

-- Check (reads only).
SELECT 'published version' AS "check", 'OK: ' || string_agg(id, ', ' ORDER BY published_at) AS result
  FROM public.contract_versions WHERE published_at IS NOT NULL
UNION ALL
SELECT 'signing needs a valid version',
       CASE WHEN pg_get_functiondef('public.guard_portal_terms()'::regprocedure) LIKE '%contract_versions%' THEN 'OK' ELSE 'WRONG' END;

-- ROLLBACK (run by hand), the function without the check of the version:
/*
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
*/
