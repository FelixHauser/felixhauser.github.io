## Context

`delete-former-pupils` built the page, the backup, the ZIP file and `delete_former_pupils()`. A Lehrkraft can have an iPad, history entries and reports, but no contract or protocol. A decommissioned iPad has no assignment, but its row carries all documents of the people who had it.

## Goals / Non-Goals

**Goals:** the same steps and the same safety for all three kinds.

**Non-Goals:** automatic deletion; admin accounts without a Lehrkraft; replacing the e-mail address of an admin who wrote an entry in the history, or the Kürzel in protocols (they go with the pupil or the iPad).

## Decisions

**One page, three kinds.** The existing page gets the kind as a parameter; list, backup and confirmation are shared.

**Lehrkräfte.** Only when inactive for longer than the period, without an iPad and without a login. The login is deleted first with the existing action on the page of the Lehrkraft; the page says so and does not offer the person before.

**iPads.** Only with the status `decommissioned` for longer than the period, and only when no row of this iPad is linked to a stored pupil or Lehrkraft. So the order is: first the people, then the iPad. The page counts the iPads that still wait for this. What is left at that point (history without names, older documents without a link) is in the backup and deleted with the iPad.

**Date.** A trigger sets `decommissioned_since` when the status becomes `decommissioned` and clears it when it changes again. For iPads that are decommissioned already, the date comes from the last matching history entry, otherwise from the day the iPad was entered.

**Portal login of the iPad.** Deleted in the same database function, so that nothing is left behind. If the same iPad is entered again later, a new login is made as usual.

**Append-only history.** Second and last exception: the rows of a deleted iPad are deleted with it.

## Risks / Trade-offs

- A single pupil who stays for a long time keeps an old iPad in the database → intended; the documents belong to that pupil's period.
- Lost and stolen iPads are not offered → set them to "Ausgemustert" first.
- The database function must be allowed to delete a login in Supabase's own table → checked on the live project with a ZZ iPad.

## Migration Plan

SQL with check, then the website, then one run with a ZZ Lehrkraft and a ZZ iPad. Rollback of the structure at the end of the SQL file.
