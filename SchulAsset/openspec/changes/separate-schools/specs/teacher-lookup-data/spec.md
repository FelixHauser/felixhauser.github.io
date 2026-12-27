## ADDED Requirements

### Requirement: The lookup finds only iPads of the own school
Both lookup functions SHALL return only iPads and documents of the caller's school. An iPad of another school SHALL be answered like an unknown serial number.

#### Scenario: iPad of another school
- **WHEN** a Lehrkraft enters the serial number of an iPad of another school
- **THEN** the page says that no iPad was found
