## Why

Two documents still have "Marl" printed in them, and the Schulträger entered in SchulAsset appears nowhere. Another school also has no simple way to get the files: the project folder contains Marçal's Supabase address, the logo of his school and internal notes.

## What Changes

- **Schadensmeldung:** "Stadt Marl" and "Marl," are removed from the PDF form. SchulAsset writes the Schulträger and the town of the own school there.
- **Verlustmeldung:** the town before the date comes from the address of the school.
- **Page "Schule":** hints say where the Schulträger and the town appear.
- **Package:** `./make-package.sh` creates one ZIP file for another school, with a neutral logo and an empty `supabase-config.js`.
- **Setup guides:** the known limit about "Stadt Marl" is gone; the package is named.

## Capabilities

### New Capabilities

- `distribution-package`: what a package for another school contains and what it must not contain.

### Modified Capabilities

- `school-config`: Schulträger and town in the documents.

## Impact

- `doc-generator.js`, `school.js`, `views/school.js`, `document_templates/Schadensmeldung_fillable.pdf`, new `make-package.sh`, `setup-images/neutral-logo.png`, `.gitignore`, both setup guides and PDFs.
- No change of the database.
