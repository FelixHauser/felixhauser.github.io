## Why

Only Marçal and the coding agent know how SchulAsset is set up. If the Stadt Marl or another school takes it over, an IT person must be able to set it up, move it and keep it running without them.

## What Changes

- New file `SETUP.md`: one guide in German for an IT person who does not know SchulAsset or Supabase. Every step says **what** to do, **why**, and **how to check** that it worked.
- Parts:
  0. **Overview:** what belongs together, which part is needed for which purpose, checklist of accounts, rights and files
  1. **Supabase:** project, `schema.sql`, `check-schema.sql`, sign-in settings, the three Edge Functions, first school and admin
  2. **Website:** `supabase-config.js`, logo of the landing page, upload to any web server, HTTPS
  3. **First sign-in:** second step, page "Schule", first Leihvertrag, Systemprüfung, a complete trial with one test iPad
  4. **Moving an existing installation:** only the website, only the Supabase account, or everything; data, logins, second step, printed QR cards
  5. **Operation:** updates of the website, database and Edge Functions, backups, adding a school, lost phone, common errors
- Visual aids:
  - **Three diagrams** (Mermaid, drawn by GitHub from text): how browser, website and Supabase work together; a decision flowchart "Which part do I need?"; the order of the steps with their checks
  - **About four screenshots** in `setup/`, only where a setting is hard to find in Supabase
  - Tables for settings and errors
- A PDF can be made from the file on request; the Markdown file is the original.

Not part of this change: a setup wizard, changes of the app or the live database, the real move to other hosting, legal texts.

## Capabilities

### New Capabilities
- `setup-guide`: content, form and upkeep of the guide

### Modified Capabilities

None.

## Impact

- **New:** `SETUP.md`, folder `setup/` with the screenshots
- **Changed:** `CLAUDE.md` (keep the guide up to date), `TODO.md`; comments in `supabase/` if the guide shows that they are wrong
- **Test project:** `schulasset-test` is used to try the steps and deleted at the end, after Marçal's OK
- **Live website, live database:** unchanged
