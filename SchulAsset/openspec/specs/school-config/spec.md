# school-config Specification

## Purpose

Each school sets its names, address, Schulträger, logo and legal texts itself in the admin area. They are stored once per school in the database; only the logo of the landing page is a file.
## Requirements
### Requirement: School identity in the database
Short name, long name, address, Schulträger, logo, privacy text and Impressum SHALL be stored once per school in the database. After signing in, the portal, the lookup page, the admin area and the printed access card SHALL show those of the own school. No page or script SHALL contain the name of a particular school outside the general legal texts and the credits on the about page.

#### Scenario: Two schools
- **WHEN** families of two schools sign in on the same website
- **THEN** each sees the logo of its own school

#### Scenario: No logo or no answer
- **WHEN** a school has no logo, or its data cannot be read
- **THEN** the page works and shows the logo of the landing page

### Requirement: Admins edit their school in the app
The page "Schule" SHALL let an admin change all these values, upload a logo and preview the texts. Text SHALL be shown as text, never as HTML. Without an own logo, this page and the panel SHALL say so instead of showing the logo of the landing page.

#### Scenario: New address
- **WHEN** an admin saves a new address
- **THEN** it is stored with the admin's login and the time, and the next printed access card shows it

#### Scenario: Logo
- **WHEN** an admin chooses a large PNG or JPEG
- **THEN** it is scaled down, shown as a preview and used after saving

#### Scenario: Unsuitable file
- **WHEN** the file is not a PNG or JPEG
- **THEN** a message says so and nothing is saved

#### Scenario: Markup
- **WHEN** a name or text contains `<b>x</b>`
- **THEN** it is displayed as literal text

### Requirement: Logo of the landing page
The sign-in page and the pages with the sign-in card SHALL show the file `schulasset_logo.png`, whatever school a person belongs to. Replacing this file SHALL be enough to change it.

#### Scenario: Shared website
- **WHEN** a Schulträger puts its own logo there
- **THEN** it is shown before signing in, and the logo of the school after signing in

### Requirement: The school in documents
The Leihvertrag SHALL contain the short name and the headings of generated documents the long name of the own school. The damage report form SHALL name the own school. If the school cannot be read, no document SHALL be created and a message SHALL say so.

#### Scenario: Second school
- **WHEN** an admin of another school downloads a protocol
- **THEN** its heading names that school

### Requirement: Signed contracts keep the school's name
The name of the school SHALL be saved with each signed Leihvertrag by the database and SHALL NOT change afterwards.

#### Scenario: School renamed
- **WHEN** a school changes its short name and a contract signed before is downloaded
- **THEN** the contract shows the name at the time of signing

### Requirement: Logo check in the Systemprüfung
The Systemprüfung SHALL report whether the logo of the landing page can be loaded and whether the school has its own logo and legal texts.

#### Scenario: Missing text
- **WHEN** the school has no privacy text
- **THEN** the check names it as missing

### Requirement: School name in the admin area
Every view of the admin area SHALL show the short name of the signed-in admin's own school under "SchulAsset", or the long name if there is no short one. On narrow screens it SHALL also be in the bar at the top.

#### Scenario: Several schools on one website
- **WHEN** admins of two schools sign in on the same website
- **THEN** each sees the name of the own school

#### Scenario: Name changed
- **WHEN** an admin saves a new name on the page "Schule"
- **THEN** the new name is shown without loading the page again

#### Scenario: Name not available
- **WHEN** the school cannot be loaded
- **THEN** only "SchulAsset" is shown and the admin area works

### Requirement: Period for data of former pupils
Each school SHALL set on the page "Schule" for how many full years data of former pupils is kept, from 1 to 30, with 5 as the default.

#### Scenario: Period changed
- **WHEN** an admin changes the period from 5 to 6 years
- **THEN** only pupils inactive for more than 6 years can be deleted, and other schools are unchanged

### Requirement: One period for old data
The period set on the page "Schule" SHALL apply to former pupils, former Lehrkräfte and decommissioned iPads.

#### Scenario: Period shown
- **WHEN** an admin opens the page "Schule"
- **THEN** the field says that it applies to all three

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

