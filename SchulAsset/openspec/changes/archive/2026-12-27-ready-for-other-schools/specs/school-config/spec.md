## ADDED Requirements

### Requirement: Schulträger and town in the reports
The Schadenmeldung SHALL show the Schulträger of the own school. The Schadenmeldung and the Verlustmeldung SHALL show the town from the school's address before the date. No document SHALL contain a fixed town or Schulträger. If one of them is not known, its place SHALL stay empty.

#### Scenario: School in another town
- **WHEN** a school with the Schulträger "Kreis Unna" and the address "Weg 2, 59423 Unna" creates both reports
- **THEN** they show "Unna," before the date, the Schadenmeldung shows "Kreis Unna", and neither contains "Marl"

#### Scenario: Long Schulträger
- **WHEN** the name of the Schulträger does not fit beside the school's name
- **THEN** it is shown completely and does not cover other text

#### Scenario: Address without postal code
- **WHEN** the address has no five-digit postal code
- **THEN** both reports show only the date
