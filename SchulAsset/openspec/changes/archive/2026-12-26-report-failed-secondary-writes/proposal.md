## Why

Most actions save one main record (assignment, protocol, report) and then a few follow-up steps: the `ipad_history` row, a status update, the reset of the old Leihvertrag, the reset of the portal password. If a follow-up step fails, nobody is told. The history is the audit trail and must be reliable before real data goes in; two other cases are worse than a missing row:

- If the old Leihvertrag is not reset, the next pupil's iPad still counts as signed.
- If the portal password is not reset when an assignment is removed, the previous family can still sign in.

## What Changes

- Every follow-up step is checked. A failed step is tried once more automatically, without creating a duplicate history row.
- If it still fails, the user sees a message: the main action **is saved** and must not be repeated, and which step is missing.
  - Admin: German dialog naming each missing step and what to do about it.
  - Portal: a short message in the selected language (DE/EN/TR), asking the family to inform the school.
- History rows no longer claim something that did not happen: the "Status automatisch auf Verloren gesetzt" row is only written if the status was changed, and the portal only shows a new status that was saved.
- The password reset after "Zuweisung aufheben" and after a status change that ends the assignment is waited for and checked (today it runs unobserved).
- The history row of an assignment shows the status that was really set. Assigning an iPad to a Lehrkraft was logged as "Leihvertrag ausstehend" although the iPad is "in use".
- `statusquo.md`: correct the outdated note that `manage-logins` is not archived and not committed; record this change. `TODO.md`: add this item under Done.

Not included: making main record and follow-up steps one database transaction (see design.md).

## Capabilities

### New Capabilities
- `follow-up-write-errors`: how the admin area and the portal check, retry and report the steps that follow a saved main record.

### Modified Capabilities

None. The existing requirements of `admin-ipad-detail`, `ipad-portal-accounts` and `portal-localisation` stay as they are and continue to apply.

## Impact

- **New file:** `follow-up-writes.js` (shared helper), loaded by `admin.html` and `portal.html`
- **Changed code:** `views/ipad-detail.js` (7 actions), `views/ipad-list.js` (new iPad), `portal.js` (4 actions), `portal.html` (message area), `translations.js` (new keys in DE/EN/TR)
- **Docs:** `statusquo.md`, `TODO.md`
- **No** database, RLS or Edge Function change; nothing to deploy in Supabase
- Asset version must be bumped before the push
