# return-protocol-print Specification

## Purpose
Every family gets a printed copy of the signed Rückgabeprotokoll: all protocols of a return day come as one PDF, one page per family, without unnoticed gaps.
## Requirements
### Requirement: Protocols of a day
The page "Rückgabe Abgänger" SHALL list the signed Rückgabeprotokolle of a chosen day, today by default: those signed on this day and those of pupils who left on this day. Each entry SHALL show name, serial number and missing accessories and have a check box, ticked in advance.

#### Scenario: End of a return day
- **WHEN** 28 pupils returned their iPads today and the admin opens "Protokolle drucken"
- **THEN** 28 ticked entries are listed, sorted by last name

#### Scenario: Signed earlier in the portal
- **WHEN** a family signed in the portal two days ago and the pupil's return was completed today
- **THEN** the protocol is in today's list

#### Scenario: Another day
- **WHEN** the admin chooses yesterday
- **THEN** yesterday's protocols are listed

#### Scenario: No protocols
- **WHEN** there are none on the chosen day
- **THEN** the page says so and offers no download

### Requirement: One PDF for all
The admin SHALL be able to download the ticked protocols as one PDF with one page per protocol, in the order of the list. Each page SHALL be identical to the single download, with name, missing accessories and signature.

#### Scenario: Download
- **WHEN** 28 entries are ticked and the admin downloads them
- **THEN** one PDF with 28 pages is saved

#### Scenario: Entry removed
- **WHEN** the admin unticks one entry
- **THEN** the PDF contains all others but not this one

### Requirement: No incomplete collection
If a protocol cannot be loaded or drawn, no PDF SHALL be saved and a message SHALL say so.

#### Scenario: Connection lost
- **WHEN** loading the protocols fails
- **THEN** no file is saved, a message appears and trying again is possible

### Requirement: Hint for printing
The page SHALL tell the admin to print the collection on one side of the paper only.

#### Scenario: Hint
- **WHEN** the list is shown
- **THEN** the hint "einseitig drucken" stands next to the download button

