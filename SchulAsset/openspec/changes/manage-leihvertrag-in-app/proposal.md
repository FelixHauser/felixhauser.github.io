## Why

A new version of the Leihvertrag needs a new folder, an entry in a list with measured positions, a script and a push. Once the app is running, the school wants to deal with server files as little as possible. The change should come before the first real family signs, while there are only test signatures.

## What Changes

- **New page "Leihvertrag"** in the admin area, opened from Verwaltung → Schule: instructions, the current version, a draft of the next one, and all earlier versions.
- **New version as a draft:** version name, contract text (starting with the current text) and the fillable PDF. It can be saved, changed and discarded until it is published.
- **The PDF is checked when it is chosen:** missing form fields are named. The page explains how the PDF must be set up and offers the current one as a starting point.
- **Preview:** the text as families see it, and the PDF filled with sample data and a sample signature.
- **"Veröffentlichen"** after confirming that text and PDF say the same. From then on, new signatures use this version. Published versions can never be changed or deleted.
- **Contracts are stored in the database.** Version 2.1_2025 is moved there, then the folder `leihvertrag/`, its list and `check-contract.js` are removed.
- **A family can only sign a version that is valid,** checked by the database.

Unchanged: families who signed keep their version and are not asked again; one signature field for both; the contract is German.

Not included: creating a PDF from the text, comparing text and PDF automatically, withdrawing a published version, editing other documents or the legal pages.

Decided (Marçal, 2026-12-27): the PDF is the official document of the Stadt Marl, prepared by the school with the same field names as today. The text for the screen is edited in the app.

## Capabilities

### New Capabilities
- `contract-management`: preparing, checking, previewing and publishing a version of the Leihvertrag in the admin area.

### Modified Capabilities
- `contract-versions`: versions are stored in the database instead of files, and the database protects them instead of a script.
- `school-config`: the section "Schule" stays read-only for the school's identity, but leads to the Leihvertrag page.
- `portal-data-access`: a family can only sign a valid version.

## Impact

- **New files:** `contracts.js` (loads versions), `views/contract.js` (page), `supabase/contract-versions.sql`
- **Changed code:** `doc-generator.js`, `portal.js`, `portal.html`, `lookup.js`, `lookup.html`, `admin.html`, `admin.js`, `admin.css`, `views/admin-panel.js`, `bump-version.sh`
- **Removed at the end:** `leihvertrag/`, `check-contract.js`
- **Database:** one new table with access rules and a trigger; the check in `guard_portal_terms()` is extended (two SQL steps, run by Marçal)
- **Size:** about 180 KB per version, stored once
- **Docs:** `supabase/db-changes.md`, `statusquo.md`, `TODO.md`. The schema export follows after this change
