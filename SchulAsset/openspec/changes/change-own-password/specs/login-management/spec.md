## ADDED Requirements

### Requirement: A password set by an admin must be changed
When an admin sets a new password for a login, the function SHALL mark that login as "must change password". Locking and unlocking SHALL NOT change the mark.

#### Scenario: Reset by an admin
- **WHEN** an admin sets a new password for a teacher
- **THEN** the teacher has to choose an own password at the next sign-in

#### Scenario: Unlocked login
- **WHEN** a login is locked and unlocked again
- **THEN** the person signs in with the previous password and is not forced to change it
