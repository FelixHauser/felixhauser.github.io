## Context

- A version is a folder with `vertrag.md` (12 KB) and `vertrag.pdf` (125 KB), listed in `leihvertrag/versions.js` with two positions on the last page: signature and parent's name.
- Used by the portal (text, blank PDF, signed PDF), the admin area (signed PDFs, Verwaltung) and the lookup page (blank PDF).
- `check-contract.js` protects published files with fingerprints, but only when `bump-version.sh` runs.
- The change `version-leihvertrag` chose files because a version changes about once a year. The new reason against it: no work with server files during operation.
- The browser cannot write to the server, but it can write to the database.

## Goals / Non-Goals

**Goals:** a new version without files, programming or a push; mistakes are noticed before publishing; what was signed can never change.

**Non-Goals:** a text editor with formatting buttons; a general upload of documents.

## Decisions

### 1. One table, the PDF inside it
`contract_versions`: `id` (the version name), `body_text`, `pdf_base64`, `signature_pos`, `guardian_pos`, `updated_at`, `updated_by`, `published_at`, `published_by`. A row without `published_at` is the draft; there is at most one. The current version is the one published last.

**Alternative:** Supabase Storage. Meant for files, but it has its own access rules and is not part of a database backup. For one small PDF per year the table is simpler.

### 2. The database protects published versions
A trigger refuses every change and deletion of a published row, for every role. It also sets `published_at` and `published_by`, and refuses publishing if text, PDF or positions are missing or the text does not contain the version name. To repair something in an emergency, the trigger has to be switched off by hand in the SQL Editor.

### 3. Who may read and write
| | Published versions | Draft |
|---|---|---|
| Admin | read | read, change, delete, publish |
| Lehrkraft, family | read | nothing |
| Without login | nothing | nothing |

The contract contains no personal data. Lehrkräfte get their first table policy with this; it covers this table only.

### 4. Which version a family can sign
`guard_portal_terms()` accepts the current version, or one that was replaced less than 24 hours ago. So a family that has the dialog open while a new version is published can still sign what it read (existing requirement), but cannot choose an old contract.

### 5. Checking the PDF
In the browser with `pdf-lib`, which already fills the contract: it is a PDF without a password, at most 2 MB, with these text fields: `last_name`, `first_name`, `address`, `school_name`, `erz_last_name`, `erz_first_name`, `erz_address`, `accepted_at` and `seriual_number` (the spelling of today's PDF; `serial_number` is accepted too). A list shows each field with ✓ or "fehlt". Additional fields are allowed and keep their content, like the note about the digital signature today.

### 6. Where signature and parent's name go
Two **optional** fields in the PDF, `signature` and `guardian_name`, mark the places on the last page. If a field is there, its position is used and the field itself is removed from the finished document. If not, the position of the previous version is taken over, and the page says: "Position von Version … übernommen. Bitte in der Vorschau prüfen."

**Alternative:** typing numbers. That is what `versions.js` needs today and is hard to get right.

### 7. Editing the text
A plain text field with a short explanation of the few signs (`#`, `##`, `-`, `(1)`) and the placeholders, next to the preview made by the existing `contractTextToHtml()`. Warnings, which do not block: an unknown placeholder, or one that the current version has and the new text lacks. The editing starts with the text of the current version.

### 8. Preview with the real functions
Text and PDF preview use the same functions as the portal. For that, `generateLeihvertrag()` is split into "make the PDF" and "download it".

### 9. Two admins at the same time
Saving checks `updated_at`. If somebody else saved meanwhile, nothing is overwritten and a message says so.

### 10. Loading
`contracts.js` offers "current version" and "version by name" and keeps what it loaded. The portal loads the text first, then the PDF in the background, so that the link "Vertrag als PDF ansehen" opens at once; a link that has to load first would be blocked by the browser on iPads. If a contract cannot be loaded, signing stays impossible, as today.

### 11. A copy outside the database
Git no longer keeps the contracts. The page therefore offers text and PDF of every version for download.

### 12. Systemprüfung
A new line checks that a published version exists and that its PDF can be opened. Without it no family can sign.

## Risks / Trade-offs

- [Text and PDF differ] → A person compares them; the confirmation is required for publishing. The app cannot check it.
- [A mistake is noticed after publishing] → Publish a corrected version. Signatures given meanwhile keep the wrong one, as on paper.
- [The PDF was made with a program whose fields `pdf-lib` cannot fill] → Noticed by the check or in the preview, before publishing.
- [Opening a PDF from memory behaves differently on iPads] → Test on a school iPad before the folder is removed.
- [Pages are published before the contract is in the database] → Families could not sign. The order below avoids it.

## Migration Plan

The local pages work with the real database, so the contract can be moved before anything is published.

1. SQL step 1: table, rules, trigger. The live site does not notice it.
2. On the local page: add and publish 2.1_2025 with the files from the folder. Compare text and PDF with the fingerprints in `checksums.json`; they must be identical. The PDF of 2.1_2025 has no position fields and there is no previous version, so the positions from `versions.js` are entered once by Claude's script in the test window, after Marçal signed in there.
3. SQL step 2: a family can only sign a valid version. The live site signs 2.1_2025, which is valid.
4. Publish the pages. The folder is still there.
5. After the tests on the live site and on a school iPad: remove the folder, the list and the check script.

Rollback: before step 5, revert the commit; the old pages use the folder. SQL step 2 has its own rollback. The table can stay.
