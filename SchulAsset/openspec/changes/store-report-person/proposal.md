## Why

A Schadenmeldung or Verlustmeldung does not store whom it concerns. When an admin downloads the PDF later, the app fills in the pupil who has the iPad **at that moment** and the guardian from the **latest** signed Leihvertrag. Once an iPad has been passed on, an old report therefore names the wrong family:

- The name is that of the new pupil, or missing if nobody has the iPad.
- The guardian's name and address can belong to a different family than the pupil, for example while the new family has not signed yet.

These documents can go to the Stadt Marl, an insurance or the police. Missing data cannot be added reliably later, so this must be solved before the pilot.

## What Changes

- **Each new report stores the person and the guardian** as they are when it is filed: first and last name of the person who has the iPad (pupil or Lehrkraft), and the guardian's name and address from the valid Leihvertrag. This applies to reports by families and by admins.
- **Every later download uses only the stored data**, from the history of an iPad and from the list of pending reports.
- **Reports without stored data** (all reports so far, which are test data) show "(nicht gespeichert)" as the name and no guardian. They never show the current family.
- **Reports for an iPad of a Lehrkraft** show the name of the Lehrkraft. Until now the name was missing.

Not included: filling in old reports afterwards, storing the finished PDF, changes to the forms, to the layout of the PDFs or to the teacher lookup.

## Capabilities

### New Capabilities
- `report-person`: whose data is stored with a damage or loss report, and which data its PDF shows.

### Modified Capabilities

None. `pdf-documents` (letters and font) stays as it is.

## Impact

- **Changed code:** `portal.js`, `views/ipad-detail.js`, `views/meldungen.js`, `doc-generator.js`
- **Database:** five new, empty columns each on `schadenmeldung` and `verlustmeldung` (one SQL script, run by Marçal). No change to RLS policies or Edge Functions
- **Personal data:** the guardian's name and address are now also stored with a report. The later "export + delete" must cover them
- **Docs:** `supabase/db-changes.md`, `statusquo.md`, `TODO.md`
