## ADDED Requirements

### Requirement: New logins belong to the admin's school
A login created by an admin SHALL belong to the school of that admin. A Lehrkraft of another school SHALL NOT be linked.

#### Scenario: New admin
- **WHEN** an admin of school A creates another admin
- **THEN** the new admin reaches only school A

#### Scenario: Lehrkraft of another school
- **WHEN** a request names a Lehrkraft of another school
- **THEN** the entry is refused as "Lehrkraft nicht gefunden" and no login is created
