## ADDED Requirements

### Requirement: Portal logins only for iPads of the own school
Creating a portal login or setting its password SHALL only be possible for an iPad of the calling admin's school. The login SHALL belong to the school of the iPad.

#### Scenario: Serial number of another school
- **WHEN** an admin sends the serial number of an iPad of another school
- **THEN** the request is refused, and the password of that family stays unchanged

#### Scenario: Unknown serial number
- **WHEN** an admin sends a serial number that does not exist
- **THEN** no login is created
