## Context

Name, short name, address, Schulträger and logo are in the table `schools`. The address is one text with several lines.

## Goals / Non-Goals

**Goals:** no document names a town or Schulträger that was not entered by the school; one command makes the package.

**Non-Goals:** building the database without the Supabase page. It would need the database password or a secret key, and these must never be in a website. `schema.sql` is pasted once instead.

## Decisions

- **Town from the address:** the text after the five-digit postal code. No new column and nothing to enter again. Without a postal code the documents show only the date.
- **PDF form:** only the two fixed texts are taken out. All form fields keep their names and places. The texts are drawn at the same places, so the form looks the same for the Stadt Marl.
- **Long Schulträger:** if the name does not fit left of the school's box in a readable size, it is written above the box.
- **Package from a copy:** the script never changes the project folder. It copies the files known to git, leaves out `.claude/`, `openspec/` and itself, and replaces `supabase-config.js` and the logo. It stops if the address of the own Supabase project is still somewhere in the copy.
- **`supabase/db-changes.md` and `supabase/changes/` are part of the package:** the setup guide needs them for updates.

## Risks / Trade-offs

- An address with an unusual form gives no town → hint on the page "Schule".
