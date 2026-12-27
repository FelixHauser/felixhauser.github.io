## ADDED Requirements

### Requirement: Admins see and reset the second step of other admins
The page "Admins" SHALL show for each admin whether the second sign-in step is set up, and SHALL let an admin reset it for another admin of the same school after a confirmation. The server SHALL refuse it for the own login, for logins of other schools and for logins that are not admins.

#### Scenario: Colleague lost the phone
- **WHEN** an admin resets the second step of another admin
- **THEN** that admin signs in with the password, sets up a new app, and codes of the lost phone no longer work

#### Scenario: Own login
- **WHEN** an admin tries to reset the own second step this way
- **THEN** it is refused with a hint to the page for replacing the app

#### Scenario: Admin of another school
- **WHEN** a request names an admin of another school
- **THEN** it is answered like a login that does not exist and nothing is changed

#### Scenario: Stolen phone
- **WHEN** the confirmation is shown
- **THEN** it advises to lock the login or set a new password if the phone was stolen
