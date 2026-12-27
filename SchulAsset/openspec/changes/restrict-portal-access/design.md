## Context

- The browser talks directly to Supabase, so only database rules protect the data.
- All access rules of a family compare the iPad's serial number with the part of the login address before the "@". They choose rows, not columns, and do not look at the assignment.
- Admins and families have the same database role (`authenticated`). Column rights would therefore also restrict admins.
- The iPad history finds the document of an entry by **exactly equal times** (`accepted_at` / `filed_at` = `changed_at`, `views/ipad-detail.js`). Today the portal sends the same time for both.

## Goals / Non-Goals

**Goals:** a portal login can do in the database what the portal offers, and nothing else. Portal and admin pages keep working without code changes.

**Non-Goals:** a new table structure; protection against a wrong admin; checking free text.

## Decisions

### 1. One function says which iPad a login belongs to
`portal_ipad_id()` returns the iPad only if the full address is `<serial>@schulasset.local` (ignoring case) and the iPad is assigned to a pupil. All family rules use it. It is `SECURITY DEFINER` with a fixed `search_path`, and takes no parameter, so it cannot be asked about other iPads.

After a return the login therefore sees nothing. Its password is already replaced at that moment.

### 2. Reading: only the current assignment
| Table | Visible to the family |
|---|---|
| `ipads`, `pupils` | own iPad and its pupil |
| `uebergabeprotokoll`, `rueckgabeprotokoll` | `created_at` ≥ `assigned_date` (the rule the portal already uses) |
| `terms_acceptance` | not invalidated **and** `accepted_at` ≥ `assigned_date` |

The Leihvertrag needs both conditions: if invalidating failed during an assignment, the old contract must still stay hidden.

### 3. Writing: policies choose the rows, triggers protect the content
`BEFORE` triggers check or fill the values of a family:

| Action | Rule |
|---|---|
| Sign a protocol | only if unsigned; only `accepted_at`, `accepted_by`, `signature_url` may differ; a signature is required |
| Sign the Leihvertrag | insert only, and only if no valid one exists; pupil's data from `pupils` |
| Report damage or loss | person from `pupils`, guardian from the valid Leihvertrag; "resolved" stays empty |
| Report a loss | status `in_use` → `lost`; a repeated attempt (`lost` → `lost`) is accepted; every other column must be unchanged |
| History entry | only the five kinds the portal writes; name, status and time are set |

Refusals raise an error, so the portal shows its normal error message instead of pretending success.

**Alternative:** database functions such as `sign_protocol()` instead of table writes. Also clean, but portal and SQL would have to be published at the same moment and tested again completely.

### 4. History time is copied from the document
The trigger takes the time of the newest matching document of this assignment (Leihvertrag, protocol or report) instead of `now()`. Otherwise the times would differ and the download buttons in the history would fail. Without a matching document the entry is refused. Times are stored in milliseconds, as before.

### 5. The triggers only act on families
They act when the request runs as `authenticated` and the caller is not an admin. They run with the caller's rights, so two cases pass unchanged:
- Edge Functions and the SQL Editor (other database roles)
- the existing trigger that sets the iPad to "In Verwendung" after the Übergabeprotokoll is signed. It runs as the owner, although the family caused it

### 6. Unused rights are withdrawn
`TRUNCATE`, `REFERENCES` and `TRIGGER` cannot be used through the Supabase API today. They are removed as a precaution, because `TRUNCATE` ignores row rules.

## Risks / Trade-offs

- [A rule is too strict and the portal stops working] → Local tests with the real rules, then a run with the test iPad on the real database; rollback script ready
- [`assigned_date` comes from the admin's device; if its clock is ahead, a document made directly afterwards is hidden until then] → Same limit as today for protocols; now also for the Leihvertrag. School devices set their clock automatically
- [Answer to a signature is lost and the family presses again] → An error appears although the signature is saved; after reloading, the portal shows it as signed
- [A PDF downloaded directly after signing shows the time of the device] → Same day in practice; after reloading it uses the stored time
- [A session of the previous family that is still open can last up to an hour after the password change] → It could see the new assignment if the iPad is passed on within this hour. Existing limit, not changed here
- [Larger database plans] → The rules are in one file and can be adapted with them

## Migration Plan

1. Test the script locally. 2. Marçal runs it (one transaction: all or nothing). 3. Check with the test iPad on the live site. Rollback: PART 3 of the script restores the previous policies and rights and removes functions and triggers. No order with the pages is needed, because no page changes.

## Open Questions

- Marçal's larger plans for the database are not known yet. If they change the login or the tables, the rules should be adapted before step 2.
