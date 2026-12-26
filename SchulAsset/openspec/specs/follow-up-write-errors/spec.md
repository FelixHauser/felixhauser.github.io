# follow-up-write-errors Specification

## Purpose

The steps that follow a saved main record (history entry, iPad status, reset of the Leihvertrag, reset of the portal password) are checked, tried a second time and, if they still fail, reported to the admin or the family; the history only describes what was really saved.

## Requirements
### Requirement: Failed follow-up steps are reported to admins
When an admin action has saved its main record but a follow-up step (history entry, status update, reset of the Leihvertrag, reset of the portal password) fails, the admin area SHALL show a German message that says the action is saved and must not be repeated, and that names every failed step.

#### Scenario: History entry fails
- **WHEN** an admin files a Schadenmeldung, the report is saved and the history entry cannot be saved
- **THEN** a message says that the action was saved, must not be repeated, and that the history entry is missing

#### Scenario: Several steps fail
- **WHEN** more than one follow-up step of the same action fails
- **THEN** one message lists all failed steps

#### Scenario: Old Leihvertrag cannot be reset during an assignment
- **WHEN** an admin assigns an iPad and the previous Leihvertrag cannot be reset
- **THEN** the message warns that the old Leihvertrag still counts as signed and says what to do

#### Scenario: Portal password cannot be reset when an assignment ends
- **WHEN** an admin removes an assignment, or sets a status that ends it, and the password reset fails
- **THEN** the message warns that the previous family can still sign in

#### Scenario: Password card is still shown
- **WHEN** an iPad is assigned to a pupil, a follow-up step fails and the portal account is created
- **THEN** the password card is shown after the message

#### Scenario: Everything succeeds
- **WHEN** all follow-up steps succeed
- **THEN** no additional message is shown

### Requirement: Failed follow-up steps are reported in the portal
When a portal action has saved its main record but a follow-up step fails, the portal SHALL tell the user in the selected language that the report or signature is saved and that the school should be informed, without technical details.

#### Scenario: Damage report with a missing history entry
- **WHEN** a parent using Turkish submits a Schadenmeldung, the report is saved and the history entry fails
- **THEN** the success message and the PDF download are shown together with a Turkish notice

#### Scenario: Signature with a missing history entry
- **WHEN** a parent signs the Leihvertrag or a protocol, the signature is saved and the history entry fails
- **THEN** the step is shown as completed and a notice appears on the main screen

### Requirement: Follow-up steps are retried once
A failed follow-up step SHALL be tried once more automatically before it is reported, and a retry MUST NOT create a second history row.

#### Scenario: Short interruption
- **WHEN** the first attempt fails and the second succeeds
- **THEN** the data is complete and no message is shown

#### Scenario: Answer to the first attempt was lost
- **WHEN** the history entry was stored, but the browser did not receive the answer and tries again
- **THEN** exactly one history row exists and the step counts as successful

### Requirement: One failed step does not stop the others
The remaining independent follow-up steps SHALL still run when one of them fails.

#### Scenario: Leihvertrag reset fails when an assignment is removed
- **WHEN** the reset of the Leihvertrag fails
- **THEN** the portal password is still reset and the history entry is still written

### Requirement: History and screen show only what was saved
A history row about an automatic status change SHALL only be written if the status was changed, and the portal SHALL only show a new status that was saved. An iPad status update that changes no row SHALL count as failed.

#### Scenario: Status "lost" cannot be saved
- **WHEN** a Verlustmeldung is saved but the iPad status cannot be changed
- **THEN** the row for the Verlustmeldung is written with the unchanged status
- **AND** no row claims that the status was set to "Verloren"
- **AND** the user is informed

#### Scenario: Update is silently refused
- **WHEN** the database accepts the status update without an error but changes no row
- **THEN** the step is treated as failed

### Requirement: Assignment history shows the real status
The history row of an assignment SHALL contain the status that the assignment gave the iPad.

#### Scenario: Assignment to a Lehrkraft
- **WHEN** an admin assigns an iPad to a Lehrkraft
- **THEN** the history row shows the status `in_use`

#### Scenario: Assignment to a pupil
- **WHEN** an admin assigns an iPad to a pupil
- **THEN** the history row shows the status `terms_pending`

