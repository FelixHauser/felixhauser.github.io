## Context

- `submitAssign()`, `submitRemoveOwner()` and `submitStatusChange()` in `views/ipad-detail.js` update the row by its id only. The page may be minutes old.
- The person pages ask with `.maybeSingle()`, which answers with an error when there are two rows. The error is ignored.
- `.info-value` in the portal cannot shrink inside its flex row, and the card hides what is too wide.

## Decisions

- **The condition is part of the UPDATE:** id, assigned pupil, assigned Lehrkraft and status must be the ones on the page; the changed row is asked back. No row means somebody was faster. The database handles two updates of one row one after the other and checks the condition again for the second, so exactly one wins. Reading first and then writing would leave a gap.
- **Order:** history, contract and password card only after a successful update, as today. The loser therefore never makes a card and never locks the winner's.
- **After a conflict:** close the dialog, load the page again, message: "Dieses iPad wurde inzwischen von jemand anderem geändert. Es wurde nichts gespeichert. Die Seite zeigt jetzt den aktuellen Stand."
- **New person typed in the dialog:** the person is saved before the assignment. In a conflict the message adds that the person now exists and can be chosen from the list, so nobody is created twice.
- **Person pages:** one shared function draws the list of iPads for both pages, one card each, sorted by serial number.
- **Portal:** the text stands below its label. Side by side, the label took the whole width on a 320 px phone. Very long words are broken. `escape-html.js` is already loaded in the portal.

## Goals / Non-Goals

**Goals:** the three weak points, and the same mistake where it stands right beside them.

**Non-Goals:** forbidding two iPads for one person; locking an iPad while an admin has it open; the protocols, which the admin creates from the page (a page that is out of date can still write the previous name into one).

## Risks / Trade-offs

- An iPad changed by the family meanwhile (contract signed, receipt confirmed) also stops the admin once. → Right: the page was out of date; the second try works.
