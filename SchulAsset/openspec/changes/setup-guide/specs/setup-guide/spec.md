## ADDED Requirements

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
The guide SHALL contain diagrams of the parts and their connections, of the choice of the needed chapter, and of the order of the steps. The content of each diagram and screenshot SHALL also be given in words.

#### Scenario: Pictures not shown
- **WHEN** the file is opened in a program that shows neither diagrams nor pictures
- **THEN** every step can still be carried out

### Requirement: Nothing confidential
The guide and its screenshots SHALL NOT contain passwords, secret keys, QR codes, codes of the second step or data of real pupils, families or staff.

#### Scenario: Public repository
- **WHEN** a stranger reads the guide
- **THEN** it gives no access to any installation

### Requirement: Statements are tried
Every step SHALL have been carried out before it is described as working. Steps that could not be tried SHALL be marked.

#### Scenario: Step not tried
- **WHEN** a way of moving could not be tested
- **THEN** the guide says so at that place
