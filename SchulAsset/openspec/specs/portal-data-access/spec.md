# portal-data-access Specification

## Purpose
The database itself limits what a family can read and write with its portal login: only its own current assignment, signing once, and genuine reports and history entries, whether or not the portal page is used.
## Requirements
### Requirement: The database enforces the limits of a portal login
All limits in this specification SHALL be enforced by the database for every request of a portal login, whether it comes from the portal page or not.

#### Scenario: Request without the portal page
- **WHEN** a family sends its own request to the database with its valid login
- **THEN** the same limits apply as in the portal

### Requirement: A portal login belongs to exactly one iPad
A portal login SHALL only reach the iPad whose serial number and the ending `@schulasset.local` form its complete address, and only while the iPad is assigned to a pupil.

#### Scenario: Another iPad
- **WHEN** a family asks for the data of another iPad or tries to change it
- **THEN** it receives no data and nothing is changed

#### Scenario: Address with another ending
- **WHEN** a login has a serial number before the "@" but another ending
- **THEN** it does not reach the iPad

#### Scenario: iPad was returned
- **WHEN** nobody has the iPad any more
- **THEN** the login sees neither the iPad nor its documents

### Requirement: Families see only their own assignment
A portal login SHALL only read the pupil, Leihvertrag, Übergabe- and Rückgabeprotokoll of the current assignment.

#### Scenario: iPad had another family before
- **WHEN** a family asks for all contracts and protocols of its iPad
- **THEN** it receives only those of its own assignment

#### Scenario: Old contract was not invalidated
- **WHEN** invalidating the previous Leihvertrag failed during the new assignment
- **THEN** the new family still cannot read it

### Requirement: A protocol is signed once and its content is protected
A portal login SHALL be able to sign an unsigned protocol of its assignment once. It SHALL NOT change any other entry of a protocol or an existing signature.

#### Scenario: Family signs
- **WHEN** a family signs a prepared protocol in the portal
- **THEN** signature, pupil's name and time are stored
- **AND** an Übergabeprotokoll sets the iPad to "In Verwendung" as before

#### Scenario: Content is changed
- **WHEN** a request changes the condition or the missing accessories, with or without a signature
- **THEN** it is refused and the protocol stays unchanged

#### Scenario: Already signed
- **WHEN** a request changes or removes the signature of a signed protocol
- **THEN** it is refused

### Requirement: A signed Leihvertrag cannot be changed by the family
A portal login SHALL be able to sign the Leihvertrag once per assignment. It SHALL NOT change, delete or reactivate a signed one.

#### Scenario: Family signs
- **WHEN** a family signs the Leihvertrag in the portal
- **THEN** it is stored with the pupil's name and address from the database

#### Scenario: Change afterwards
- **WHEN** a request changes a signed Leihvertrag
- **THEN** nothing is changed

#### Scenario: Second signature
- **WHEN** a valid Leihvertrag exists for the assignment and another one is sent
- **THEN** it is refused

### Requirement: A loss report changes only the status
A portal login SHALL only change its iPad from "In Verwendung" to "Verloren", and no other field.

#### Scenario: Family reports a loss
- **WHEN** a family files a Verlustmeldung in the portal
- **THEN** the iPad is "Verloren" and still assigned to the pupil

#### Scenario: Other fields are sent along
- **WHEN** a request sets the status to "Verloren" and also changes the assignment
- **THEN** it is refused and the iPad stays unchanged

### Requirement: Reports name the right people and start as pending
For reports of a portal login the database SHALL set the pupil, the guardian from the valid Leihvertrag and the time, and SHALL store the report as not resolved.

#### Scenario: Forged report
- **WHEN** a request files a report with another name, an old date and marked as resolved
- **THEN** it is stored with the right pupil, the current time and as pending

### Requirement: History entries of a family are genuine
A portal login SHALL only add the history entries the portal writes, each only with its matching signature or report. The database SHALL set the pupil's name, the iPad's status and the time of the matching document.

#### Scenario: Entry in somebody else's name
- **WHEN** a request adds a history entry with "Admin" as author and an old date
- **THEN** the entry is refused, or stored with the pupil's name and the real time

#### Scenario: Entry without a document
- **WHEN** a request adds "Rückgabeprotokoll bestätigt" although no protocol was signed
- **THEN** it is refused

#### Scenario: Download from the history
- **WHEN** a family signed a document or filed a report and an admin opens the history
- **THEN** the entry offers the matching document as before

### Requirement: Admins and Lehrkräfte are not affected
The limits for portal logins SHALL NOT change what admins, Lehrkräfte and the Edge Functions can do.

#### Scenario: Admin work
- **WHEN** an admin assigns an iPad, creates protocols, files reports, completes a return with a signature on the spot or marks parts as returned later
- **THEN** everything is stored as before

#### Scenario: Lehrkraft looks up an iPad
- **WHEN** a Lehrkraft enters a serial number
- **THEN** the result is the same as before

### Requirement: A family signs a valid contract version
A portal login SHALL only be able to sign the current version of the Leihvertrag, or one that was replaced less than 24 hours ago.

#### Scenario: Current version
- **WHEN** a family signs the current version
- **THEN** the signature is stored

#### Scenario: Dialog was open during the change
- **WHEN** a new version is published while a family is reading the previous one, and the family then signs
- **THEN** the signature is stored with the version the family read

#### Scenario: Old, unknown or unpublished version
- **WHEN** a request signs a version replaced long ago, a draft or a version that does not exist
- **THEN** it is refused

