## ADDED Requirements

### Requirement: School identity in the database
Short name, long name, address, Schulträger, logo, privacy text and Impressum SHALL be stored once per school in the database. After signing in, the portal, the lookup page, the admin area and the printed access card SHALL show those of the own school. No page or script SHALL contain the name of a particular school outside the general legal texts.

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

## REMOVED Requirements

### Requirement: School identity in a config file
**Reason**: the identity moves to the database.
**Migration**: see the added requirements of this change.

### Requirement: Where the config is used
**Reason**: the config file no longer exists.
**Migration**: see the added requirements of this change.

### Requirement: Safe fallback
**Reason**: the landing page logo is the fallback now.
**Migration**: see the added requirements of this change.

### Requirement: Read-only display in the panel
**Reason**: the values are edited on the page "Schule".
**Migration**: see the added requirements of this change.

### Requirement: Logo check
**Reason**: the check covers the new places.
**Migration**: see the added requirements of this change.
