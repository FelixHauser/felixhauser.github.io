## ADDED Requirements

### Requirement: Period for data of former pupils
Each school SHALL set on the page "Schule" for how many full years data of former pupils is kept, from 1 to 30, with 5 as the default.

#### Scenario: Period changed
- **WHEN** an admin changes the period from 5 to 6 years
- **THEN** only pupils inactive for more than 6 years can be deleted, and other schools are unchanged
