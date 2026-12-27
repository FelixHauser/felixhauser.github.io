## Context

- Reports are saved in four places: `submitSchaden()` and `submitVerlust()` in `portal.js`, `submitAdminSchaden()` and `submitAdminVerlust()` in `views/ipad-detail.js`.
- Their PDFs are made in three places: directly after filing (`portal.js`), from the history (`downloadHistoryDoc()` in `views/ipad-detail.js`) and from the pending reports (`downloadMeldung()` in `views/meldungen.js`).
- Both admin downloads read the iPad's current pupil and the latest `terms_acceptance` row, even if that row is invalidated and belongs to an earlier family.
- `filed_by` is a single text. For reports by an admin it can be the admin's name, so it does not say whom the report concerns.
- The Leihvertrag already stores its names with the signature (`version-leihvertrag`).

## Goals / Non-Goals

**Goals:**
- The PDF of a report shows the same people today and in five years.
- One place in the code decides which stored data goes into the PDF.

**Non-Goals:**
- Repairing existing rows; storing PDF files; a new layout.

## Decisions

### 1. Five columns on each of the two tables
`person_first_name`, `person_last_name`, `erz_first_name`, `erz_last_name`, `erz_address`, all text and nullable. This follows the project rule that names are written into the record as text.

`person_…` instead of `pupil_…`, because an iPad can also belong to a Lehrkraft.

The pupil's own address is **not** stored: neither PDF shows it, and data that is not needed should not be kept.

**Alternative:** a link to the pupil's row. It would show later name changes and would break when the pupil is deleted.

### 2. What is stored is fixed when the report is saved
- **Portal:** pupil from `_ipad.pupils`, guardian from `_termsRow` (the valid Leihvertrag, already loaded).
- **Admin:** person from the open iPad (`pupils` or `staff`). The guardian is read from the valid Leihvertrag (`invalidated_at` is empty) when saving, and only if the iPad belongs to a pupil. If this query fails, nothing is saved and the dialog shows an error; the admin can try again. Saving without the guardian would leave a gap nobody notices.
- No signed Leihvertrag or no guardian entered: the guardian columns stay empty.

### 3. One function turns a stored row into PDF data
`doc-generator.js` gets `reportPdfData(row, serialNumber)` for both kinds of report. All three download places use it, so the two admin views can no longer differ. The portal builds its PDF from the same object it sent to the database.

The admin views no longer load the current pupil or the latest Leihvertrag for these downloads.

### 4. Reports without a stored name
The name field shows "(nicht gespeichert)", the guardian stays empty. This covers old reports and reports for an iPad that nobody had. The PDF is still made, because the damage or loss itself is recorded correctly.

**Alternative:** taking the name from `assigned_to` in the matching history row. It would work for many old reports, but all of them are test data and will be removed before go-live, so the extra code is not worth it.

### 5. No change to access rules
Families may already insert their own reports, admins may read all. The new columns belong to the same rows. The teacher lookup lists its fields one by one and does not show the new ones.

## Risks / Trade-offs

- [Pages are published before the SQL was run] → Filing a report would fail. The SQL is the first task; the empty columns do not disturb the old pages.
- [A family has the portal open during the upload] → The old page still saves a report without names; its PDF shows "(nicht gespeichert)". Acceptable before the pilot.
- [An admin has the iPad page open while somebody else assigns the iPad again] → The report could store the previous person. Rare; the dialog is short, and the same already applies to the history row.
- [More copies of personal data] → Only what the PDF shows. Noted in `TODO.md` for "export + delete".

## Migration Plan

1. Run the SQL. 2. Test locally. 3. Publish the pages after Marçal's OK.

Rollback: revert the commit. The columns can stay; removing them deletes the stored names.
