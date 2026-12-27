## Context

- Supabase keeps the session in the browser's `localStorage`, shared by all tabs. It renews itself and has no end date on the free plan. The level "password and code" (`aal2`) belongs to the session, so staying signed in also means no new code.
- `login.html` never looks for an existing session. `admin.html` does, so a bookmark to `admin.html` already works today.
- `signOut()` without a parameter ends all sessions of the login on all devices.
- `admin.js` and `lookup.js` also sign out if the role could not be read, for example without a connection.

## Goals / Non-Goals

**Goals:** convenient on the own computer, safe on a shared one, without the admin having to think about it on every sign-in.

**Non-Goals:** protection of an unlocked computer while the browser is open; changes for families.

## Decisions

### 1. The setting belongs to the browser, not to the login
It is stored in `localStorage` together with the id of the login. The same admin may want it on at home and off at school, and another admin in the same browser has an own setting.

*Alternative:* a column in the database, valid on all devices. Rejected: it would also switch it on for shared computers.

### 2. Off by default
A new or shared computer is safe without doing anything. On the own computer it is switched on once.

*Alternative:* on by default, like today. Easier to notice nothing, but a forgotten shared computer stays open.

### 3. How "until the browser is closed" works
When the switch is off, the admin area sets a small cookie without an end date (content: `1`, no personal data). The browser removes such cookies when it is closed. If the cookie is missing the next time, the page ends the old session before showing anything and opens the sign-in page. All tabs share it.

*Alternative:* keep the session in `sessionStorage`. Rejected: it counts for one tab only, so every new tab would ask for password and code.

One shared function in `account-pages.js` does this check; the sign-in page and all pages an admin can open use it. Sessions of families and Lehrkräfte are never touched.

### 4. Forwarding from the sign-in page
Only admins. A family sometimes signs in for a second child on the same phone and needs the form. QR cards and reset links go first, as before. The role is asked from the database; if that fails, the form appears.

### 5. Signing out
"Abmelden" uses the scope `local`; "Auf allen Geräten abmelden" uses `global` after a confirmation. Families keep today's behaviour, because they have no other way to end a session on a lost device.

### 6. Failed role query
Only a clear answer "no such role" signs out, and only on this device. An error shows a message with "Erneut versuchen".

## Risks / Trade-offs

- **Browsers that reopen the last windows** (Firefox: "Vorherige Fenster und Tabs öffnen") also bring back such cookies, and phones close browsers rarely. There, "off" does not reliably end the sign-in. The text next to the switch says: on shared devices always press "Abmelden".
- **The check runs in the browser.** Somebody with technical knowledge and access to the unlocked user account of a computer could get around it. "Abmelden" ends the session on the server and is always safe.
- **Other open devices after "Auf allen Geräten abmelden"** lose access at the next renewal, after an hour at most.
- **Privacy page:** check whether the cookie and the stored setting should be mentioned there. Both are only needed for signing in.
