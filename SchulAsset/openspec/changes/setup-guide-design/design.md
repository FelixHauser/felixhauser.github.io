## Context

The guides are public on GitHub and written for IT people, also of other schools. The test plan is private. Both PDFs are made from Markdown.

## Goals / Non-Goals

**Goals:** same look as the test plan; both languages with the same content; readable on GitHub and as PDF.

**Non-Goals:** new or changed setup steps; screenshots of Supabase (its pages change often, and pictures could show details of the live project).

## Decisions

- **Letterhead:** logo and address of the Martin-Luther-King-Schule and the author's name and role, as in the test plan. They name the origin of the guide. One sentence on the first page says that other schools enter their own details in SchulAsset.
- **No private contact data:** no e-mail address and no phone number.
- **Diagrams as SVG files** in `setup-images/`, one per language. GitHub and the PDF show the same picture. What a diagram shows is also said in words.
- **Screenshots** come from the simulated app with invented names. English guide: same pictures, because the admin area is German only; the caption gives the meaning.
- **Prompts:** 20 rows per file, all names with `ZZ`, so that the Systemprüfung reminds of deleting them. The columns are taken from the import code and the prompts' columns are tested with the import.
- **Markings as bold words:** emojis look different on every computer.

## Risks / Trade-offs

- Name and role of the author become public in the guide → wanted by Marçal, to be confirmed before the start.
- Pictures get old when the app changes → few pictures, only where they help.
