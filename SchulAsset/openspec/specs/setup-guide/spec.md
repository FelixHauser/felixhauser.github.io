# setup-guide Specification

## Purpose
An IT person can set up, move and run SchulAsset with one written guide, without help from the people who built it.
## Requirements
### Requirement: Guide for a new installation
The repository SHALL contain `SETUP.md`, a German guide with which an IT person who knows neither SchulAsset nor Supabase can set up the database, the Edge Functions, the website and the first admin. Every step SHALL say what to do, why, and how to check the result.

#### Scenario: New installation
- **WHEN** a person follows the guide with an empty Supabase project and an empty web space
- **THEN** the database check shows only OK, the first admin can sign in with the second step, and a test iPad can be assigned and opened by a family login

#### Scenario: A step fails
- **WHEN** the check of a step does not show the expected result
- **THEN** the guide names the likely causes

### Requirement: Moving an installation
The guide SHALL describe moving only the website, only the Supabase account, or both, and SHALL say what happens to data, logins, the second step and printed QR cards. Anything that cannot be moved SHALL be named.

#### Scenario: New address
- **WHEN** the website gets a new address
- **THEN** the guide says which settings change and what to do about cards already printed

### Requirement: Operation
The guide SHALL describe updates, the database check, backups, adding a school and the loss of the phone of the only admin.

#### Scenario: Update with a database change
- **WHEN** a new version changes the database
- **THEN** the guide says in which order database, Edge Functions and website are updated

### Requirement: Visual aids
The guide SHALL contain diagrams of the parts and their connections, of the choice of the needed chapter, and of the order of the steps. The content of each diagram SHALL also be given in words.

#### Scenario: Pictures not shown
- **WHEN** the file is opened in a program that does not show diagrams
- **THEN** every step can still be carried out

### Requirement: Nothing confidential
The guide SHALL NOT contain passwords, secret keys, QR codes, codes of the second step or data of real pupils, families or staff.

#### Scenario: Public repository
- **WHEN** a stranger reads the guide
- **THEN** it gives no access to any installation

### Requirement: Untried steps are marked
Steps that follow only the documentation of Supabase and were not carried out with SchulAsset SHALL be marked. The guide SHALL say whether it was followed completely with an empty project.

#### Scenario: Step not tried
- **WHEN** a way of moving could not be tested
- **THEN** the guide says so at that place

### Requirement: English version and PDF
`SETUP_EN.md` SHALL have the same parts and steps as `SETUP.md` and give the German labels of the app with their English meaning. Both SHALL also exist as PDF, made from the Markdown files.

#### Scenario: Guide changed
- **WHEN** a step in `SETUP.md` changes
- **THEN** the change is only finished when `SETUP_EN.md` and both PDF files are changed too

### Requirement: Password e-mail is checked
The guide SHALL link the file with the German text of the password e-mail, and its final test SHALL say that this e-mail arrives in German and which step to repeat if it does not.

#### Scenario: Text not entered
- **WHEN** the e-mail in the final test arrives in English
- **THEN** the guide leads back to the step in which the text is entered

### Requirement: Sign-in limit
The guide SHALL name the Supabase setting that limits sign-ins per internet connection, the value for a school, the reason, and what to do when the limit is reached.

#### Scenario: Several classes sign in
- **WHEN** families see the message that too many people are signing in
- **THEN** the troubleshooting part leads to the setting and its value

