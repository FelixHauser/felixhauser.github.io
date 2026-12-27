// make-check.mjs — writes check-schema.sql from schema.sql.
//
// HOW TO RUN (in the project folder, after every change of schema.sql):   node supabase/make-check.mjs
//
// It builds schema.sql in an empty test database on this computer, looks at the result with the same
// query as read-structure.sql, and writes a fingerprint of every item into check-schema.sql. The live
// database is never contacted. The test database is PGlite (Postgres as a Node package); it is
// downloaded once into the temporary folder of the computer, nothing is installed in the project.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PGLITE = '0.3.16';   // contains Postgres 17, like the live database
const folder = path.dirname(fileURLToPath(import.meta.url));
const read   = name => fs.readFileSync(path.join(folder, name), 'utf8');

// ── The empty test database, with the few things of Supabase that schema.sql needs ──
async function emptyDatabase() {
  const home = path.join(os.tmpdir(), 'schulasset-pglite-' + PGLITE);
  const file = path.join(home, 'node_modules/@electric-sql/pglite/dist/index.js');
  if (!fs.existsSync(file)) {
    console.log('Downloading the test database (once) …');
    fs.mkdirSync(home, { recursive: true });
    execFileSync('npm', ['install', '--prefix', home, '--no-save', '--ignore-scripts', '--silent', '@electric-sql/pglite@' + PGLITE], { stdio: 'inherit' });
  }
  const { PGlite } = await import(pathToFileURL(file).href);
  const db = await PGlite.create();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; CREATE SCHEMA extensions;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.jwt()   RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claims', true)::jsonb $$;
    CREATE FUNCTION auth.uid()   RETURNS uuid  LANGUAGE sql STABLE AS $$ SELECT (auth.jwt() ->> 'sub')::uuid $$;
    CREATE FUNCTION auth.email() RETURNS text  LANGUAGE sql STABLE AS $$ SELECT auth.jwt() ->> 'email' $$;
    CREATE FUNCTION auth.role()  RETURNS text  LANGUAGE sql STABLE AS $$ SELECT current_user::text $$;`);
  return db;
}

// The part of read-structure.sql that lists the facts.
const facts = read('read-structure.sql').split(/^ *-- FACTS-START.*$/m)[1]?.split(/^ *-- FACTS-END.*$/m)[0]?.trimEnd();
if (!facts) throw new Error('read-structure.sql: the lines FACTS-START and FACTS-END are missing');

const db = await emptyDatabase();
await db.exec(read('schema.sql'));
const { rows } = await db.query(`WITH facts(kind, item, detail) AS (${facts}\n) SELECT * FROM facts ORDER BY 1, 2`);
const major = (await db.query('SHOW server_version_num')).rows[0].server_version_num.slice(0, 2);

const text  = s => `'${s.replace(/'/g, "''")}'`;
const print = detail => createHash('md5').update(detail).digest('hex');

fs.writeFileSync(path.join(folder, 'check-schema.sql'), `-- check-schema.sql — compares a database with schema.sql. READS ONLY, and no row of any table.
-- WRITTEN BY make-check.mjs: do not edit by hand.
--
-- HOW TO RUN: Supabase Studio → SQL Editor → paste the WHOLE file → Run. Every line must say OK.
--   MISSING     is in schema.sql, but not in this database
--   ADDITIONAL  is in this database, but not in schema.sql
--   DIFFERENT   is in both, but not the same (read-structure.sql shows how it looks here)

WITH facts(kind, item, detail) AS (${facts}
),
expected(kind, item, print) AS (VALUES
${rows.map(r => `  (${text(r.kind)}, ${text(r.item)}, '${print(r.detail)}')`).join(',\n')}
),
differences AS (
  SELECT COALESCE(e.kind, f.kind) AS kind, COALESCE(e.item, f.item) AS item,
         CASE WHEN f.item IS NULL THEN 'MISSING' WHEN e.item IS NULL THEN 'ADDITIONAL' ELSE 'DIFFERENT' END AS result
    FROM expected e FULL JOIN facts f ON f.kind = e.kind AND f.item = e.item
   WHERE e.print IS DISTINCT FROM md5(f.detail)
),
-- Principles, checked independently of schema.sql.
open_tables AS (
  SELECT c.relname AS name FROM pg_class c
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p')
     AND (NOT c.relrowsecurity
          OR (c.relname NOT IN ('schools', 'user_roles')   -- these two have their own rules for this
              AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid AND p.polname = 'own_school' AND NOT p.polpermissive
                                 AND p.polcmd = '*' AND p.polroles = '{0}')))
)
SELECT 1 AS "no", 'same as schema.sql' AS "check", CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG' END AS result,
       CASE WHEN count(*) = 0 THEN '${rows.length} items compared' ELSE count(*) || ' differences, listed below' END AS detail
  FROM differences
UNION ALL
SELECT 2, 'every table asks for the school', CASE WHEN count(*) = 0 THEN 'OK' ELSE 'WRONG' END, COALESCE(string_agg(name, ', '), '')
  FROM open_tables
UNION ALL
SELECT 3, 'Postgres version', CASE WHEN current_setting('server_version_num')::int / 10000 = ${major} THEN 'OK' ELSE 'OTHER VERSION' END,
       current_setting('server_version') || ', check made with ${major}'
UNION ALL
SELECT 4, kind || ': ' || item, result, '' FROM differences
ORDER BY 1, 2;
`);
console.log(`check-schema.sql written: ${rows.length} items, Postgres ${major}`);
await db.close();
