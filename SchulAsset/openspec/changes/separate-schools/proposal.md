## Why

Other schools of the Stadt Marl may want to use SchulAsset. One shared database costs less than one per school and has to be updated only once, but today "admin" means admin of everything. Separating the schools is cheap and safe now, while there is no real data; after the pilot it would mean changing access rules around real pupil data.

The Stadt Marl has not decided yet. The change must therefore be complete and correct with a single school, so that the project can go live on its own without any further change.

## What Changes

- **New table `schools`** with the official school number (integer) and the name. The Martin-Luther-King-Schule is the only entry.
- **Every table gets the school number.** The database fills it in by itself; the pages never send it.
- **Every login belongs to one school.** Admins, Lehrkräfte and families reach only rows of their own school. This rule is added on top of the existing ones.
- **No mixing:** an iPad can only be assigned to a person of the same school.
- **Per school instead of global:** Leihvertrag versions and draft, Kürzel, the rule "never without an active admin". Serial numbers stay unique across all schools, because they are the families' user names.
- **The three Edge Functions check the school**, because they bypass the access rules.
- **With one school everything behaves as before.** No page needs to change, and an admin still never sees or enters a school number.

Not part of this change: names, logos, login links and legal pages per school (`school-folders`, next change), a page to manage schools, a view for the Stadt Marl, moving an iPad to another school.

## Capabilities

### New Capabilities
- `school-separation`: every row and every login belongs to exactly one school, and the database keeps the schools apart; complete with a single school

### Modified Capabilities
- `contract-versions`: versions are kept and read per school
- `admin-pupil-staff-import`: a Kürzel is unique within a school
- `login-management`: only logins of the admin's own school; the last active admin is counted per school
- `staff-accounts`: new logins belong to the school of the admin who creates them
- `ipad-portal-accounts`: only for iPads of the admin's own school
- `teacher-lookup-data`: finds only iPads of the own school

## Impact

- **New:** `supabase/schools.sql` (change, check, rollback, how to add a school), run once by hand; `supabase/read-structure.sql` (reads how the database is built, no personal data)
- **Changed SQL files**, so that running them again does not undo the separation: `teacher-lookup.sql`, `contract-versions.sql`, `portal-access.sql` (only its check)
- **Edge Functions:** `create-ipad-account`, `create-staff-account`, `manage-staff-account`, deployed again by hand
- **Pages:** no change expected; no new asset version needed
- **Live database:** there is only one, shared by the branch and the live site. The SQL must therefore keep the published pages and the old Edge Functions working. Free Supabase plan is enough.
- **Git:** developed on the branch `separate-schools`, merged into `main` at the end
