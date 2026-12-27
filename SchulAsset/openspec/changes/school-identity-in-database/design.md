## Context

- `schools` has one row per school (number, long name). Everybody reads the own row, nobody writes through the API.
- `school-config.js` sets the short name (contract), long name (access card), Schulträger and logo path. `doc-generator.js` has the long name of the MLKS in the heading of the generated documents.
- The legal pages are plain files. They load no scripts from other hosts and work while Supabase is unreachable.
- The Leihvertrag already has a text format with headings and paragraphs (`contract-text.js`), which escapes everything else.

## Goals / Non-Goals

**Goals:** a school sets up its identity without files; a second school needs no change to the website; nothing beyond public information becomes readable without signing in.

**Non-Goals:** choosing a school before signing in, earlier versions of the legal texts, translations of them.

## Decisions

### 1. More columns in `schools`, no settings table
Everything exists exactly once per school. New columns: `short_name`, `address`, `authority`, `logo`, `privacy_text`, `imprint_text`, `updated_at`, `updated_by`. The existing `name` stays the long name. Later settings, for example the retention period, can be added the same way.

### 2. Who may write
Only an admin with the second step, only the own row, only these columns (column rights, plus a rule). Number, creation date, adding and deleting stay with the operator. A trigger enters who changed it and when. The e-mail of that person is only visible to the operator, because families can read the row, too.

### 3. The logo
PNG or JPEG. The browser scales it down to 600 pixels at most and turns it into text (data URL, like the contract PDF). The database refuses anything else and more than about 300 KB. SVG is not accepted, because it can contain scripts. Pages read it together with the names, never the long legal texts.

*Alternative:* Supabase Storage. Rejected: a second place with its own access rules for one small picture.

### 4. Landing page logo
`schulasset_logo.png` is named in the HTML. All pages with the sign-in card use it, so they never have to know the school. Portal, lookup and admin area leave the place empty until the school is known (no wrong logo for a moment) and use the file if there is none or reading fails.

### 5. Legal texts without signing in
One function, `school_legal_text(school number or nothing, which text)`, executable by everybody. It returns the long name and one text:
- with a number: that school's
- without a number: the only school's; with several schools nothing

The portal links carry the number (`datenschutz.html?schule=188876`). It is public, and the page needs no session. A school can also hand out this address.

The legal pages ask with a plain request, without the library from the other host. Without an answer they show the file's text, so they still work when Supabase is unreachable. If a number was given, a line says that this is the general text.

The function returns nothing else: no address book of schools, no logo, no editor names.

### 6. Placeholder
A school without a text gets the text of the file with the placeholder notice. The notice disappears as soon as a school's own text is shown. The page "Schule" shows which texts are missing.

### 7. The school in documents
Short name in the Leihvertrag as before, long name and address in the headings (the address of the MLKS is fixed in the code, too). Documents wait until the school has been read; if that fails, an error is shown instead of a document with a wrong or missing name.

**Signed contracts:** `terms_acceptance` gets the column `school_name`. A trigger fills it with the short name at signing, whatever the request says, and keeps it afterwards. Existing rows get the present name.

**Damage report:** the form `Schadensmeldung_fillable.pdf` has the school printed in it. The text is removed from the form once, and the app writes the short name at the same place. "Stadt Marl" on it stays: it is the form of the Stadt Marl. A Schulträger with another form is not part of this change.

### 8. Order of going live
1. SQL (the pages online do not notice it), 2. pages, 3. Marçal uploads the logo on the new page.

## Risks / Trade-offs

- **A legal text is overwritten without a copy** → the page offers to download the text; the note says to keep the approved version.
- **An admin publishes a wrong legal text** → visible at once to everybody. Preview before saving, and the change is logged with name and time.
- **The free project pauses when unused** → legal pages show the general text then.
- **Requests from everybody to one more function** → it only returns public text.
