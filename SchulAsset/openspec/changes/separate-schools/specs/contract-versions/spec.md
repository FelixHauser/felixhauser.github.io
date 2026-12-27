## MODIFIED Requirements

### Requirement: Contract versions are kept in the database
Each version SHALL be stored once in the database with its text, its fillable PDF and the positions of signature and parent's name. Each school SHALL have its own versions and at most one draft. The version a school published last SHALL be its current one. Publishing a new version SHALL NOT need a change to program code or files on the server.

#### Scenario: New version
- **WHEN** an admin publishes a new version
- **THEN** families who have not signed yet see and sign it
- **AND** signatures of the previous version stay unchanged

#### Scenario: Move from the files
- **WHEN** 2.1_2025 is stored in the database
- **THEN** its text and PDF are identical to the previous files
- **AND** contracts signed before can be downloaded as before

#### Scenario: Two schools use the same version name
- **WHEN** school A and school B both publish a version "3.0"
- **THEN** both are stored, and each family sees and signs the one of its own school

### Requirement: Who may read contract versions
Every signed-in user SHALL be able to read the published versions of the own school. Only admins of that school SHALL be able to read or change a draft. Without a login nothing SHALL be readable.

#### Scenario: Family asks for the draft
- **WHEN** a family sends its own request for all versions
- **THEN** it receives only published ones of its own school
