# old-data-deletion Specification

## Purpose
Deletes former Lehrkräfte and decommissioned iPads by hand after the retention period, with a backup before. Former pupils are covered by `former-pupil-deletion`.
## Requirements
### Requirement: Former Lehrkräfte
An admin SHALL be able to delete Lehrkräfte of the own school who have been inactive for longer than the period, have no iPad and no login, one or up to 100 at a time, only after a backup as for pupils. In the history of the iPads "gelöschte Person" SHALL stand in place of the name, and free text SHALL be emptied.

#### Scenario: Login still there
- **WHEN** a former Lehrkraft still has a login
- **THEN** the page names the person as not yet deletable and says that the login must be deleted first

#### Scenario: Deleted
- **WHEN** the admin confirms the deletion after the backup
- **THEN** the Lehrkraft and the linked reports are gone and the history of the iPad stays without the name

### Requirement: Decommissioned iPads
An admin SHALL be able to delete iPads of the own school that have been decommissioned for longer than the period, with their whole history, remaining documents and portal login, only after a backup with one PDF per iPad and a CSV list. An iPad SHALL NOT be deleted while a pupil or a Lehrkraft linked to one of its rows is still stored.

#### Scenario: Pupil still stored
- **WHEN** an iPad was decommissioned six years ago, and a pupil who had it left two years ago
- **THEN** the iPad cannot be deleted, and the contract of the pupil stays

#### Scenario: Used again
- **WHEN** a decommissioned iPad gets another status
- **THEN** its period starts again only when it is decommissioned again

### Requirement: Linked to the Lehrkraft
Every new history entry and report that concerns a Lehrkraft SHALL be linked to this person in the database.

#### Scenario: Same name
- **WHEN** two Lehrkräfte have the same name
- **THEN** the deletion of one changes nothing about the other

### Requirement: Checked by the database
The database SHALL refuse each deletion without an admin with the second sign-in step, for another school, before the period is over, and when the number of records differs from the backup. Each deletion SHALL be all or none.

#### Scenario: Page bypassed
- **WHEN** a request asks for the deletion of an iPad that is in use
- **THEN** the database refuses and nothing is deleted

