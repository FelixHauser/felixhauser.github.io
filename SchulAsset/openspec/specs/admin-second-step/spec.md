# admin-second-step Specification

## Purpose
An admin password alone opens nothing: admins also enter a code from an authenticator app. Covers signing in, setting up and replacing the app, the enforcement in the database and the way back after losing the phone.
## Requirements
### Requirement: Admins sign in in two steps
After the password, an admin SHALL enter the current 6-digit code from an authenticator app before the admin area opens. Any app that supports the open standard TOTP SHALL work. Families and Lehrkräfte SHALL sign in as before.

#### Scenario: Correct code
- **WHEN** an admin enters the correct password and then the current code
- **THEN** the admin area opens and no further code is asked while the admin stays signed in

#### Scenario: Wrong code
- **WHEN** the code is wrong or no longer valid
- **THEN** a message says so and mentions the time setting of the device, and the admin can try again

#### Scenario: Opening the admin area directly
- **WHEN** an admin who has only entered the password opens `admin.html` or `lookup.html`
- **THEN** the page for the code is shown

#### Scenario: Lehrkraft or family
- **WHEN** a Lehrkraft or a family signs in
- **THEN** no code is asked

### Requirement: Setting up the second step
An admin without a second step SHALL be led to set it up after signing in and SHALL only be able to do this or sign out. The page SHALL show a QR code, the key as text and a short instruction in German. The second step SHALL count as set up only after a correct code was entered.

#### Scenario: First time
- **WHEN** an admin scans the QR code and enters the code shown by the app
- **THEN** the second step is set up and the admin area opens

#### Scenario: Interrupted
- **WHEN** the page is closed before a code was entered
- **THEN** the next sign-in shows a new QR code and works normally

#### Scenario: New admin with a generated password
- **WHEN** a new admin signs in for the first time
- **THEN** an own password is chosen first, then the second step is set up

### Requirement: The database requires the second step
With the password alone, an admin's login SHALL NOT be able to read or change any data of the school, whether the request comes from a page or not. Only the own role SHALL be readable. The Edge Functions SHALL refuse such a caller.

#### Scenario: Hand-written request with the password only
- **WHEN** somebody signs in with an admin's password without a code and requests pupils, iPads or any other table
- **THEN** no row is returned and nothing can be changed

#### Scenario: Lookup and Edge Functions
- **WHEN** such a login calls a lookup function or an Edge Function
- **THEN** it receives no data, no login is created or changed and no password is set

#### Scenario: Lehrkraft and family
- **WHEN** a Lehrkraft looks up an iPad or a family opens the portal
- **THEN** everything works as before

### Requirement: Replacing the app
A fully signed-in admin SHALL be able to set up another app or phone without help. The previous one SHALL stop working only after the new one was confirmed.

#### Scenario: New phone
- **WHEN** an admin sets up the new phone and enters its code
- **THEN** codes of the new phone work and those of the old one do not

#### Scenario: Cancelled
- **WHEN** the admin leaves the page before confirming
- **THEN** the previous app still works

### Requirement: A way back after losing the phone
There SHALL always be a way to regain access: another admin of the school, or, if there is none, the operator in Supabase. The steps for the operator SHALL be written down and tested before the database requires the second step.

#### Scenario: Only admin loses the phone
- **WHEN** the operator removes the second step in Supabase
- **THEN** the admin signs in with the password and sets up a new app

