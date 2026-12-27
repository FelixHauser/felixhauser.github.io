## ADDED Requirements

### Requirement: Which legal text is shown
Each legal page SHALL show the text of the school named in its address; without one, the text of the only school in the database. With several schools and none named, or if the school has no text, the general text of the website SHALL be shown. The portal SHALL link to the texts of the own school.

#### Scenario: One school
- **WHEN** a visitor opens the page from the sign-in page and there is one school with a text
- **THEN** the text of that school is shown

#### Scenario: Several schools
- **WHEN** a visitor opens the page from the sign-in page and there are several schools
- **THEN** the general text is shown

#### Scenario: From the portal
- **WHEN** a family opens the page from the portal
- **THEN** the text of its school is shown, with the name of the school

## MODIFIED Requirements

### Requirement: Legal pages exist and are public
The system SHALL provide a Datenschutzerklärung page (`datenschutz.html`) and an Impressum page (`impressum.html`) that load without authentication and without loading resources from third-party hosts. The only other host they contact SHALL be the school's database, for the text. If it does not answer, the general text SHALL be shown.

#### Scenario: Visitor opens the Datenschutzerklärung without logging in
- **WHEN** a visitor who is not logged in opens `datenschutz.html`
- **THEN** the page displays the Datenschutzerklärung content
- **AND** no redirect to the login page occurs

#### Scenario: Supabase is unavailable
- **WHEN** a visitor opens `impressum.html` while Supabase is paused or unreachable
- **THEN** the page displays the general text without errors

### Requirement: Placeholder content is clearly marked
While a page shows a text that has not been supplied yet, it SHALL display a visible German notice stating that the content is placeholder text and not legally valid. The notice SHALL NOT appear with the text of a school. The placeholder in the file SHALL carry an HTML comment.

#### Scenario: Placeholder notice is visible
- **WHEN** a visitor opens either legal page before a real text has been supplied
- **THEN** a prominent notice above the content states that the text is a placeholder and not legally valid

#### Scenario: Text of the school
- **WHEN** the school has saved its text
- **THEN** it is shown without the notice
