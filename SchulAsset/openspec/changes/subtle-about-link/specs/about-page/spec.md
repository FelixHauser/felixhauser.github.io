## MODIFIED Requirements

### Requirement: Links to the about page
The sign-in page and the portal SHALL link to the page next to the legal links, labelled in the active language (DE, EN, TR). The admin sidebar SHALL link to it in German, as small text without a button, below "Abmelden" and separated by a thin line.

#### Scenario: Language
- **WHEN** the sign-in page is shown in Turkish
- **THEN** the link has a Turkish label and opens the German page

#### Scenario: From the portal
- **WHEN** a signed-in family opens the page and goes back
- **THEN** it is still signed in

#### Scenario: Admin sidebar
- **WHEN** an admin looks at the bottom of the sidebar
- **THEN** "Über SchulAsset" is the last entry, below the line, and looks like a text link
