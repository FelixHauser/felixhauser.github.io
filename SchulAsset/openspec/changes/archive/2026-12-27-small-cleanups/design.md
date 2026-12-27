## Context

The points were found with `check-schema.sql` and while working on the Edge Functions. The app neither reads nor writes `portal_password_hash`. No code names one of the two serial number rules; duplicates are recognised by the error code 23505, which both rules give.

## Goals / Non-Goals

**Goals:** close the points in one go, with as little manual work as possible.

**Non-Goals:** new passwords for existing logins; changing how passwords are printed or typed.

## Decisions

- **Password format stays `Adjektiv-Nomen-Zahl`.** Families know it, and it can be read aloud. Longer word lists (at least 50 adjectives and 90 nouns, short, no ß, no words that sound alike or could offend) and four digits. Random numbers from `crypto.getRandomValues` without uneven distribution, as in `create-staff-account`.
- **One SQL script in one transaction.** It first checks that the column is empty and that no serial numbers differ only in upper and lower case; otherwise it stops and changes nothing.
- **The column is dropped, not renamed.** A name that suggests stored passwords only causes questions in a data protection check.
- **Keep the index on `upper(serial_number)`.** It includes the other rule. Exact searches on about 1000 rows are fast without the second index.
- **Rights of `service_role`:** the Edge Functions only read, insert, update and delete. `TRUNCATE` would also bypass the protection of published contracts and history.
- **One paste for script and check.** Marçal gets the script followed by the new `check-schema.sql`, so that the result shows at once whether everything is OK.
- **E-mail text as a file.** Supabase keeps it only as a setting; with the file, a new installation can use it. Neutral, without the name of a school, because there is one text for all schools.
- **Order:** SQL, function, e-mail text. They do not depend on each other.

## Risks / Trade-offs

- A function stops working with the new search path → all names in it are written with their schema; tested by creating logins and confirming a handover.
- Something unknown uses a withdrawn right → rollback lines are in the script; the live test covers logins, portal and lists.
- Supabase gives new tables these rights again → `check-schema.sql` shows it as ADDITIONAL.
