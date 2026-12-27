## Why

At the end of the school year the leaving classes return their iPads, one class per day. Today each return needs several places in the app: create the Rückgabeprotokoll, let the family sign it in the portal, end the assignment, then set the pupil to "nicht aktiv" on another page. In practice pupil and iPad are in front of the admin at the same moment, so everything can be finished on the spot in about two minutes.

Chargers and cables are often not returned. The app does not record this. Worse, every Rückgabeprotokoll says that iPad, Schutzhülle, Tastatur, Netzgerät and Netzkabel were returned, even if parts are missing.

## What Changes

- **New page "Rückgabe Abgänger"** in the admin sidebar, made for a row of pupils: scan or type the serial number, record the condition, let the pupil sign on the same device, finish, next pupil.
- **One button finishes the return:** it saves the signed Rückgabeprotokoll, ends the assignment, locks the portal access, sets the iPad to "Zu löschen" and the pupil to "nicht aktiv" from today, and writes the history.
- **If the family already signed in the portal** for this assignment, that protocol is used and no second signature is asked for.
- **Signed Rückgabeprotokolle can be downloaded from the iPad's history**, also after the iPad has a new owner. Today they can no longer be reached then.
- **Checklist of the accessories** (Schutzhülle mit Tastatur, Netzgerät, Netzkabel) in every Rückgabeprotokoll, on the new page and in the normal dialog. Nothing is ticked in advance.
- **The protocol says what is missing:** page, portal and PDF list the returned and the missing parts, and this is what is signed.
- **New tab "Fehlendes Zubehör"** under "Pending": who has not returned what, also former pupils, with "Nachgereicht" and a CSV download.
- "Zuweisung aufheben" and signing in the portal stay as they are, for pupils who stay at the school.

Not included: Lehrkräfte (their login must be locked too), returns from a CSV list, wiping the iPad, accessories in the Übergabeprotokoll, sending documents by e-mail.

Decided (Marçal, 2026-12-27): the pupil's signature is enough. This page replaces the planned "School-year bulk actions".

## Capabilities

### New Capabilities
- `leaver-return`: the page for returning an iPad when a pupil leaves the school.
- `return-protocol-download`: signed Rückgabeprotokolle stay available in the iPad's history.
- `missing-accessories`: which accessories were returned, what the protocol says about it, and the list of missing parts.

### Modified Capabilities

None. The rules of `person-active-status` (nobody with an iPad becomes inactive) and `follow-up-write-errors` (failed steps are retried and reported) apply unchanged.

## Impact

- **New file:** `views/leaver-return.js`
- **Changed code:** `doc-generator.js`, `portal.js`, `translations.js` (checklist in the protocol), `views/meldungen.js` (tab), `admin.html` (sidebar entry, signature library, script), `admin.js` (page, step messages), `admin.css`, `views/ipad-detail.js` (history download), possibly `views/schnellsuche.js` (scanner shared)
- **New library in the admin area:** `signature_pad` 4.1.7, the version the portal already uses
- **Database:** four new columns on `rueckgabeprotokoll` (one SQL script, run by Marçal). No change to access rules or Edge Functions expected; to be confirmed with test data on the real database
- **Docs:** `statusquo.md`, `TODO.md`
