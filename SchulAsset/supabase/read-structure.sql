-- read-structure.sql — shows how the database is built: tables, constraints, indexes, access rules,
-- triggers, functions and rights. READS ONLY, and no personal data: no row of any table is read.
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run → Export → Download CSV.
-- Used to compare the real database with the local test copy (OpenSpec change `separate-schools`).

WITH facts(kind, item, detail) AS (
  -- Tables: is row level security on?
  SELECT 'table', c.relname::text, 'rls=' || c.relrowsecurity || ' force=' || c.relforcerowsecurity || ' kind=' || c.relkind::text
    FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  UNION ALL
  SELECT 'column', c.relname || '.' || a.attname,
         format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attnotnull THEN ' not null' ELSE '' END
         || COALESCE(' default ' || pg_get_expr(d.adbin, d.adrelid), '')
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  UNION ALL
  SELECT 'constraint', conrelid::regclass::text || '.' || conname, pg_get_constraintdef(oid)
    FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid <> 0
  UNION ALL
  SELECT 'index', tablename || '.' || indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'
  UNION ALL
  SELECT 'rule', tablename || '.' || policyname,
         permissive || ' ' || cmd || ' to ' || array_to_string(roles, ',')
         || COALESCE(' using ' || qual, '') || COALESCE(' check ' || with_check, '')
    FROM pg_policies WHERE schemaname IN ('public', 'storage')
  UNION ALL
  -- Triggers on our tables, and on other tables (auth.users) if they call one of our functions.
  SELECT 'trigger', t.tgrelid::regclass::text || '.' || t.tgname, 'enabled=' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid)
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
   WHERE NOT t.tgisinternal AND (c.relnamespace = 'public'::regnamespace OR p.pronamespace = 'public'::regnamespace)
  UNION ALL
  SELECT 'function', p.oid::regprocedure::text,
         'owner=' || pg_get_userbyid(p.proowner) || ' rights=' || COALESCE(p.proacl::text, 'default') || ' ' || pg_get_functiondef(p.oid)
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind = 'f'
  UNION ALL
  SELECT 'right', table_name || ' ' || grantee, string_agg(privilege_type, ',' ORDER BY privilege_type)
    FROM information_schema.role_table_grants
   WHERE table_schema = 'public' AND grantee IN ('anon', 'authenticated', 'service_role', 'PUBLIC')
   GROUP BY table_name, grantee
  UNION ALL
  SELECT 'default right', pg_get_userbyid(d.defaclrole) || ' ' || d.defaclobjtype::text, d.defaclacl::text
    FROM pg_default_acl d WHERE d.defaclnamespace = 'public'::regnamespace
  UNION ALL
  SELECT 'version', 'postgres', version()
)
SELECT jsonb_agg(jsonb_build_array(kind, item, detail) ORDER BY kind, item)::text AS structure FROM facts;
