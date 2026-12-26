# pdf-documents Specification

## Purpose
Signed documents must carry the right names: all generated PDFs show names and texts with all their letters, using a font from the project itself, and no document is made with wrong letters.
## Requirements
### Requirement: Names and texts are written correctly
All generated documents (Leihvertrag, Schadenmeldung, Verlustmeldung, Übergabeprotokoll, Rückgabeprotokoll) SHALL show names, addresses and free texts with all Latin, Greek and Cyrillic letters exactly as stored, for families and admins.

#### Scenario: Turkish name
- **WHEN** any of the five documents is made for "Ayşe Yıldız-Şahinoğlu"
- **THEN** the PDF shows exactly this name

#### Scenario: Description in another language
- **WHEN** a family describes the damage in Turkish or Polish
- **THEN** the Schadenmeldung shows the text with all its letters

#### Scenario: Name with split letters
- **WHEN** a name was imported from a file that stores ü as u and ¨
- **THEN** the document shows a normal ü

### Requirement: Unknown characters do not stop a document
Characters the font does not contain, such as emoji, SHALL be shown as an empty box, and the document SHALL still be made with the rest of the text.

#### Scenario: Emoji in a description
- **WHEN** a damage description contains an emoji
- **THEN** the PDF is made and only the emoji is replaced

### Requirement: No document with wrong letters
If the font cannot be loaded, the app SHALL NOT make a document and SHALL show a message that the download failed. Trying again SHALL be possible without reloading the page.

#### Scenario: Connection lost
- **WHEN** the font cannot be loaded
- **THEN** no file is saved and a message appears
- **AND** the next attempt loads the font again

### Requirement: Font is loaded only when needed
The font SHALL come from the project's own website and SHALL only be loaded when a document is made.

#### Scenario: Family only looks at the portal
- **WHEN** a family opens the portal without downloading a document
- **THEN** no font file for PDFs is loaded

