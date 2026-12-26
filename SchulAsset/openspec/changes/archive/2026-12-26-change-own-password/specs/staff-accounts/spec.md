## ADDED Requirements

### Requirement: New logins must change their password
The function SHALL mark every login it creates as "must change password".

#### Scenario: New teacher login
- **WHEN** an admin creates a teacher login
- **THEN** the teacher has to choose an own password at the first sign-in
