## Why

The portal shows a family only what concerns it, but the database allows its login more. Someone who skips the page and sends their own requests can read the previous family's Leihvertrag (names, address, signature), change signed documents and write false history entries. This was checked on 2026-12-27 with the real rules in a local test database. It must be closed before the first real pupil data goes in.

## What Changes

For portal logins (`<serial>@schulasset.local`) the database itself enforces:

- **Only the current assignment:** Leihvertrag, Übergabe- and Rückgabeprotokoll of earlier families are no longer readable.
- **Sign once:** a family can sign a prepared protocol of its assignment once. Condition, accessories and all other entries stay as the school wrote them. A signed Leihvertrag cannot be changed or signed a second time.
- **Loss report changes only the status:** "In Verwendung" → "Verloren". Assignment and all other iPad fields are protected.
- **Name and time come from the database** in signatures, reports and history entries of a family, not from its browser. A history entry needs the matching signature or report.
- **The full login address is checked,** not only the part before the "@".
- Unused table rights (`TRUNCATE`, `REFERENCES`, `TRIGGER`) are withdrawn from `anon` and `authenticated`.

Nothing changes for admins and Lehrkräfte, and the portal looks and works as before.

Not included: the planned larger changes to the database, rules for admins, and families' wording in reports (free text stays free).

## Capabilities

### New Capabilities
- `portal-data-access`: what a portal login may read and write in the database, independent of the portal page.

### Modified Capabilities

None. `report-person`, `contract-versions`, `return-protocol-download` and `follow-up-write-errors` keep their requirements and must still hold.

## Impact

- **Database:** one SQL script, `supabase/portal-access.sql` (policies, functions, triggers), with check and rollback; run once by Marçal. No columns change and no data is modified
- **App code:** none expected
- **Edge Functions:** none
- **Docs:** `supabase/db-changes.md`, `statusquo.md`, `TODO.md`
