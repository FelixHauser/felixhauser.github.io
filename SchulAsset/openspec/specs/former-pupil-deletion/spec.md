# former-pupil-deletion Specification

## Purpose
Data of pupils who left the school is deleted by hand after a waiting period, only after a backup, while the history of the iPads stays.
## Requirements
### Requirement: List of deletable pupils
The Verwaltung SHALL list only pupils of the own school who have been inactive for longer than the period set by the school, with the date they left. The admin SHALL be able to select single pupils or all of a run.

#### Scenario: Period not over
- **WHEN** a pupil has been inactive for four years and the period is five
- **THEN** the pupil is not in the list

### Requirement: Backup first
Deletion SHALL only be possible after a backup of exactly the selected pupils was downloaded and the admin confirmed that it is saved. The backup SHALL be one ZIP file with one PDF per pupil and one CSV list of all pupils in it. Each PDF SHALL contain master data, history, contracts, protocols and reports of this pupil with the real names, for all iPads the pupil had. If a document cannot be made, there SHALL be no deletion.

#### Scenario: Selection changed after the backup
- **WHEN** the admin selects another pupil after the download
- **THEN** a new backup is needed

#### Scenario: Document missing
- **WHEN** one document cannot be loaded
- **THEN** the page names it and the deletion stays locked

### Requirement: Deletion
After a last question with the number of pupils and documents, the pupils and all documents linked to them SHALL be deleted, all or none. Nothing SHALL be deleted automatically.

#### Scenario: Bulk deletion
- **WHEN** the admin confirms the deletion of 30 pupils
- **THEN** all 30 and their documents are gone, and other pupils with the same names are unchanged

### Requirement: History of the iPad stays
The entries of a deleted pupil in the history of an iPad SHALL stay with date, event and status. In place of the name SHALL stand "gelöschte Person", and free text SHALL be emptied.

#### Scenario: iPad with an earlier, deleted pupil
- **WHEN** an admin opens the iPad
- **THEN** the handover is still in the history, without the name

### Requirement: Checked by the database
The database SHALL refuse the deletion without an admin with the second sign-in step, for a pupil of another school, who is active, who has an iPad, or whose period is not over, and when the number of documents differs from the backup. History entries SHALL NOT be changeable in any other way.

#### Scenario: Page bypassed
- **WHEN** a request asks for the deletion of a pupil who left last year
- **THEN** the database refuses and nothing is deleted

