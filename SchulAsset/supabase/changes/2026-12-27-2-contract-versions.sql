-- ALREADY IN schema.sql. DO NOT RUN AGAIN: it could bring back older rules. Kept to explain the change.
--
-- contract-versions.sql — the Leihvertrag versions live in the database (OpenSpec change
-- `manage-leihvertrag-in-app`), STEP 1 of 2.
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run.
-- The result is a table with a check; every line must say OK. Running it again is safe.
-- STEP 2 (contract-versions-signing.sql) follows only after version 2.1_2025 was published.
-- Logged in supabase/db-changes.md.

BEGIN;

-- Since schools.sql (OpenSpec change `separate-schools`) each school has its own versions: that file adds
-- the column school_number. Running this file again afterwards keeps it.
-- One row per version. Without published_at it is the draft (at most one). The current version is
-- the one published last. The PDF is stored as base64 text, once per version (about 170 KB).
-- signature_pos / guardian_pos: places on the LAST page of the PDF in points (1/72 inch) from the
-- bottom left corner: { x, y, width, height } for the signatures, { x, y, width } for the parent's name.
CREATE TABLE IF NOT EXISTS public.contract_versions (
  id            text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$'),
  body_text     text NOT NULL CHECK (length(body_text) <= 200000),
  pdf_base64    text CHECK (length(pdf_base64) <= 2800000),          -- 2 MB as a file
  has_pdf       boolean GENERATED ALWAYS AS (pdf_base64 IS NOT NULL) STORED,
  signature_pos jsonb,
  guardian_pos  jsonb,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    text,
  published_at  timestamptz,
  published_by  text
);
CREATE UNIQUE INDEX IF NOT EXISTS contract_versions_id_lower  ON public.contract_versions (lower(id));
CREATE UNIQUE INDEX IF NOT EXISTS contract_versions_one_draft ON public.contract_versions ((true)) WHERE published_at IS NULL;

-- Published versions are final, for everybody. Families have signed exactly this text.
-- In an emergency the trigger must be switched off by hand:
--   ALTER TABLE public.contract_versions DISABLE TRIGGER guard_contract_version;   (then ENABLE again)
CREATE OR REPLACE FUNCTION public.guard_contract_version()
RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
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
END $$;
REVOKE ALL ON FUNCTION public.guard_contract_version() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_contract_version ON public.contract_versions;
CREATE TRIGGER guard_contract_version BEFORE INSERT OR UPDATE OR DELETE ON public.contract_versions
  FOR EACH ROW EXECUTE FUNCTION public.guard_contract_version();

-- Who may do what: everybody with a login reads published versions, only admins see the draft and write.
ALTER TABLE public.contract_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contract_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contract_versions TO authenticated;

DROP POLICY IF EXISTS read_published_contracts ON public.contract_versions;
DROP POLICY IF EXISTS admin_contracts_all      ON public.contract_versions;
CREATE POLICY read_published_contracts ON public.contract_versions FOR SELECT TO authenticated
  USING (published_at IS NOT NULL);
CREATE POLICY admin_contracts_all ON public.contract_versions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

COMMIT;

NOTIFY pgrst, 'reload schema';   -- lets the API know the new table

-- Check (reads only). Every line must say OK.
SELECT 'table and columns' AS "check", CASE WHEN count(*) >= 10 THEN 'OK' ELSE 'WRONG: ' || count(*) END AS result
  FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'contract_versions'
UNION ALL
SELECT 'access rules', CASE WHEN count(*) = 2 AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.contract_versions'::regclass)
                            THEN 'OK' ELSE 'WRONG' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'contract_versions' AND policyname <> 'own_school'
UNION ALL
SELECT 'protection of published versions', CASE WHEN count(*) = 1 THEN 'OK' ELSE 'WRONG' END
  FROM pg_trigger WHERE tgname = 'guard_contract_version' AND tgenabled = 'O'
UNION ALL
SELECT 'nothing without login', CASE WHEN has_table_privilege('anon', 'public.contract_versions', 'SELECT') THEN 'WRONG' ELSE 'OK' END;

-- ROLLBACK (only before families have signed versions from this table; run by hand):
--   DROP TABLE public.contract_versions;
--   DROP FUNCTION public.guard_contract_version();
