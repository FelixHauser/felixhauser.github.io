# sign-in-errors Specification

## Purpose
When a sign-in fails, the sign-in page names the real reason in the selected language: too many sign-ins, no connection, or wrong sign-in data.
## Requirements
### Requirement: Message for too many sign-ins
When Supabase refuses a sign-in because of too many requests (status 429), the sign-in page SHALL say in the selected language that too many people are signing in, that the password is not the problem, and that the person should try again in a few minutes. It SHALL NOT say that the password is wrong and SHALL NOT try again by itself.

#### Scenario: Typed sign-in
- **WHEN** a person signs in with the form and Supabase answers with status 429
- **THEN** the message for too many sign-ins is shown and the button can be used again

#### Scenario: Scanned card
- **WHEN** a person scans an access card and Supabase answers with status 429
- **THEN** the form and the message for too many sign-ins are shown, and neither the address bar nor the form contains the password

#### Scenario: Other language
- **WHEN** the language is English or Turkish
- **THEN** the message is shown in that language

### Requirement: Message for a missing connection
When the server cannot be reached during a sign-in, the sign-in page SHALL say in the selected language that there is no connection. It SHALL NOT say that the password is wrong.

#### Scenario: Device offline
- **WHEN** a person signs in, typed or with a card, while the device has no connection
- **THEN** the message for a missing connection is shown

### Requirement: General message for all other failures
For every other failed sign-in the page SHALL show the general message that the e-mail / serial number or the password is wrong, without telling whether the account exists or is locked.

#### Scenario: Wrong password
- **WHEN** a person signs in with a wrong password or an outdated card
- **THEN** the general message is shown

#### Scenario: Locked account
- **WHEN** a person signs in to a locked account
- **THEN** the general message is shown

