## Context

- The Rückgabeprotokoll is created in `views/ipad-detail.js` and signed in the portal (`confirmAcceptProtocol()`), which stores `accepted_at`, `accepted_by` and `signature_url` in the row.
- `submitRemoveOwner()` ends an assignment: it frees the iPad, invalidates the Leihvertrag, locks the portal account and writes the history.
- `person-status.js` sets a pupil inactive, only if no iPad is assigned.
- The scanner is in `views/schnellsuche.js`, the signature field in `portal.js` (not loaded in the admin area).
- Admins may already read and write all tables involved.

## Goals / Non-Goals

**Goals:**
- One pupil after the other, on one device, without leaving the page.
- A signed protocol exists before the iPad is freed, and it can be found later.

**Non-Goals:**
- Replacing the normal return; Lehrkräfte; mass changes without the iPad in hand.

## Decisions

### 1. An own page, not an extension of "Zuweisung aufheben"
Three steps on one page: **scan → check → sign**. Because the page is only for leavers, no check box is needed and nobody becomes inactive by accident during a normal return. After finishing, a short confirmation stays visible while the page waits for the next serial number.

### 2. What the page accepts
The serial number must match exactly (ignoring case and surrounding spaces). Only an iPad assigned to a pupil can be returned here. Otherwise a message says why: unknown number, nobody has it, or it belongs to a Lehrkraft.

An iPad marked as lost or stolen that comes back is accepted, with a notice. Open damage and loss reports stay open.

### 3. The signature happens on the admin's device
During step 3 a full-screen view shows only this pupil's protocol and the signature field, so that no other pupil's data and no menu are on the screen. The summary shows name, serial number, condition, defects and accessories: the pupil signs what is recorded.

`signature_pad` is loaded in `admin.html` in the same exact version as in the portal. The few lines that open the field are written again in the new file; `portal.js` is not touched.

### 4. Order of the steps
The first two must succeed; the others follow with the existing `runFollowUp()` (one retry, failed steps are listed).

| # | Step | If it fails |
|---|---|---|
| 1 | Save the protocol with signature | Stop. Nothing has changed; entries and signature stay |
| 2 | End the assignment, status "Zu löschen" | Stop. Trying again does not create a second protocol |
| 3 | Invalidate the Leihvertrag | Continue and report |
| 4 | Lock the portal access | Continue and report |
| 5 | Set the pupil "nicht aktiv" from today | Continue and report |
| 6 | Write the history | Continue and report |

For step 1 the id of the protocol is created in the browser, as in `addHistory()`, so a repeated attempt is recognised. Step 2 only changes the iPad if it is still assigned to the pupil on the screen; otherwise somebody else changed it meanwhile and the page says so.

**Alternative:** one database function that does all steps together. Safer against a closed browser, but it needs SQL and cannot lock the portal access, which is done by an Edge Function.

### 5. Existing protocols of this assignment
- Signed in the portal: it is shown, step 3 is skipped.
- Created but not signed: its entries fill the form, and the same row is completed and signed.

### 6. Pupil with a second iPad
The return is completed, but the pupil stays active, because nobody with an iPad may be inactive. The confirmation names the other serial number. Returning that iPad then sets the pupil inactive.

### 7. Status "Zu löschen" for every returned iPad
It still holds the pupil's data, also when it is defective. The defect is in the protocol, and the confirmation reminds the admin of it.

### 8. Download from the history
The history entry gets the same time as the signature (`accepted_at`). The iPad page loads the times of all signed protocols of this iPad and shows the download button at the entries that match. This also works for protocols signed in the portal, because they already use one time for both.

### 9. Accessories as a short list of missing parts
Four new columns on `rueckgabeprotokoll` (the fourth, `pupil_id`, see 12):
- `missing_items text[]`: any of `huelle`, `netzgeraet`, `netzkabel`; an empty list means everything was returned; **NULL means not recorded** (protocols before this change)
- `missing_resolved_at timestamptz`, `missing_resolved_by text`: set by "Nachgereicht"

The parts are those of the Leihvertrag (Schutzhülle mit integrierter Tastatur, Netzgerät, Netzkabel) and are defined once in `doc-generator.js`, which portal and admin area both load. Codes instead of texts allow the portal to translate them.

**Alternative:** one yes/no column per part. Clear too, but a list is easier to show, filter and extend.

### 10. The signed content never changes
`missing_items` stays as it was signed. "Nachgereicht" only fills the two other columns and adds a history entry, so the PDF always shows what was signed. If only one of several missing parts arrives, the entry stays open until all are there.

### 11. PDF of old and new protocols
If `missing_items` is NULL, the PDF keeps its previous sentence, because that is what was signed. Otherwise it lists the returned parts and, under "NICHT zurückgegeben", the missing ones.

### 12. Tab "Fehlendes Zubehör"
It loads signed protocols with missing parts that are not resolved, together with the pupil's name stored in the protocol. For the address the protocol also stores a link to the pupil: a fourth column `pupil_id` (→ `pupils`, set to NULL when the pupil is deleted). The CSV uses the existing `csvCell()` rules.

## Risks / Trade-offs

- [Pages are published before the SQL was run] → Creating a Rückgabeprotokoll would fail. The SQL is the first task.

- [The pupil holds a device on which an admin is signed in] → Full-screen signature view without menu; the admin stays next to it. It is not a technical lock.
- [The browser closes between two steps] → Protocol and assignment are saved first; the rest can be completed by hand. Same limit as today.
- [Wrong pupil] → Name and serial number are shown in steps 2 and 3. A pupil can be set active again on the pupil page; the iPad has to be assigned again.
- [No connection in the room] → Nothing is saved in step 1, the entries stay on the screen.

## Migration Plan

1. Run the SQL. 2. Test. 3. Publish the pages with a new version number. Rollback: revert the commit; saved protocols stay valid and the columns can stay.
