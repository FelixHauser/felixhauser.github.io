## ADDED Requirements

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
