## Why

Nothing on the website says who made SchulAsset, that it was made at the Martin-Luther-King-Schule, or which open-source projects it uses.

## What Changes

- New public page "Über SchulAsset" (`ueber.html`), German only like Datenschutz and Impressum. It says:
  - **Konzeption, Design und Architektur:** Marçal Casas Cartagena (website and database)
  - **Entstehungsort:** Martin-Luther-King-Schule, Marl
  - **Technik und Programmierung:** HTML, CSS and JavaScript; PostgreSQL database (Supabase); programmed in Visual Studio Code with the AI agent Claude (Anthropic) following human guidelines
  - **Open-Source-Komponenten:** every library and the font in the PDFs, with authors, licence and a link to the project
  - The wording is formal and neutral, without thanks.
- Links to it next to Datenschutz and Impressum on the sign-in page and in the family portal (label in DE, EN, TR), and at the bottom of the admin sidebar.

Not on the page: the hosting (GitHub Pages is only for testing), an e-mail address, the employer in the legal sense.

## Capabilities

### New Capabilities
- `about-page`: content of the page, where it is linked, complete open-source credits

### Modified Capabilities
- `school-config`: the about page may name the school where SchulAsset was made

## Impact

- **New:** `ueber.html`
- **Changed:** `legal.css`, `login.html`, `portal.html`, `admin.html`, `admin.css` if needed, `translations.js`
- **Database, Edge Functions:** none
