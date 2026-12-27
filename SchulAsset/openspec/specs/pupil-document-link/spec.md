# pupil-document-link Specification

## Purpose
Documents and history entries belong to a pupil through a fixed link, so that pupils with the same name are never mixed up.
## Requirements
### Requirement: Documents are linked to the pupil
Every new Leihvertrag, protocol, report and history entry that concerns a pupil SHALL be linked to this pupil in the database. An entry written through a family login SHALL always get the pupil who has the iPad. A link to a pupil of another school SHALL be refused.

#### Scenario: Two pupils with the same name
- **WHEN** two pupils called Max Müller had iPads
- **THEN** each pupil page shows only the history of this pupil

#### Scenario: Name changed later
- **WHEN** an admin corrects the name of a pupil
- **THEN** the earlier history is still shown on the pupil page

#### Scenario: Return
- **WHEN** an iPad is taken back and the entry is written after the assignment has ended
- **THEN** the entry is linked to the pupil who returned it

### Requirement: Older entries
Entries from before this change SHALL be linked only where the name fits exactly one pupil of the school.

#### Scenario: Name not unique
- **WHEN** an older entry fits two pupils
- **THEN** it stays without a link and is never deleted with a pupil

