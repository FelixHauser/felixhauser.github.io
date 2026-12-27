# person-current-ipads Specification

## Purpose
Defines what the pages of pupils and Lehrkräfte show about the iPads a person has now: none, one or several.
## Requirements
### Requirement: Every current iPad of a person
The page of a pupil and the page of a Lehrkraft SHALL show every iPad that is assigned to the person at the moment, each with serial number, status, type and storage and a link to its page.

#### Scenario: Two iPads
- **WHEN** a person has two iPads
- **THEN** both are shown

#### Scenario: One or none
- **WHEN** a person has one iPad or none
- **THEN** the page shows this iPad, or "Kein iPad zugewiesen."

#### Scenario: Loading failed
- **WHEN** the iPads cannot be loaded
- **THEN** the page says so and does not say that there is none

