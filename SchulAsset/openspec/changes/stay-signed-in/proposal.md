## Why

An admin who is still signed in sees the sign-in form anyway when opening the sign-in page, and enters password and code again for nothing. "Abmelden" on one device also signs the admin out on all others. On a shared computer it is the other way round: whoever forgets "Abmelden" leaves the admin area open, even after the browser was closed.

## What Changes

- **New section "Anmeldung" in the Verwaltung** with the switch "Auf diesem Gerät angemeldet bleiben". It counts for this admin in this browser only.
  - **On:** the admin stays signed in until pressing "Abmelden", also after closing the browser. Meant for the own computer.
  - **Off (default):** the sign-in ends when the browser is closed. The next time, password and code are asked for.
- **The sign-in page forwards** an admin who is still signed in straight to the admin area.
- **"Abmelden" only signs out the device in use**, for admins and Lehrkräfte.
- **New action "Auf allen Geräten abmelden"** in the same section, for example after losing a computer.
- **A short network problem no longer signs an admin or a Lehrkraft out.** The page says so and offers to try again.

**Changes for admins:** today they stay signed in after closing the browser. After this change that has to be switched on once per browser.

Not part of this change: families (they sign in and out as before), the switch for Lehrkräfte, an automatic end after some days, signing out one particular other device.

## Capabilities

### New Capabilities
- `stay-signed-in`: how long an admin stays signed in on a device, forwarding from the sign-in page, signing out one or all devices

### Modified Capabilities
- `admin-panel`: new section "Anmeldung"

## Impact

- **Pages:** `account-pages.js`, `auth.js`, `login.html`, `admin.js`, `lookup.js`, `password.js`, `second-step.js`, `views/admin-panel.js`, `admin.css`; new text on the sign-in page only if needed, then in DE/EN/TR
- **Database, Edge Functions, Supabase settings:** no change. Nothing to run or deploy by hand
- **Free plan:** sufficient. Limits set by the server for the length of a session are a paid feature and are not used
