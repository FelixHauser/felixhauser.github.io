## Why

Every family gets a printed copy of the signed Rückgabeprotokoll, handed out with the grades. In the return week about 30 pupils come per day (one class). Today each protocol has to be downloaded and printed on its own.

## What Changes

- **"Protokolle drucken" on the page "Rückgabe Abgänger":** choose a day (today by default), see the protocols of that day, download them as **one PDF** with one page per family, sorted by last name.
- **The list can be corrected** before the download: every entry has a check box, all are ticked in advance.
- Entries with missing accessories are marked in the list.

Decided (Marçal, 2026-12-27): every family gets a copy, not only those with missing parts.

Not included: sending by e-mail, sorting by class (the app does not know the class; one class comes per day), other documents.

## Capabilities

### New Capabilities
- `return-protocol-print`: one PDF with all Rückgabeprotokolle of a day.

### Modified Capabilities

None. The content of a single protocol (`missing-accessories`, `return-protocol-download`) does not change.

## Impact

- **Changed code:** `views/leaver-return.js`, `doc-generator.js`, `admin.css`
- **Database, access rules, Edge Functions:** no change
- **Docs:** `statusquo.md`, `TODO.md`
