# return-protocol-download Specification

## Purpose
Signed Rückgabeprotokolle stay available as evidence, also after the iPad has a new owner.
## Requirements
### Requirement: Signed return protocols stay available
The history of an iPad SHALL offer the download of every signed Rückgabeprotokoll at its entry, also after the iPad was returned or given to somebody else. The PDF SHALL show the name and signature stored with the protocol.

#### Scenario: iPad has a new owner
- **WHEN** an admin opens the history of an iPad that was returned and assigned again
- **THEN** the previous pupil's signed Rückgabeprotokoll can be downloaded and shows that pupil's name

#### Scenario: Signed in the portal
- **WHEN** a family signed the protocol in the portal
- **THEN** it can be downloaded from the history in the same way

#### Scenario: Return without protocol
- **WHEN** an assignment was ended without a signed protocol
- **THEN** the history entry shows no download button

