# contract-management Specification

## Purpose
Admins prepare, check and publish new versions of the Leihvertrag in the admin area, without server files or program changes. A published version is final.
## Requirements
### Requirement: Leihvertrag page
The admin area SHALL have a page "Leihvertrag", reachable from Verwaltung → Schule, that shows the current version, the draft if there is one, and all earlier versions with their date. Only admins SHALL be able to use it.

#### Scenario: Admin opens the page
- **WHEN** an admin opens the page
- **THEN** the current version and the date since when it applies are shown

#### Scenario: Copy of a version
- **WHEN** an admin downloads a published version
- **THEN** its text and its blank PDF are saved as files

### Requirement: Instructions
The page SHALL explain the steps for a new version, list the names and meaning of all form fields the PDF needs, explain the optional fields for the positions, and explain the signs and placeholders of the text. It SHALL offer the current PDF as a starting point.

#### Scenario: Preparing the PDF
- **WHEN** an admin wants to prepare a new PDF
- **THEN** the page names every required field and what the app writes into it

### Requirement: A new version is prepared as a draft
An admin SHALL be able to create one draft with version name, text and PDF, save it, continue later and discard it. The text SHALL start with the text of the current version. A draft SHALL NOT be visible to families or Lehrkräfte.

#### Scenario: Continue later
- **WHEN** an admin saves a draft and opens the page again the next day
- **THEN** name, text and PDF are still there

#### Scenario: Families during the preparation
- **WHEN** a draft exists
- **THEN** families still see and sign the current version

#### Scenario: Name already used
- **WHEN** an admin enters the name of an existing version
- **THEN** the draft is not saved and a message explains why

#### Scenario: Somebody else saved meanwhile
- **WHEN** two admins edit the draft and the second one saves
- **THEN** the first one's changes are not overwritten and a message says so

### Requirement: The PDF is checked
When a PDF is chosen, the app SHALL check that it can be opened, is not larger than 2 MB and has all required form fields, and SHALL name every missing field. An unsuitable PDF SHALL NOT be saved.

#### Scenario: Field missing
- **WHEN** the PDF has no field `erz_address`
- **THEN** the page names `erz_address` as missing and the PDF is not accepted

#### Scenario: Correct spelling of the serial number
- **WHEN** the PDF has `serial_number` instead of `seriual_number`
- **THEN** it is accepted and the serial number is filled in

#### Scenario: Not a usable PDF
- **WHEN** the file is an image, a protected PDF or a scan without form fields
- **THEN** a message says what is wrong

### Requirement: Positions of signature and parent's name
The positions SHALL be taken from the fields `signature` and `guardian_name` on the last page of the PDF, if they exist. Otherwise those of the previous version SHALL be taken over, and the page SHALL ask the admin to check them in the preview.

#### Scenario: Same layout as before
- **WHEN** the new PDF has no position fields
- **THEN** signature and name stand at the same place as in the previous version
- **AND** the page asks the admin to check the preview

#### Scenario: Signature line moved
- **WHEN** the PDF has a field `signature` at another place
- **THEN** the signature stands there and the field itself is not visible in the finished document

### Requirement: Preview before publishing
The page SHALL show the text as families see it and SHALL produce the PDF filled with sample data and a sample signature, without storing a signature.

#### Scenario: Preview
- **WHEN** an admin opens the preview of the draft
- **THEN** all fields, the parent's name and the signature are visible in the PDF at their places

#### Scenario: Misspelled placeholder
- **WHEN** the text contains `{schüler}` instead of `{schueler}`
- **THEN** the page warns that this placeholder is unknown

### Requirement: Publishing
Publishing SHALL require a complete draft whose text contains the version name, and the admin's confirmation that text and PDF say the same. After publishing, the version SHALL be the current one at once, without an upload to the server.

#### Scenario: Publish
- **WHEN** an admin confirms and publishes the draft
- **THEN** the next family that opens the Leihvertrag sees the new version

#### Scenario: Incomplete
- **WHEN** the PDF is missing or the confirmation is not given
- **THEN** the version is not published and the page says what is missing

### Requirement: Check of the current contract
The Systemprüfung SHALL report whether a published version exists and its PDF can be opened.

#### Scenario: No published version
- **WHEN** no version is published
- **THEN** the check shows a problem and says that families cannot sign

