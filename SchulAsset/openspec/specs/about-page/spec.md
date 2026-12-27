# about-page Specification

## Purpose
A public page says who designed SchulAsset, where it was made, how it was programmed and which open-source projects it uses.
## Requirements
### Requirement: About page
The system SHALL provide a public German page "Über SchulAsset" that names, in formal and neutral wording, the designer and architect of website and database, the Martin-Luther-King-Schule in Marl as the place where it was made, the technology used, and that it was programmed in Visual Studio Code with the AI agent Claude (Anthropic) following human guidelines. It SHALL NOT name the hosting or contain an e-mail address. It SHALL work without a login and without the database, and SHALL load nothing from third-party hosts.

#### Scenario: Visitor without a login
- **WHEN** a visitor opens the page without signing in
- **THEN** all credits are shown

#### Scenario: Another school
- **WHEN** a family of another school opens the page
- **THEN** the same text is shown

#### Scenario: Back link
- **WHEN** a visitor clicks the back link
- **THEN** the previous page is shown, or the sign-in page if there is none

### Requirement: Open-source credits are complete
The page SHALL list every third-party library loaded by a page or script and every font file delivered with the website, each with its purpose, author, licence and a link to the project or licence text.

#### Scenario: Library added
- **WHEN** a library is added to a page
- **THEN** the change is only finished when the library is listed on the about page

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

