## MODIFIED Requirements

### Requirement: Adding a school
A further school SHALL need only its number and name in the table `schools` and its first admin. Only the operator SHALL be able to do this, in Supabase. An admin SHALL only be able to change the identity of the own school (names, address, Schulträger, logo, legal texts). The database SHALL enforce this. Without signing in, only the legal texts and the name shown with them SHALL be readable.

#### Scenario: Second school
- **WHEN** the operator adds a second school and its first admin
- **THEN** that admin starts with empty lists and an own Leihvertrag draft, and the first school notices nothing

#### Scenario: Admin tries to add a school
- **WHEN** an admin's login sends a request that adds or deletes a school, changes a school number or changes another school
- **THEN** it is refused and nothing is changed

#### Scenario: Lehrkraft or family
- **WHEN** a Lehrkraft or a family sends a request that changes the school
- **THEN** it is refused
