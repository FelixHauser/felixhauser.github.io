## MODIFIED Requirements

### Requirement: Visual aids
The guide SHALL contain diagrams of the parts and their connections, of the choice of the needed chapter, of the order of the steps, of the ways to move and of the order of an update. Connecting lines SHALL NOT cross. Screenshots SHALL show only invented data. The content of each picture SHALL also be given in words.

#### Scenario: Pictures not shown
- **WHEN** the file is opened in a program that does not show pictures
- **THEN** every step can still be carried out

### Requirement: Nothing confidential
The guide SHALL NOT contain passwords, secret keys, QR codes that open an account, codes of the second step or data of real pupils, families or staff. The only exception is the name and role of the author. Private contact data SHALL NOT appear.

#### Scenario: Public repository
- **WHEN** a stranger reads the guide
- **THEN** it gives no access to any installation

## ADDED Requirements

### Requirement: Layout of the guide
Both PDF files SHALL use Helvetica Neue, show the school's logo and address in the header of every page and name the author with role. They SHALL NOT use shaded text boxes. Warnings and untried steps SHALL be marked with words.

#### Scenario: PDF is opened
- **WHEN** a person opens one of the two PDF files
- **THEN** every page has the letterhead and a page number, and no text or table is cut off

### Requirement: Prompts for trial data
The guide SHALL NOT come with CSV files. It SHALL contain prompts with which an AI assistant creates small import files with invented pupils, Lehrkräfte and iPads.

#### Scenario: Trial run with a list
- **WHEN** a file with the columns described in a prompt is imported
- **THEN** the import accepts all rows
