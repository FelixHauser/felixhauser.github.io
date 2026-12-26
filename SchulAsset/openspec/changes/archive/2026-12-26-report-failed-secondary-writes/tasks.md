## 1. Shared helper

- [x] 1.1 Confirm that `ipad_history.id` is of type `uuid` (read-only check); if not, adapt design decision 2 first
- [x] 1.2 Create `follow-up-writes.js` with `runFollowUp()` and `addHistory()`, commented
- [x] 1.3 Load it in `admin.html` and `portal.html` after `supabase-client.js`
- [x] 1.4 Test the helper in Node with a fake client: success, retry succeeds, both attempts fail, thrown error, duplicate key on retry, update with zero rows

## 2. Admin area

- [x] 2.1 Add the admin message function (saved, do not repeat, list of failed steps with advice)
- [x] 2.2 `_invalidateTerms()` returns its error; add one checked helper for the portal password reset
- [x] 2.3 `submitAssign`: check the steps, message before the password card; log the status that was really set (Lehrkraft: `in_use`)
- [x] 2.4 `submitRemoveOwner` and `submitStatusChange`: check the steps, wait for the password reset
- [x] 2.5 `submitUebergabe` and `submitAdminVerlust`: check the status update, write history according to its result
- [x] 2.6 `submitRueckgabe`, `submitAdminSchaden` and `submitNewIpad` (`views/ipad-list.js`): check the history entry

## 3. Portal

- [x] 3.1 Add the new texts to `translations.js` in German ("Sie" form), English and Turkish
- [x] 3.2 Add the notice area to the portal main screen
- [x] 3.3 `acceptTerms` and `confirmAcceptProtocol`: check the history entry, show the notice
- [x] 3.4 `submitSchaden`: check the history entry, notice next to the success message
- [x] 3.5 `submitVerlust`: check the status update and history; set the local status only if it was saved

## 4. Checks

- [x] 4.1 Run `node check-translations.js` (no errors, no unused `portal.*` keys), then `node export-translations.js`
- [x] 4.2 Search `views/ipad-detail.js`, `views/ipad-list.js` and `portal.js` for writes whose error is still ignored
- [x] 4.3 Manual test, normal case: assign (pupil and Lehrkraft), Übergabe, Rückgabe, remove assignment, damage and loss report; history complete, no extra message — done 2026-12-26 as an automated test: real pages in Firefox (Playwright) with a simulated database
- [x] 4.4 Manual test, admin failure: block `*ipad_history*` in Firefox's developer tools and file a Schadenmeldung; the message appears and exactly one report exists
- [x] 4.5 Manual test, admin failure: block `*create-ipad-account*` and remove an assignment; the message warns about the old password — done 2026-12-26 as an automated test: real pages in Firefox (Playwright) with a simulated database
- [x] 4.6 Manual test, portal failure: block `*ipad_history*` and submit a report and a signature in DE, EN and TR — done 2026-12-26 as an automated test: real pages in Firefox (Playwright) with a simulated database

## 5. Documentation and release

- [x] 5.1 `statusquo.md`: correct the `manage-logins` notes (archived, committed as `9a1d8c8`), refresh the "Last updated" line and add this change and where to continue
- [x] 5.2 `TODO.md`: add this change under Done
- [x] 5.3 Run `./bump-version.sh`
- [x] 5.4 Commit and push only after Marçal's OK
