## Context

The app writes directly from the browser through the Supabase REST API, one request per write. supabase-js does not throw on a failed write; it returns `{ error }`, and the follow-up writes ignore it. `functions.invoke` behaves the same way, so the existing `.catch(...)` on the password reset does not catch a refused call.

| Action | Follow-up steps that are not checked today |
|---|---|
| `submitAssign` | invalidate terms, history |
| `submitRemoveOwner` | invalidate terms, password reset, history |
| `submitUebergabe` | status `handover_pending`, history |
| `submitRueckgabe` | history |
| `submitStatusChange` | history; if the assignment ends: invalidate terms, password reset, second history row |
| `submitAdminSchaden` | history |
| `submitAdminVerlust` | status `lost`, two history rows |
| `submitNewIpad` (`views/ipad-list.js`) | history (only written to the console) |
| Portal `acceptTerms`, `submitSchaden`, `confirmAcceptProtocol` | history |
| Portal `submitVerlust` | status `lost`, two history rows |

Already reported today: the main records, and the account creation in `submitAssign`.

## Goals / Non-Goals

**Goals:**
- No failed follow-up step goes unnoticed.
- The user never repeats an action whose main record is already saved (this would create a second report or protocol).
- History rows describe only what really happened.

**Non-Goals:**
- Atomic writes. If the browser is closed or loses its connection between two requests, a step can still be missing without a message.
- Repairing history gaps from the past.
- CSV import, status import and the other views.
- Changes to the content of history rows, except where a failed status update would make them untrue, and the wrong status in the row of a Lehrkraft assignment. Old rows stay as they are (append-only).

## Decisions

### 1. Browser-side check and retry, no database functions
**Chosen:** a small helper around the existing writes.
**Alternative:** one `SECURITY DEFINER` function per action, or history triggers. That is the only way to get real atomicity, but it means about ten SQL functions, moved permission checks and manual deploys. It can be done later; the helper does not stand in its way.

### 2. One shared helper file, `follow-up-writes.js`
- `runFollowUp(label, fn)` runs `fn`, and once more after about one second if it returned an error or threw. It returns `{ ok, label }` and logs the technical error to the console.
- `addHistory(row)` inserts into `ipad_history` with an `id` created in the browser (`crypto.randomUUID()`). If the first attempt was stored but its answer was lost, the second one fails with a duplicate key (`23505`), which counts as success. So a retry cannot create a second row.

`crypto.randomUUID()` needs HTTPS or localhost, which the QR scanner requires anyway. Task 1.1 checks that `ipad_history.id` is a `uuid`.

### 3. An update that changed no row is a failure for `ipads`
With RLS, a forbidden update returns no error and simply changes zero rows. Status updates therefore use `.select('id')`, and an empty result counts as failed. For `terms_acceptance` zero rows is normal (nothing was signed yet), so only a real error counts there.

### 4. Order and dependencies
- Status update first, then history. If the status update failed, the automatic status row is skipped, and the row about the report or protocol is still written with the iPad's unchanged status.
- All other steps are independent: one failure does not stop the rest, and all failures appear in one message.

### 5. Admin message
An `alert()`, like the existing one for a failed account creation. It appears after the page was refreshed, for example:

> Die Aktion wurde gespeichert. Bitte nicht wiederholen.
> Folgendes hat nicht geklappt:
> • Verlaufseintrag fehlt

| Failed step | Advice in the message |
|---|---|
| History | Note the action by hand; it cannot be added later in the app |
| Status `handover_pending` | None needed: the pupil can still sign, which sets the status to "in use" |
| Status `lost` | Set it with "Status ändern" |
| Terms, on assign | The old Leihvertrag still counts as signed: remove the assignment and assign again |
| Terms, on removal | The old Leihvertrag is still active; the next assignment resets it, so check it then |
| Password, on removal | The previous family can still sign in; the next assignment sets a new password |

In `submitAssign` the message comes before the password card, so the card stays the last thing on screen and the password is not lost.

### 6. Portal message
Families cannot repair anything, so they get one general text without technical details, from `translations.js`. It is shown in the success area of the damage and loss dialogs, and in a new notice on the main screen for the Leihvertrag and the protocols, whose dialogs close. The PDF download stays available.

### 7. Password reset is awaited
Removing an owner takes slightly longer; the button already shows its busy state.

## Risks / Trade-offs

- [The connection drops completely: the retry fails too] → The message still appears, because it needs no network.
- [`alert()` is plain] → Consistent with the existing code, and it cannot be overlooked.
- [Families see a message they cannot act on] → It says clearly that their report or signature is saved, and only asks them to tell the school.
- [Failures are hard to trigger by hand] → The tasks simulate them with request blocking in Firefox's developer tools.

## Migration Plan

Static files only: bump the asset version, then push with Marçal's OK. Rollback: revert the commit.
