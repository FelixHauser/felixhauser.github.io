## ADDED Requirements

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
