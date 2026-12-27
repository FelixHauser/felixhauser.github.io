## MODIFIED Requirements

### Requirement: School identity in the database
Short name, long name, address, Schulträger, logo, privacy text and Impressum SHALL be stored once per school in the database. After signing in, the portal, the lookup page, the admin area and the printed access card SHALL show those of the own school. No page or script SHALL contain the name of a particular school outside the general legal texts and the credits on the about page.

#### Scenario: Two schools
- **WHEN** families of two schools sign in on the same website
- **THEN** each sees the logo of its own school

#### Scenario: No logo or no answer
- **WHEN** a school has no logo, or its data cannot be read
- **THEN** the page works and shows the logo of the landing page

