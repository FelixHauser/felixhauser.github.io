## Context

`schema.sql`, `check-schema.sql` and task 1 of `operator-tasks.sql` were tried in the Supabase project `schulasset-test` on 2026-12-27. Not yet tried there: sign-in settings, Edge Functions, the website with another project, the first sign-in, moving data and logins. The repository is public.

## Goals / Non-Goals

**Goals:** an IT person gets from nothing to a tested installation with this file alone; every step in it was really carried out.

**Non-Goals:** explaining how to use the app; instructions for one particular web host; a wizard.

## Decisions

- **One Markdown file in the repository.** It changes together with the code, commands can be copied exactly, GitHub shows it with a table of contents. Word and PDF as originals would become outdated.
- **Diagrams as Mermaid text.** They can be changed like text and need no image files. Each diagram is also explained in words, for viewers that do not draw them.
- **Few screenshots.** Supabase changes its pages often. Menu paths are written out, so the guide also works without the pictures. Screenshots come only from the test project and show no key, password, QR code or real person.
- **SQL is not repeated in the guide**, it refers to the files. Copies would drift apart.
- **Hosting in general terms:** static files over HTTPS on any web server. GitHub Pages is only for testing and is not described as the target.
- **Moving: the simplest way first.** If Supabase allows handing the existing project to another organisation, address, keys, logins and data stay as they are. This is checked before the copy of data and logins is described. What cannot be moved is said clearly.
- **Printed QR cards contain the address of the website.** The guide explains what happens to them if the address changes, and the choice between a redirect and new cards.
- **Tried before written.** Steps on Supabase pages are done by Marçal, one at a time; everything else is tested by the agent. Statements about Supabase are checked against its current documentation. What could not be tried is marked in the guide.
- **Plan:** the test uses the free plan. The guide states its limits (e.g. pausing, backups) as facts for the operator.

## Risks / Trade-offs

- The guide becomes outdated → rule in `CLAUDE.md`: a change of setup steps is only finished when `SETUP.md` is changed.
- Moving logins may not work completely (passwords, second step) → tried with made-up logins; the fallback is described.
- A PDF needs the diagrams as pictures → tried once.

## Findings of task 1.1 (Supabase documentation, 2026-12-27)

- **Handing over a project** (Settings → General → Transfer project) keeps data, logins, Edge Functions, address and keys; no downtime between organisations of the same plan. Needs: Owner of the source organisation and member of the target one. It cannot change the region. → first choice for moving to the Stadt Marl; a copy with `supabase db dump` or `pg_dump` is only needed for another region or without access to the old account.
- **Old keys** `anon` / `service_role` end in "early 2027" (docs; the announcement says "late 2026, TBC"). The website uses the new publishable key. The three Edge Functions still read `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`; the replacements are `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS` (JSON, name `default`). → changed and old keys switched off on 2026-12-27 (`new-api-keys`); in a new project they can be switched off from the start.
- **E-mails:** without an own SMTP server Supabase sends only to members of the project's team, 2 per hour, on every plan. "Passwort vergessen?" therefore does not reach Lehrkräfte or admins outside the team. Own SMTP works on the free plan. → the guide needs a step for it.
- **Free plan:** paused after about 7 days with little activity (e-mail about a week before), can be resumed for 1 year; no automatic backups; two active projects per person. Paid plan: no pausing, daily backups of the last 7 days.
- **Region** is chosen once and cannot be changed. "Europe" as a general region can also be outside the EU → choose Frankfurt by name.
