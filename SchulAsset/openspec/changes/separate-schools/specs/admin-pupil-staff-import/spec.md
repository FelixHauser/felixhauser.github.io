## MODIFIED Requirements

### Requirement: Kürzel is unique
The Kürzel of a staff member SHALL be unique within the school (ignoring case), enforced by the database, and every place that creates or edits a staff member SHALL show a clear message when the Kürzel is already taken.

#### Scenario: New teacher with a taken Kürzel
- **WHEN** an admin creates a teacher with a Kürzel that already exists, in any letter case
- **THEN** no teacher is created and the form says that the Kürzel is already taken

#### Scenario: Editing to a taken Kürzel
- **WHEN** an admin changes a teacher's Kürzel to one used by another teacher
- **THEN** the change is rejected with the same message

#### Scenario: Same Kürzel at another school
- **WHEN** an admin creates a teacher with a Kürzel that only exists at another school
- **THEN** the teacher is created
