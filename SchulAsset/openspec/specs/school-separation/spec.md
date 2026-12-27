# school-separation Specification

## Purpose
Several schools can share one database, and each one sees only its own data: every row and every login belongs to exactly one school, and the database enforces this. With a single school the app is complete and nobody notices the separation.
## Requirements
### Requirement: Every row and login belongs to one school
Every row with data of a school and every login SHALL belong to exactly one school, identified by its official school number. The database SHALL enter the number by itself. The pages SHALL NOT send it, and nobody SHALL have to enter it in the app.

#### Scenario: New pupil
- **WHEN** an admin adds a pupil
- **THEN** the pupil belongs to the admin's school

#### Scenario: Document of an iPad
- **WHEN** a family files a report or an admin creates a protocol
- **THEN** it belongs to the school of the iPad, even if the request names another school

### Requirement: A login reaches only its own school
Admins, Lehrkräfte and families SHALL be able to read, add, change and delete only rows of their own school, within the existing rules for their role. The database SHALL enforce this for every request, whether it comes from a page or not. A login without a school SHALL reach nothing.

#### Scenario: Admin reads all pupils
- **WHEN** an admin of school A sends a request for all pupils
- **THEN** only pupils of school A are returned

#### Scenario: Admin changes a row of another school
- **WHEN** an admin of school A sends a request that changes, adds or deletes a row of school B
- **THEN** nothing of school B is changed

#### Scenario: Numbers on the dashboard
- **WHEN** two schools have iPads
- **THEN** each admin sees only the numbers of the own school

### Requirement: No assignment across schools
The database SHALL refuse to assign an iPad to a pupil or Lehrkraft of another school.

#### Scenario: Pupil of another school
- **WHEN** a request assigns an iPad of school A to a pupil of school B
- **THEN** it is refused and the iPad stays unchanged

### Requirement: Serial numbers are unique across all schools
A serial number SHALL exist only once in the whole system, because it is the family's user name.

#### Scenario: Two schools add the same serial number
- **WHEN** school B adds a serial number that exists at school A
- **THEN** it is refused and no data of school A is shown

### Requirement: Complete with a single school
With exactly one school, SchulAsset SHALL behave as before for admins, Lehrkräfte and families, without any setting, extra step or visible school number. New rows without a login, for example from the SQL Editor, SHALL get the only school. A later decision for or against further schools SHALL NOT need a change to tables, rules or pages of the existing school.

#### Scenario: One school
- **WHEN** only one school is stored
- **THEN** all pages and earlier tests work as before the change

#### Scenario: First admin by hand
- **WHEN** the role of the first admin is entered by hand without a school number and there is one school
- **THEN** the login belongs to that school

#### Scenario: Several schools and no number
- **WHEN** a row without a school is entered by hand and there are several schools
- **THEN** it is refused instead of guessed

### Requirement: Adding a school
A further school SHALL need only its number and name in the table `schools` and its first admin. Only the operator SHALL be able to do this, in Supabase. An admin SHALL only be able to change the identity of the own school (names, address, Schulträger, logo, legal texts). The database SHALL enforce this. Without signing in, only the legal texts and the name shown with them SHALL be readable.

#### Scenario: Second school
- **WHEN** the operator adds a second school and its first admin
- **THEN** that admin starts with empty lists and an own Leihvertrag draft, and the first school notices nothing

#### Scenario: Admin tries to add a school
- **WHEN** an admin's login sends a request that adds or deletes a school, changes a school number or changes another school
- **THEN** it is refused and nothing is changed

#### Scenario: Lehrkraft or family
- **WHEN** a Lehrkraft or a family sends a request that changes the school
- **THEN** it is refused

### Requirement: Existing data stays unchanged
Introducing the separation SHALL give all existing rows the number of the existing school and SHALL NOT change any other stored value. It SHALL be reversible while there is one school.

#### Scenario: Published contract and history
- **WHEN** the change has been run
- **THEN** contract versions and history entries are the same as before, apart from the new column

