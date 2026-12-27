## Why

Former pupils can be deleted after the waiting period. Former Lehrkräfte and decommissioned iPads still stay in the database for ever.

## What Changes

- Former Lehrkräfte: the same way as pupils (list, ZIP backup, confirmation, deletion; "gelöschte Person" in the history of the iPads).
- Decommissioned iPads: the same way; the iPad is deleted with its whole history and its portal login.
- An iPad can only be deleted when no pupil and no Lehrkraft who had it is stored any more. Otherwise contracts and protocols would disappear before their time.
- Every iPad gets the date since when it is decommissioned, set by the database.
- History entries and reports about Lehrkräfte get a fixed link, as for pupils.
- One waiting period for all three, the existing setting on the page "Schule".

## Capabilities

### New Capabilities

- `old-data-deletion`: backup and deletion of former Lehrkräfte and decommissioned iPads

### Modified Capabilities

- `school-config`: the period also applies to Lehrkräfte and iPads

## Impact

- Database: `ipads.decommissioned_since`; `staff_id` in `ipad_history`, `schadenmeldung`, `verlustmeldung`; triggers; two functions. SQL to be run once by Marçal.
- Pages: `views/former-pupils.js` becomes one page for the three kinds; Verwaltung; page "Schule"; the places that write history after an assignment has ended.
- `SETUP.md`, `SETUP_EN.md`, both PDF files, `CLAUDE.md`.
