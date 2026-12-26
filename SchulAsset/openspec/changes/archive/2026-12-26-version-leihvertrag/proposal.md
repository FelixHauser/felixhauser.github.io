## Why

Families do not see the contract they sign. The portal shows a five-point placeholder summary; after signing, the app puts their signature on the four-page contract of the Stadt Marl ("V.2.1_2025"), which was never shown to them. Neither can be traced later:

- Every signature is stored as version "1.0", a version that does not exist, whatever text was shown.
- The signed PDF is not stored. It is generated again at each download from the PDF template of that day. Once the template is replaced, old signatures appear under the new text.
- It is also filled with the name of the pupil who has the iPad **at that moment**. If an old contract is downloaded from the history after the iPad was passed on, it shows the new pupil's name with the previous family's signature.

This must be solved before the first real family signs, because it cannot be repaired afterwards.

## What Changes

- **The portal shows the full contract**, the same text as the PDF, before the signature. Without the text, signing is not possible.
- **Contract versions as files:** each version has its own folder with the text for the screen (`.md`) and the fillable PDF. A short list says which version is current. A new contract means a new folder; existing folders are never changed.
- **The signature is stored with the version that was on the screen**, and with the pupil's name and address at that moment.
- **Downloads use the signed version and the stored names**, for families and admins, also years later.
- **A check before every upload** (`check-contract.js`, called by `bump-version.sh`) stops if a published version was changed or a file is missing.
- **Verwaltung shows** the current version and since when it applies.

Not included: an editor in the browser (a static site cannot save files), asking families who already signed to sign a new version, translations of the contract, further signatures. Decided: one signature field is enough (pupil and parent both sign in it, an instruction says so), and a new version only applies to families who have not signed yet.

## Capabilities

### New Capabilities
- `contract-versions`: contract versions as files, what is shown and stored when signing, what the signed PDF contains, and the protection of published versions.

### Modified Capabilities

None. `teacher-lookup` keeps its link to the current template and its version display.

## Impact

- **New files:** `leihvertrag/versions.js`, `leihvertrag/2.1_2025/` (text and PDF), `contract-text.js` (display), `check-contract.js`, `leihvertrag/checksums.json`
- **Changed code:** `portal.html`, `portal.js`, `portal.css`, `doc-generator.js`, `views/ipad-detail.js`, `lookup.js`, `lookup.html`, `admin.html`, `views/admin-panel.js`, `translations.js`, `bump-version.sh`
- **Database:** three new columns on `terms_acceptance` (one SQL command, run by Marçal). No RLS or Edge Function change
- **Needs a person:** Marçal compares the on-screen text with the official PDF once
- **Docs:** `statusquo.md`, `TODO.md`, `supabase/db-changes.md`
