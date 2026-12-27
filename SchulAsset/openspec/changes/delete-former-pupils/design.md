## Context

A pupil who leaves becomes inactive with a date (`inactive_since`) and cannot have an iPad. Of the documents, only `rueckgabeprotokoll` has a `pupil_id`. `ipad_history` is append-only; admins have no right to change or delete its rows.

## Goals / Non-Goals

**Goals:** delete by hand and in bulk, only after the period, only after a backup; no mix-up of pupils with the same name.

**Non-Goals:** automatic deletion; Lehrkräfte; iPads; restoring a deleted pupil from the backup; storing the backup in SchulAsset.

## Decisions

**Link filled in by the database.** A trigger sets `pupil_id` from the present assignment of the iPad when a row has none. For families it always does so, whatever the page sends. Entries written after the assignment has ended ("returned") get the link from the page. A link to a pupil of another school is refused.

**Existing rows** get the link only where the name fits exactly one pupil of the school. Rows that stay without a link are never deleted by this function.

**Deletion by one database function**, everything or nothing. It checks: admin with second step, own school, inactive, period over, no iPad. It then deletes the pupil's contracts, protocols and reports and the pupil. In the linked history rows it replaces the name (`assigned_to`, and `changed_by` where the family wrote the entry) by "gelöschte Person" and empties the free text, which may contain names. Date, event and status stay. This is the only exception to the append-only rule; direct changes stay impossible.

**Backup made in the browser** with the existing document generators: one ZIP file with one PDF per pupil (master data, history, contracts, protocols, reports; all iPads the pupil had) and one CSV with the master data of all. One file per pupil, so that a single pupil can be found and removed later. The ZIP is written without compression by a few lines of our own, so no new library is needed. If one document cannot be made, there is no backup and no deletion. At most 100 pupils per run; the number is checked in the tests.

**The database cannot know whether the file was saved.** So the page unlocks the deletion only after the download, for exactly the selected pupils, and after the admin has confirmed it. The page also sends the number of documents in the backup; if it is no longer right, the database refuses.

**Period:** `inactive_since` plus the number of years, 1 to 30, default 5. Reactivating a pupil clears the date, so the period starts again later.

## Risks / Trade-offs

- Backups contain personal data and are outside SchulAsset → the page says so. Where and how long they are kept is decided by the school with its data protection officer.
- A shorter period makes many pupils deletable at once → still by hand and only after a backup.
- Backups of the database by Supabase contain deleted data until they expire → named in the guide.
- 5 years is a default, not legal advice → to be confirmed by the data protection officer.

## Migration Plan

1. SQL (columns, triggers, function), then the new check. The present website keeps working with it.
2. Website.
3. Rollback: SQL at the end of the file. Deleted pupils cannot be brought back.
