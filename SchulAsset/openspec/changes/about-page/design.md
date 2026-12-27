## Context

`datenschutz.html` and `impressum.html` are public German pages with `legal.css` and a back link. Their text comes from the database per school. The credits are the same for every school.

Licences and authors were read from the packages in the versions used (2026-12-27):

| Project | Used for | Author | Licence |
|---|---|---|---|
| supabase-js 2.119.0 | database access | Supabase | MIT |
| html5-qrcode 2.3.8 | scanning QR codes | mebjas | Apache 2.0 |
| QRCode.js 1.0.0 | creating QR codes | davidshimjs | MIT |
| Signature Pad 4.1.7 | signatures | Szymon Nowak | MIT |
| jsPDF 2.5.1 | PDF documents | to be read from its licence file | MIT |
| pdf-lib 1.17.1, fontkit 1.1.1 | PDF forms and fonts | Andrew Dillon | MIT |
| Lucide 1.72.0 | icons | Lucide contributors; partly Feather, Cole Bemis | ISC / MIT |
| Liberation Sans | font in the PDFs | Google, Red Hat | SIL OFL 1.1 |

## Goals / Non-Goals

**Goals:** correct and complete credits; a page that needs no upkeep except when a library changes.

**Non-Goals:** a licence for SchulAsset itself; credits editable in the admin area; translation of the page.

## Decisions

- **Fixed text in the file, not in the database.** It is about the software, not about a school. The page needs no script except the back link and works without Supabase.
- **The school is named in the page.** This is the one exception to "never write a school's name into a page": it says where SchulAsset was made and stays the same if other schools use it. The heading "Entstehungsort" makes clear that it is not the school responsible for the website; that is in the Impressum.
- **No version numbers on the page.** They would be out of date after each update.
- **Links to the projects and `fonts/LICENSE.txt`** open in a new tab with `rel="noopener"`. The page itself loads nothing from other hosts.
- **Same look as the legal pages** (`legal.css`), with a small addition for the list, which must also fit a phone.

## Risks / Trade-offs

- A library added later could be missing on the page → the test compares the libraries loaded by the pages with the credits.
- The full name is public → wanted by Marçal; no e-mail address.
