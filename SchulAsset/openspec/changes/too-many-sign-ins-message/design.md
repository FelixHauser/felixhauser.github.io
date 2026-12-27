## Context

`handleLogin()` (typed) and `_autoLogin()` (scanned card) in `auth.js` both call `signInWithPassword()` and show `login.errorInvalidCredentials` for every error. The second sign-in step already tells the cases apart (`secondStepErrorText()` in `account-pages.js`), but in German only.

## Goals / Non-Goals

**Goals:** the message names the real reason, the same for both ways of signing in.

**Non-Goals:** raising the limit; the messages of "Passwort vergessen?" and of the second step.

## Decisions

- One small function in `auth.js` turns the error into a text; both ways use it.
  - `error.status === 429`: too many sign-ins
  - `error.name === 'AuthRetryableFetchError'`: no connection, or the server does not answer
  - everything else: the message of today
- The status is checked, not the English text of the error, because Supabase may change that text.
- No automatic second try. Many devices trying again by themselves would keep the limit reached.
- After a scanned card the normal form appears, as today. The serial number and the password stay out of the address bar and the form, so the family scans the card again.
- A locked account keeps the general message. The page does not tell strangers whether an account exists.

## Risks / Trade-offs

- "It is not your password" is shown although the password was not checked. → True for this refusal; a wrong password gets its own message at the next try.
- The Turkish text was not checked by a native speaker. → Goes on the list for the EN/TR review.
