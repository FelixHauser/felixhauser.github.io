## ADDED Requirements

### Requirement: The parent's name stands at the family's signature line
The signed Leihvertrag SHALL show the parent's or guardian's name on the last page next to "Unterschrift Schüler/in und Erziehungsberechtigte" and SHALL NOT show it at the line "Unterschrift Schulleitung". The position SHALL be stored per contract version.

#### Scenario: Parent's name was entered
- **WHEN** a contract signed with the parent's name "Erika Muster" is downloaded
- **THEN** the name stands next to "Unterschrift Schüler/in und Erziehungsberechtigte"
- **AND** the space above "Unterschrift Schulleitung" is empty

#### Scenario: No parent's name
- **WHEN** no parent's name was entered
- **THEN** nothing is printed there

#### Scenario: Long name
- **WHEN** the name is too long for the space
- **THEN** it is printed smaller and stays on the page

#### Scenario: Position missing in a new version
- **WHEN** a new contract version has no position for the name and `bump-version.sh` runs
- **THEN** it stops and says what is missing
