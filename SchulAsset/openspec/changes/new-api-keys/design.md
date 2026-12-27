## Context

Each function uses two clients: one with the public key and the caller's token (who is calling, which school), one with full rights for the logins. The new variables hold a JSON object with the keys by name; the first key is called `default`. Old and new keys work at the same time until the old ones are switched off.

## Goals / Non-Goals

**Goals:** the functions work without the old keys, proven by switching them off.

**Non-Goals:** the SDK `@supabase/server` recommended by Supabase. It would mean rewriting the checks of all three functions; reading the new keys is the documented small way.

## Decisions

- **Same small helper in each function**, `readKey(variable)`, returns the key `default` or stops with "Key … is missing". Functions are pasted into Supabase one by one and cannot share a file.
- **No silent return to the old keys.** Otherwise nobody would notice that the new ones are not used. If something goes wrong, the previous file is deployed again.
- **"Verify JWT" stays on.** All calls come from signed-in admins; the functions still check role, school and second step themselves.
- **Directly in the live project** (decision Marçal, 2026-12-27): it holds no real data yet, and the previous functions can be deployed again from Git (commit `2436ecd`).
- **Order live:** check that a secret key named `default` exists → deploy one function, try it → the other two → switch off the old keys → try again.

## Risks / Trade-offs

- The live project has no secret key yet → it is created with one click before the deployment; nobody needs to copy it.
- Something unknown still uses the old keys → switching off can be undone at once; the repository is searched before.
