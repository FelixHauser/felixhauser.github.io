## Why

Writing the test plan showed three weak points. They are fixed before the test days, so that the colleagues do not report what is already known, and so that two admins can hand out iPads at the same time.

## What Changes

**1. Two admins, one iPad**
- "Zuweisen" is saved only if the iPad is still as the admin sees it. Otherwise nothing is changed, a message says so, and the page shows the current state. No access card appears.
- The same for "Zuweisung aufheben" and "Status ändern". Today an old page could take the iPad away from a pupil who got it a minute ago, and end the pupil's Leihvertrag.

**2. A person with two iPads**
- The page of a pupil shows every iPad the pupil has. Today it says "Kein iPad zugewiesen" as soon as there are two.
- The same for the page of a Lehrkraft.
- If the iPads cannot be loaded, the page says so instead of "Kein iPad zugewiesen".

**3. Long text in the portal**
- Accessories, defects and all other details of a protocol are shown completely on a phone, with line breaks.
- Text that an admin typed there (Kürzel, defects, accessories) is shown as text. Today the portal would treat `<b>` in it as formatting.

## Capabilities

### New Capabilities

- `person-current-ipads`: which iPads the page of a pupil or a Lehrkraft shows

### Modified Capabilities

- `admin-ipad-detail`: an iPad changed meanwhile is not overwritten
- `portal-layout`: details of a protocol are completely readable
- `admin-output-escaping`: also applies to the protocol details in the portal

## Impact

`views/ipad-detail.js`, `views/pupil-detail.js`, `views/staff-detail.js`, a small shared part for both person pages, `portal.js`, `portal.css`, new version number of the files, section 5 of the test plan. No change of the database, the Edge Functions or the setup guides.
