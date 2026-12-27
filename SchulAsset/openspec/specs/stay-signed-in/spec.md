# stay-signed-in Specification

## Purpose
How long an admin stays signed in on a device, forwarding from the sign-in page, and signing out one or all devices.
## Requirements
### Requirement: Admins choose per device whether they stay signed in
The admin panel SHALL offer the switch "Auf diesem Gerät angemeldet bleiben". It SHALL count only for the signed-in admin in the browser in use and SHALL be off until the admin switches it on. A text next to it SHALL explain that it is meant for the own device and that "Abmelden" should always be used on shared devices.

#### Scenario: Switched on
- **WHEN** an admin has switched it on, closes the browser and opens the admin area again
- **THEN** the admin area opens without password and code

#### Scenario: Off
- **WHEN** the switch is off and the admin opens the admin area after the browser was closed
- **THEN** the old session is ended, no data is shown and the sign-in page opens

#### Scenario: Several tabs
- **WHEN** the switch is off and the admin opens another tab while the browser is running
- **THEN** the admin area opens there without signing in again

#### Scenario: Switched off again
- **WHEN** an admin switches it off
- **THEN** the admin stays signed in now, and the sign-in ends when the browser is closed

#### Scenario: Another admin in the same browser
- **WHEN** a different admin signs in in this browser
- **THEN** the switch is off for that admin

#### Scenario: Families and Lehrkräfte
- **WHEN** a family or a Lehrkraft closes the browser and comes back
- **THEN** everything works as before

### Requirement: The sign-in page forwards signed-in admins
If an admin is still signed in, the sign-in page SHALL open the page that comes next without asking for the password. A QR card or a reset link SHALL go first. If the role cannot be read, the form SHALL be shown.

#### Scenario: Still signed in
- **WHEN** a fully signed-in admin opens the sign-in page
- **THEN** the admin area opens

#### Scenario: Password entered, code missing
- **WHEN** an admin who has only entered the password opens the sign-in page
- **THEN** the page for the code opens

#### Scenario: Family or Lehrkraft
- **WHEN** a family or a Lehrkraft who is still signed in opens the sign-in page
- **THEN** the form is shown, as before

### Requirement: Signing out one or all devices
"Abmelden" SHALL end the session of an admin or a Lehrkraft on the device in use only. The admin panel SHALL offer "Auf allen Geräten abmelden", which after a confirmation ends all sessions of the own login. Families SHALL sign out as before.

#### Scenario: One device
- **WHEN** an admin presses "Abmelden" on one of two devices
- **THEN** that device shows the sign-in page and the other one stays signed in

#### Scenario: All devices
- **WHEN** an admin confirms "Auf allen Geräten abmelden"
- **THEN** this device shows the sign-in page, and the other devices lose access after an hour at most

### Requirement: A connection problem does not sign out
If the role of a signed-in admin or Lehrkraft cannot be read because of an error, the page SHALL show a message and offer to try again, and SHALL NOT end the session. A login without a permitted role SHALL still be signed out.

#### Scenario: No connection
- **WHEN** the admin area is opened while the connection fails
- **THEN** a message appears, and after trying again with a connection the admin area opens without signing in

