## Context

- The SQL Editor shows only the result of the last statement and no notices. A failed statement in a transaction undoes everything.
- `guard_contract_version()` refuses to delete a published version, also in the SQL Editor.
- `note_decommissioned()` accepts an earlier date only without a login, so only in the SQL Editor.

## Goals / Non-Goals

**Goals:** nobody deletes more than they have seen, nobody locks themselves out, all or nothing.

**Non-Goals:** a button in the app; a backup; deleting a school.

## Decisions

- **Place:** `operator-tasks.sql`, where the other tasks done by hand are. No new file, no new function in the database: a function that deletes everything should not exist there.
- **Two parts:** part 1 changes nothing. Part 2 is one `DO` block and compares the typed numbers of pupils, Lehrkräfte, iPads and logins with the current ones. The numbers in the file are `-1`, so copying it without filling it in never deletes anything.
- **Admins by e-mail:** the admins to keep are typed in. It stops if one of them is not an admin of this school, or if none is named.
- **Only one school:** everything is limited to the school number. Logins of other schools are never touched. Portal logins (`@schulasset.local`) without any role are deleted, too, because they belong to no school.
- **Leihvertrag:** versions to delete are named, normally none. It stops if a name does not exist or if no published version would be left. Only for this step the trigger `guard_contract_version` is switched off and on again inside the same transaction, so an error leaves it switched on.
- **Order:** protocols, iPads (contracts, reports and history go with them), pupils, Lehrkräfte, logins, contract versions. The tables are locked first, so nobody adds anything meanwhile.
- **Result:** the last statement shows what is left and whether the trigger is on.
- **TASK 4** stops unless exactly one decommissioned iPad with a serial number starting with `ZZ` is found and the date is in the past.

## Risks / Trade-offs

- Run by mistake after go-live, TASK 3 would delete real data. → Commented out, two parts, typed numbers and e-mails, warning above it. Go-live also brings the plan with daily backups.
- Nothing can be brought back on the free plan. → The warning says so, and names the CSV export for anybody who wants to keep a list.
- Families and Lehrkräfte who are signed in at that moment can still have a page open for up to an hour. → They find no data, because the role is gone with the login.
