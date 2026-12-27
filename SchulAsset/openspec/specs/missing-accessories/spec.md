# missing-accessories Specification

## Purpose
Chargers, cables and cases that are not returned are recorded truthfully in the signed Rückgabeprotokoll and stay on a list until they are handed in.
## Requirements
### Requirement: Accessories are checked at every return
Every new Rückgabeprotokoll SHALL record for Schutzhülle mit Tastatur, Netzgerät and Netzkabel whether the part was returned, on the page for leavers and in the normal dialog. No part SHALL be ticked in advance. If a part is not ticked, the app SHALL ask for confirmation that it is missing.

#### Scenario: Cable is missing
- **WHEN** the admin ticks Schutzhülle and Netzgerät only and confirms that the Netzkabel is missing
- **THEN** the protocol is stored with the Netzkabel as missing

#### Scenario: Forgotten to tick
- **WHEN** the admin continues without ticking anything
- **THEN** the app names all three parts as missing and asks for confirmation

### Requirement: The protocol states what is missing
The protocol SHALL list the returned and the missing parts before the signature, on the page for leavers and in the portal in the selected language, and in the PDF. It SHALL NOT state that a missing part was returned.

#### Scenario: PDF with a missing part
- **WHEN** a protocol without Netzgerät is downloaded
- **THEN** the PDF lists the Netzgerät as not returned and the other parts as returned

#### Scenario: Protocol from before
- **WHEN** a protocol without recorded accessories is downloaded
- **THEN** the PDF has the same text as before

### Requirement: List of missing accessories
"Pending" SHALL have a tab "Fehlendes Zubehör" with all signed protocols with missing parts that were not handed in later: pupil's name, address, serial number, missing parts and date of the return. It SHALL include former pupils and pupils whose iPad has a new owner.

#### Scenario: Former pupil
- **WHEN** a pupil left the school without returning the Netzkabel
- **THEN** the list shows the pupil with "Netzkabel"

#### Scenario: Download
- **WHEN** the admin downloads the list
- **THEN** a CSV file contains the same entries

### Requirement: Parts handed in later
The admin SHALL be able to mark an entry as "Nachgereicht". The entry SHALL disappear from the list and the iPad's history SHALL record it. The signed protocol SHALL NOT change.

#### Scenario: Cable arrives later
- **WHEN** the admin clicks "Nachgereicht" and confirms
- **THEN** the entry is no longer in the list and the history names the part
- **AND** the PDF of the protocol still shows it as missing at the return

