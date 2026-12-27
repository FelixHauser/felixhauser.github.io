## Why

The guide tells the reader to enter the German text of the "Passwort vergessen?" e-mail, but the file is not a link like the others, and the final test does not notice when the step was left out.

## What Changes

- The file `supabase/email-reset-password.html` is a link in both guides.
- The final test says that the e-mail is in German, and what to do if it is in English.
- Both PDF files are made again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `setup-guide`: the final test also checks the language of the password e-mail

## Impact

`SETUP.md`, `SETUP_EN.md`, `SETUP.pdf`, `SETUP_EN.pdf`. No change of the app or the database.
