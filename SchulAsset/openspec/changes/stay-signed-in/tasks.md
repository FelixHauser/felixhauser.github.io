## 1. Pages

- [x] 1.1 `account-pages.js`: setting per browser and login, cookie, shared function that returns the session or ends an old one
- [x] 1.2 Use it in `admin.js`, `lookup.js`, `password.js`, `second-step.js`
- [x] 1.3 `auth.js` / `login.html`: forward signed-in admins; QR card and reset link first
- [x] 1.4 "Abmelden" for this device only (admins and Lehrkräfte)
- [x] 1.5 Message with "Erneut versuchen" when the role cannot be read, instead of signing out
- [x] 1.6 `views/admin-panel.js`: section "Anmeldung" with switch, explanation and "Auf allen Geräten abmelden"

## 2. Local tests

- [x] 2.1 In the browser with the simulated sign-in: on, off, browser closed, several tabs, second admin in the same browser, forwarding, code missing, one and all devices, no connection, phone size
- [x] 2.2 Families and Lehrkräfte unchanged, QR card and reset link while an admin is signed in
- [x] 2.3 All earlier tests again; `check-translations.js`
- [x] 2.4 Privacy page: check whether cookie and setting should be mentioned; propose the text to Marçal

## 3. Going live

- [x] 3.1 Commit and push only after Marçal's OK
- [ ] 3.2 Live site with a made-up admin: session keeps the level "password and code" after a renewal, sign out one and all devices
- [ ] 3.3 Marçal switches it on in the own Firefox, closes and reopens it

## 4. Finish

- [ ] 4.1 Update `CLAUDE.md`, `statusquo.md`, `TODO.md`
- [ ] 4.2 Commit and push only after Marçal's OK
