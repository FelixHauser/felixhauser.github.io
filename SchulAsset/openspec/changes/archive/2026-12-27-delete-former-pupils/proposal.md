## Why

Data of pupils who left the school stays in the database for ever. It must be possible to delete it after a waiting period, with a backup for the records.

Documents and history entries belong to a pupil only through the name written in them. With two pupils of the same name the wrong documents could be deleted; the pupil page already mixes their history. A fixed link must exist before the first real data, because it is hard to add later.

## What Changes

- Every new document and history entry gets a fixed link to the pupil. The pupil page uses it instead of the name.
- Setting on the page "Schule": for how many years data of former pupils is kept (default 5).
- New page in the Verwaltung: pupils who have been inactive for longer than that; select some or all, download a backup (ZIP file with one PDF per pupil and one CSV list), confirm, delete.
- The backup contains everything with the real names. In the live history of the iPad, "gelöschte Person" stands in place of the name, because the iPad and its history stay.
- The database itself refuses to delete a pupil too early.
- Nothing is deleted automatically.

## Capabilities

### New Capabilities

- `former-pupil-deletion`: backup and deletion of former pupils after the waiting period
- `pupil-document-link`: documents and history entries are linked to the pupil, not only by name

### Modified Capabilities

- `school-config`: each school sets how many years the data is kept

## Impact

- Database: column `schools.retention_years`; column `pupil_id` in `terms_acceptance`, `uebergabeprotokoll`, `schadenmeldung`, `verlustmeldung`, `ipad_history`; triggers; one function for the deletion. SQL to be run once by Marçal.
- Pages: Verwaltung, page "Schule", pupil page, the places that write documents and history.
- `CLAUDE.md`: exception to "history is never changed". `SETUP.md`, `SETUP_EN.md` and both PDF files: section on operation.
- Not included: former Lehrkräfte and decommissioned iPads (`TODO.md`).
