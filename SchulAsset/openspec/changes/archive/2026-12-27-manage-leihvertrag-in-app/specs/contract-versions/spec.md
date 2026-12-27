## REMOVED Requirements

### Requirement: Contract versions are kept as files
**Reason**: New versions shall not need work with server files any more.
**Migration**: Version 2.1_2025 is moved to the database unchanged; new versions are published on the page "Leihvertrag" (`contract-management`).

## ADDED Requirements

### Requirement: Contract versions are kept in the database
Each version SHALL be stored once in the database with its text, its fillable PDF and the positions of signature and parent's name. The version published last SHALL be the current one. Publishing a new version SHALL NOT need a change to program code or files on the server.

#### Scenario: New version
- **WHEN** an admin publishes a new version
- **THEN** families who have not signed yet see and sign it
- **AND** signatures of the previous version stay unchanged

#### Scenario: Move from the files
- **WHEN** 2.1_2025 is stored in the database
- **THEN** its text and PDF are identical to the previous files
- **AND** contracts signed before can be downloaded as before

### Requirement: Families find the blank PDF
The Leihvertrag dialog of the portal SHALL show a button above the contract text that opens the blank PDF of the current version, in the chosen language. Signing SHALL also work if the PDF cannot be loaded.

#### Scenario: On a phone
- **WHEN** a family opens the Leihvertrag on a phone
- **THEN** the button "Vertrag als PDF ansehen" is visible without scrolling

### Requirement: Who may read contract versions
Every signed-in user SHALL be able to read published versions. Only admins SHALL be able to read or change a draft. Without a login nothing SHALL be readable.

#### Scenario: Family asks for the draft
- **WHEN** a family sends its own request for all versions
- **THEN** it receives only published ones

## MODIFIED Requirements

### Requirement: The signed PDF matches the signature
Every download of a signed Leihvertrag SHALL use the PDF of the signed version and the names stored with the signature, for families and admins.

#### Scenario: Newer version exists
- **WHEN** a contract signed under 2.1_2025 is downloaded after a newer version became current
- **THEN** the PDF contains the text of 2.1_2025

#### Scenario: iPad was passed on
- **WHEN** an admin downloads the contract of a previous family from the history
- **THEN** it shows the previous pupil's name and signature, not those of the current pupil

#### Scenario: Unknown version
- **WHEN** a record has a version that is not stored
- **THEN** no PDF is produced and a message says that there is no template for this version

#### Scenario: Version cannot be loaded
- **WHEN** the connection fails while the version is loaded
- **THEN** no PDF is produced and the message asks to try again, not that the version is unknown

#### Scenario: Old record without stored name
- **WHEN** a record has no stored name and the iPad is now assigned to somebody else
- **THEN** no PDF is produced and a message explains why

### Requirement: Published versions cannot be changed unnoticed
The database SHALL refuse every change and deletion of a published version, also by admins.

#### Scenario: Published text is changed
- **WHEN** an admin's login sends a request that changes the text, the PDF or the name of a published version
- **THEN** it is refused and the version stays unchanged

#### Scenario: Published version is deleted
- **WHEN** a request deletes a published version
- **THEN** it is refused

#### Scenario: Correction
- **WHEN** a mistake is found in a published version
- **THEN** it can only be corrected by publishing a new version

### Requirement: Verwaltung shows the contract version
Verwaltung SHALL show the current contract version, the date since when SchulAsset uses it, a link to its blank PDF and the way to the page "Leihvertrag".

#### Scenario: Admin opens Verwaltung
- **WHEN** an admin opens Verwaltung
- **THEN** the section "Schule" shows the version, the link and the entry "Leihvertrag verwalten"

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
- **WHEN** a version without a position for the name or the signature is to be published
- **THEN** publishing is refused and the page says what is missing
