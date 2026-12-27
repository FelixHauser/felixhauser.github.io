## ADDED Requirements

### Requirement: Emptying a school in two parts
`supabase/operator-tasks.sql` SHALL contain a task that first shows what would be deleted without changing anything, and deletes in a second part only if the typed numbers of pupils, Lehrkräfte, iPads and logins match the current ones. It SHALL delete everything or nothing.

#### Scenario: Numbers match
- **WHEN** the second part is run with the numbers from the first part
- **THEN** all pupils, Lehrkräfte, iPads, their documents and history and their logins are deleted, and the school's details stay

#### Scenario: Something changed or was not filled in
- **WHEN** a number does not match or still has the value of the file
- **THEN** nothing is deleted and the message names the difference

### Requirement: No admin is lost by mistake
The task SHALL keep exactly the admins named by e-mail, with password and second step. It SHALL stop if none is named or if a named e-mail is not an admin of the school.

#### Scenario: Mistyped e-mail
- **WHEN** a named e-mail is not an admin of the school
- **THEN** nothing is deleted

#### Scenario: Kept admin
- **WHEN** the school has been emptied
- **THEN** the named admin signs in with the same password and the same authenticator app

### Requirement: Leihvertrag versions
The task SHALL delete only the versions named, also published ones, and SHALL stop if no published version would be left. Afterwards published versions SHALL be protected as before.

#### Scenario: Test version
- **WHEN** `TEST_1` is named
- **THEN** only this version is deleted, and deleting another published version is refused again

### Requirement: Other schools stay untouched
The task SHALL change nothing that belongs to another school.

#### Scenario: Two schools
- **WHEN** one of two schools is emptied
- **THEN** all people, iPads, documents, logins and versions of the other school are unchanged

### Requirement: Date of a test iPad
The file SHALL contain a task that sets the date since when an iPad is decommissioned to an earlier day, only for a decommissioned iPad whose serial number starts with `ZZ`.

#### Scenario: Real iPad
- **WHEN** the serial number does not start with `ZZ` or the iPad is not decommissioned
- **THEN** nothing is changed and a message appears

### Requirement: Nothing runs by accident
Both tasks SHALL be commented out, so running the whole file changes nothing.

#### Scenario: Whole file
- **WHEN** the whole file is run
- **THEN** the database is unchanged
