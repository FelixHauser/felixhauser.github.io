# change-own-password Specification

## Purpose

Teachers and admins can change their own password on the page "Passwort ändern" and must do so after signing in with a generated one; the "Passwort vergessen?" link lets them set a new password. iPad portal logins are not affected.
## Requirements
### Requirement: Teachers and admins can change their own password
The app SHALL provide a German page "Passwort ändern" for signed-in users with the role `teacher` or `admin`, asking for the current password, the new password and its repetition. It SHALL be reachable from the admin sidebar and from the lookup page.

#### Scenario: Successful change
- **WHEN** a teacher enters the correct current password and a valid new password twice
- **THEN** the new password works, the old one does not, and the teacher returns to the lookup page

#### Scenario: Cancel
- **WHEN** an admin opens the page from the sidebar and clicks "Abbrechen"
- **THEN** nothing is changed and the admin area is shown

#### Scenario: Not signed in
- **WHEN** someone opens the page without being signed in
- **THEN** the login page is shown

#### Scenario: iPad portal login
- **WHEN** a signed-in portal login opens the page
- **THEN** the portal is shown and the password cannot be changed there

### Requirement: The current password is checked first
The new password SHALL only be saved after the current password was confirmed.

#### Scenario: Wrong current password
- **WHEN** the current password is wrong
- **THEN** a message says so and the password is unchanged

### Requirement: Rules for the new password
A password chosen by a teacher or admin SHALL have at least 10 characters, on this page and in the password-reset step of the login page. On this page both entries SHALL match and the new password SHALL differ from the current one. Existing shorter passwords SHALL keep working for signing in.

#### Scenario: Too short
- **WHEN** the new password has 9 characters
- **THEN** a message names the minimum length and nothing is saved

#### Scenario: Entries differ
- **WHEN** the two entries of the new password are different
- **THEN** a message says so and nothing is saved

#### Scenario: Same password again
- **WHEN** the new password equals the current one
- **THEN** a message asks for a different one and nothing is saved

#### Scenario: Reset link in Turkish
- **WHEN** a password with fewer than 10 characters is entered after opening a reset link, with Turkish selected
- **THEN** a Turkish message names the minimum of 10 characters

### Requirement: A generated password must be changed at the first sign-in
A teacher or admin whose login is marked "must change password" SHALL be sent to the page "Passwort ändern" after signing in, and SHALL only be able to change the password or sign out. Saving a new password, on this page or through a reset link, SHALL remove the mark.

#### Scenario: First sign-in
- **WHEN** a teacher signs in with a generated password
- **THEN** the page explains that an own password must be chosen, and offers "Abmelden" instead of "Abbrechen"

#### Scenario: Opening another page directly
- **WHEN** the mark is set and the person opens `admin.html` or `lookup.html`
- **THEN** they are sent back to "Passwort ändern"

#### Scenario: Next sign-in
- **WHEN** the password was changed and the person signs in again
- **THEN** they reach their normal page directly

#### Scenario: Existing login
- **WHEN** a login from before this change signs in
- **THEN** no change is forced

### Requirement: Other sessions end after a change
After a successful change the app SHALL end the sessions of the same login on other devices, and SHALL keep the current one.

#### Scenario: Signed in on two devices
- **WHEN** the password is changed on one device
- **THEN** that device stays signed in and the other one has to sign in again, at the latest when its current token expires

#### Scenario: Ending the other sessions fails
- **WHEN** the password was saved but the other sessions could not be ended
- **THEN** the page says that the password is changed and that other devices may still be signed in

### Requirement: The reset link works
Opening the link from the "Passwort vergessen?" e-mail SHALL let the person save a new password for the login the link was sent to, and SHALL remove the link's data from the address bar. An invalid or expired link SHALL show a message in the selected language.

#### Scenario: Valid link
- **WHEN** a teacher opens the link and enters a valid new password
- **THEN** the password is saved and the lookup page opens

#### Scenario: Somebody else is signed in
- **WHEN** the link is opened in a browser where another login is signed in
- **THEN** only the password of the login the link was sent to is changed

#### Scenario: Expired link
- **WHEN** the link has expired
- **THEN** the login page says so and a new link can be requested

### Requirement: Admins confirm a new password with the code
If a login has a second sign-in step, the page "Passwort ändern" and the form after a reset link SHALL ask for the current code before a new password is saved. The text after a reset link SHALL be shown in the selected language. Logins without a second step SHALL NOT see the field.

#### Scenario: Admin changes the password
- **WHEN** an admin enters the current password, a valid new password and the correct code
- **THEN** the new password is saved and the admin stays fully signed in

#### Scenario: Wrong code
- **WHEN** the code is wrong
- **THEN** a message says so and the password is unchanged

#### Scenario: Reset link
- **WHEN** an admin opens the link from the e-mail, enters a new password and the correct code
- **THEN** the password is saved and the admin area opens

#### Scenario: Lehrkraft
- **WHEN** a Lehrkraft changes or resets the password
- **THEN** no code is asked

