# leaver-return Specification

## Purpose
When a pupil leaves the school, the iPad is returned on one page: scan, check, signature on the spot, and one action completes everything without leaving an unclear state.
## Requirements
### Requirement: Page for leavers
The admin area SHALL have a page "Rückgabe Abgänger" in the sidebar, where an iPad is found by scanning its QR code or typing its serial number. The page SHALL only be usable by admins.

#### Scenario: Scan
- **WHEN** an admin scans the QR code of an iPad assigned to a pupil
- **THEN** the pupil's name, the serial number and the form for the condition are shown

#### Scenario: Unknown serial number
- **WHEN** the serial number does not exist
- **THEN** a message says so and the next number can be entered

#### Scenario: iPad not assigned to a pupil
- **WHEN** nobody has the iPad or it belongs to a Lehrkraft
- **THEN** a message says so and no return is possible

#### Scenario: iPad was reported lost
- **WHEN** the iPad has the status lost or stolen and is assigned to a pupil
- **THEN** a notice says so and the return is possible

### Requirement: The pupil signs on the spot
The page SHALL show the Rückgabeprotokoll with name, serial number, condition, defects and the returned and missing accessories, and SHALL ask for the pupil's signature on the same device. During the signature no menu and no data of other people SHALL be visible. Without a signature the return SHALL NOT be completed.

#### Scenario: No signature
- **WHEN** the admin finishes without a signature
- **THEN** a message asks for it and nothing is saved

#### Scenario: Defects without description
- **WHEN** the condition is "mit Mängeln" or "Defekt" and the description is empty
- **THEN** the page asks for the description before the signature

#### Scenario: Already signed in the portal
- **WHEN** the family already signed a Rückgabeprotokoll for this assignment
- **THEN** the page shows this and the return can be completed without a new signature

#### Scenario: Protocol prepared but not signed
- **WHEN** an unsigned Rückgabeprotokoll exists for this assignment
- **THEN** its entries are in the form and it is completed, not created a second time

### Requirement: One action completes the return
Finishing SHALL save the signed protocol, end the assignment, set the iPad to "Zu löschen", invalidate the Leihvertrag, lock the portal access, set the pupil to not active from today and write the history. Afterwards the page SHALL be ready for the next iPad and show a confirmation of the last return.

#### Scenario: Return completed
- **WHEN** the pupil has signed and the admin finishes
- **THEN** the iPad belongs to nobody and has the status "Zu löschen"
- **AND** the pupil is "nicht mehr an der Schule" since today
- **AND** the family cannot sign in to the portal with the old password

#### Scenario: Pupil has another iPad
- **WHEN** the pupil still has a second iPad
- **THEN** this return is completed, the pupil stays active and the page names the other iPad

### Requirement: Failures leave no unclear state
If the protocol or the end of the assignment cannot be saved, the page SHALL stop, say so and keep the entries and the signature. Trying again SHALL NOT create a second protocol. If a later step fails, the page SHALL name it and what to do.

#### Scenario: Protocol cannot be saved
- **WHEN** saving the protocol fails
- **THEN** iPad and pupil are unchanged and the admin can try again

#### Scenario: Assignment cannot be ended
- **WHEN** the protocol was saved but ending the assignment fails, and the admin tries again
- **THEN** the return is completed with exactly one protocol

#### Scenario: Assignment changed meanwhile
- **WHEN** the iPad was given to somebody else while the page was open
- **THEN** the assignment is not changed and a message says so

#### Scenario: Pupil's status cannot be saved
- **WHEN** only setting the pupil to not active fails
- **THEN** the return is completed and a message says to do this on the pupil's page

