# contract-versions Specification

## Purpose
Every signed Leihvertrag stays tied to the exact contract version that was shown and signed: versions are kept as protected files, the version and the names are stored with the signature, and the signed PDF is always made from them. A new version only applies to future signatures.
## Requirements
### Requirement: The full contract is shown before signing
The portal SHALL show the complete text of the current contract version, with its version id, before the signature, and SHALL link to the blank PDF of the same version. The contract text SHALL be German in all portal languages.

#### Scenario: Family opens the contract
- **WHEN** a family opens the Leihvertrag in the portal
- **THEN** all sections of the current version are shown with the pupil's name, the school and the serial number

#### Scenario: Text cannot be loaded
- **WHEN** the contract text cannot be loaded
- **THEN** a message in the selected language says so and signing is not possible

### Requirement: The signature records what was signed
A signature SHALL be stored with the id of the version that was shown and with the pupil's first name, last name and address at that moment. The history entry SHALL name the version.

#### Scenario: Signing
- **WHEN** a family signs version 2.1_2025
- **THEN** the stored record contains "2.1_2025" and the pupil's name and address
- **AND** the history entry names version 2.1_2025

#### Scenario: New version published while the dialog is open
- **WHEN** a new version becomes current after the family opened the dialog
- **THEN** the version the family saw is stored

### Requirement: The signed PDF matches the signature
Every download of a signed Leihvertrag SHALL use the PDF of the signed version and the names stored with the signature, for families and admins.

#### Scenario: Newer version exists
- **WHEN** a contract signed under 2.1_2025 is downloaded after a newer version became current
- **THEN** the PDF contains the text of 2.1_2025

#### Scenario: iPad was passed on
- **WHEN** an admin downloads the contract of a previous family from the history
- **THEN** it shows the previous pupil's name and signature, not those of the current pupil

#### Scenario: Unknown version
- **WHEN** a record has a version without files
- **THEN** no PDF is produced and a message says that there is no template for this version

#### Scenario: Old record without stored name
- **WHEN** a record has no stored name and the iPad is now assigned to somebody else
- **THEN** no PDF is produced and a message explains why

### Requirement: Contract versions are kept as files
Each version SHALL have its own folder with the text and the fillable PDF, and one list SHALL name the versions, their date and the current one. Publishing a new version SHALL NOT need a change to program code or the database.

#### Scenario: New version
- **WHEN** a folder with text and PDF is added and set as current in the list
- **THEN** families who have not signed yet see and sign the new version
- **AND** signatures of the previous version stay unchanged

### Requirement: Published versions cannot be changed unnoticed
A check SHALL run before every upload and SHALL stop it when a file of a published version was changed or is missing, when the current version is not in the list, or when a PDF lacks a form field the app fills.

#### Scenario: Published text was edited
- **WHEN** someone corrects a word in a published version and runs `bump-version.sh`
- **THEN** it stops and says that a new version is needed

#### Scenario: New version
- **WHEN** a complete new version was added
- **THEN** the check accepts it and protects it from then on

### Requirement: Verwaltung shows the contract version
Verwaltung SHALL show the current contract version, the date since when SchulAsset uses it and a link to its blank PDF.

#### Scenario: Admin opens Verwaltung
- **WHEN** an admin opens Verwaltung
- **THEN** the section "Schule" shows the version and the link

### Requirement: A new version does not affect existing signatures
Publishing a new version SHALL NOT make an existing signature invalid and SHALL NOT ask a family to sign again for the same assignment.

#### Scenario: Family signed the previous version
- **WHEN** a family signed 2.1_2025 and a newer version becomes current
- **THEN** the portal still shows the Leihvertrag as accepted, with the download of 2.1_2025
- **AND** the family is not asked to sign again

### Requirement: Every new assignment is signed under the current version
When an iPad is newly assigned to a pupil, also as a replacement, the family SHALL read and sign the version that is current at that time.

#### Scenario: Replacement iPad after a new version
- **WHEN** a pupil who signed 2.1_2025 gets another iPad after a newer version became current
- **THEN** the portal of the new iPad shows the newer version and asks for a signature

### Requirement: Pupil and parent sign in the same field
The Leihvertrag dialog SHALL ask, in the selected language, that both the pupil and a parent or guardian sign in the signature field. The Übergabe- and Rückgabeprotokoll SHALL NOT show this instruction.

#### Scenario: Signing the contract
- **WHEN** a family reaches the signature field of the Leihvertrag
- **THEN** an instruction above it asks both to sign, the pupil on the left and the parent on the right

#### Scenario: Signed PDF
- **WHEN** both have signed and the PDF is downloaded
- **THEN** both signatures are visible at the line "Unterschrift Schüler/in und Erziehungsberechtigte"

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

