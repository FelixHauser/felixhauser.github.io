# report-person Specification

## Purpose
Damage and loss reports name the right people for good: the person who has the iPad and the guardian are stored when the report is filed, and every PDF of the report is made from this stored data.
## Requirements
### Requirement: A report stores whom it concerns
A Schadenmeldung or Verlustmeldung SHALL be stored with the first and last name of the person who has the iPad at that moment, and with the guardian's name and address from the valid Leihvertrag of this assignment. This SHALL apply to reports by families and by admins.

#### Scenario: Family files a report
- **WHEN** a family files a Schadenmeldung or Verlustmeldung in the portal
- **THEN** the stored report contains the pupil's name and the guardian's name and address

#### Scenario: Admin files a report for a pupil
- **WHEN** an admin files a report for an iPad that a pupil has
- **THEN** the stored report contains the pupil's name and the guardian's data, not the admin's name as the person concerned

#### Scenario: iPad of a Lehrkraft
- **WHEN** an admin files a report for an iPad that a Lehrkraft has
- **THEN** the stored report contains the name of the Lehrkraft and no guardian

#### Scenario: New family has not signed yet
- **WHEN** a report is filed for a pupil whose family has not signed the Leihvertrag, and an earlier family of this iPad had signed
- **THEN** the report is stored without a guardian

### Requirement: No report with unnoticed gaps
If the guardian's data cannot be loaded while an admin files a report, the app SHALL NOT save the report, SHALL show a message and SHALL keep the entries so that the admin can try again.

#### Scenario: Connection lost while saving
- **WHEN** the query for the guardian's data fails
- **THEN** no report is saved and the dialog stays open with its entries and a message

### Requirement: The PDF shows the stored people
Every later download of a report SHALL show only the person and guardian stored with it, from the history of an iPad and from the pending reports. It SHALL NOT use the current assignment or another Leihvertrag.

#### Scenario: iPad was passed on
- **WHEN** an admin downloads the report of a previous family after the iPad went to another pupil
- **THEN** the PDF shows the previous pupil and guardian

#### Scenario: iPad was returned
- **WHEN** nobody has the iPad any more and an admin downloads the report
- **THEN** the PDF still shows the pupil and guardian of the report

#### Scenario: Data changed later
- **WHEN** the pupil's name is changed after the report was filed
- **THEN** the PDF shows the name stored with the report

#### Scenario: Same document in both places
- **WHEN** the same report is downloaded from the history and from the pending reports
- **THEN** both PDFs contain the same data

### Requirement: Reports without a stored person name nobody
If no person is stored with a report, its PDF SHALL show "(nicht gespeichert)" as the name and no guardian, and SHALL contain all other details of the report.

#### Scenario: Old report
- **WHEN** an admin downloads a report filed before this change
- **THEN** the PDF shows "(nicht gespeichert)" instead of the current pupil's name
- **AND** the damage or loss details are complete

