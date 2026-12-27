-- read-structure.sql — shows how the database is built: tables, constraints, indexes, access rules,
-- triggers, functions and rights. READS ONLY, and no personal data: no row of any table is read.
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run → Export → Download CSV.
-- make-check.mjs uses the part between the two FACTS lines for check-schema.sql, so both always
-- look at the same things.
--
-- Each fact has a kind, the name of the item, and the detail that is compared.

WITH facts(kind, item, detail) AS (
  -- FACTS-START
  -- Tables: is row level security on?
  SELECT 'table', c.relname::text, 'rls=' || c.relrowsecurity || ' force=' || c.relforcerowsecurity || ' kind=' || c.relkind::text
    FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
  UNION ALL
  SELECT 'column', c.relname || '.' || a.attname,
         format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attnotnull THEN ' not null' ELSE '' END
         || CASE WHEN a.attidentity <> '' THEN ' identity ' || a.attidentity::text ELSE '' END
         || CASE WHEN a.attgenerated <> '' THEN ' generated' ELSE '' END
         || COALESCE(' default ' || pg_get_expr(d.adbin, d.adrelid), '')
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
  UNION ALL
  SELECT 'type', t.typname::text, t.typtype::text || ' '
         || COALESCE((SELECT string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = t.oid), '')
    FROM pg_type t WHERE t.typnamespace = 'public'::regnamespace AND t.typtype IN ('e', 'd')
  UNION ALL
  SELECT 'constraint', conrelid::regclass::text || '.' || conname, pg_get_constraintdef(oid)
    FROM pg_constraint WHERE connamespace = 'public'::regnamespace AND conrelid <> 0
  UNION ALL
  SELECT 'index', tablename || '.' || indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'
  UNION ALL
  SELECT 'rule', tablename || '.' || policyname,
         permissive || ' ' || cmd || ' to ' || (SELECT string_agg(r::text, ',' ORDER BY r::text) FROM unnest(roles) r)
         || COALESCE(' using ' || qual, '') || COALESCE(' check ' || with_check, '')
    FROM pg_policies WHERE schemaname IN ('public', 'storage')
  UNION ALL
  -- Triggers on our tables, and on other tables (auth.users) if they call one of our functions.
  SELECT 'trigger', t.tgrelid::regclass::text || '.' || t.tgname, 'enabled=' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid)
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
   WHERE NOT t.tgisinternal AND (c.relnamespace = 'public'::regnamespace OR p.pronamespace = 'public'::regnamespace)
  UNION ALL
  -- Without functions of event triggers: Supabase makes them itself in some projects (rls_auto_enable).
  SELECT 'function', p.oid::regprocedure::text, replace(pg_get_functiondef(p.oid), E'\r', '')
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.prokind IN ('f', 'p') AND p.prorettype <> 'event_trigger'::regtype
  UNION ALL
  -- Rights of everybody except the owner. "item" ends with the role.
  SELECT 'right on function', p.oid::regprocedure::text || ' ' || r.who, string_agg(r.may, ',' ORDER BY r.may)
    FROM pg_proc p CROSS JOIN LATERAL (
      SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END AS who, x.privilege_type AS may
        FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) x WHERE x.grantee <> p.proowner) r
   WHERE p.pronamespace = 'public'::regnamespace AND p.prorettype <> 'event_trigger'::regtype GROUP BY p.oid, r.who
  UNION ALL
  SELECT 'right on table', c.relname || ' ' || r.who, string_agg(r.may, ',' ORDER BY r.may)
    FROM pg_class c CROSS JOIN LATERAL (
      SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END AS who, x.privilege_type AS may
        FROM aclexplode(c.relacl) x WHERE x.grantee <> c.relowner) r
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S') GROUP BY c.relname, r.who
  UNION ALL
  SELECT 'right on column', c.relname || '.' || a.attname || ' ' || r.who, string_agg(r.may, ',' ORDER BY r.may)
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped CROSS JOIN LATERAL (
      SELECT CASE x.grantee WHEN 0 THEN 'PUBLIC' ELSE pg_get_userbyid(x.grantee)::text END AS who, x.privilege_type AS may
        FROM aclexplode(a.attacl) x WHERE x.grantee <> c.relowner) r
   WHERE c.relnamespace = 'public'::regnamespace GROUP BY c.relname, a.attname, r.who
  -- FACTS-END
  UNION ALL
  -- For information only, not compared: these belong to the Supabase project.
  SELECT 'info: owner', c.relname::text, pg_get_userbyid(c.relowner)::text
    FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
  UNION ALL
  SELECT 'info: function owner', p.oid::regprocedure::text, pg_get_userbyid(p.proowner)::text
    FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
  UNION ALL
  SELECT 'info: right on schema', 'public', nspacl::text FROM pg_namespace WHERE nspname = 'public'
  UNION ALL
  SELECT 'info: default right', pg_get_userbyid(d.defaclrole) || ' ' || d.defaclobjtype::text, d.defaclacl::text
    FROM pg_default_acl d WHERE d.defaclnamespace = 'public'::regnamespace
  UNION ALL
  SELECT 'info: extension', e.extname::text, e.extnamespace::regnamespace::text || ' ' || e.extversion FROM pg_extension e
  UNION ALL
  SELECT 'info: event trigger', evtname::text, evtevent || ' ' || evtfoid::regproc::text FROM pg_event_trigger
  UNION ALL
  SELECT 'info: publication', pubname || ' ' || schemaname || '.' || tablename, '' FROM pg_publication_tables
  UNION ALL
  SELECT 'info: version', 'postgres', version()
)
SELECT jsonb_agg(jsonb_build_array(kind, item, detail) ORDER BY kind, item)::text AS structure FROM facts;
