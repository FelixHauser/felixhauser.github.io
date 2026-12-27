# database-schema Specification

## Purpose
The structure of the database is a file in the project: it can be built again at any time, and one query shows whether a database still matches the file.
## Requirements
### Requirement: Structure in one file
`supabase/schema.sql` SHALL build the complete structure of the database (tables, constraints, indexes, functions, triggers, access rules, rights) in an empty Supabase project, with the same result as the live database. It SHALL contain no data of persons and no school.

#### Scenario: Empty project
- **WHEN** the file is run in an empty Supabase project
- **THEN** the check shows no difference, and the app works after the first school and the first admin are added

#### Scenario: Database in use
- **WHEN** the file is run in a database that already has one of the tables
- **THEN** it stops with a clear message and nothing is changed

#### Scenario: Different default rights
- **WHEN** a Supabase project gives new tables other rights by itself
- **THEN** the rights after running the file are the same

### Requirement: Comparison with a database
`supabase/check-schema.sql` SHALL compare the database it is run in with `schema.sql` and list each missing, additional or different item by kind and name. It SHALL only read and SHALL show no data of persons.

#### Scenario: No difference
- **WHEN** the database matches the file
- **THEN** every line says OK

#### Scenario: Changed by hand
- **WHEN** a rule, right, function, trigger or column was changed, added or removed only in the database
- **THEN** the item is listed with its name and the kind of difference

#### Scenario: Table without school rule
- **WHEN** a table has no row level security or no rule `own_school` and is not a known exception
- **THEN** the check reports it, even if the file has the same gap

### Requirement: Check belongs to the file
The check SHALL be generated from `schema.sql` by running it in an empty test database, never from the live database and never by hand.

#### Scenario: File changed
- **WHEN** `schema.sql` was changed and the check was generated again
- **THEN** a live database without this change shows the difference

### Requirement: Changes of the database are finished with file and check
A change of the database SHALL only count as finished when `schema.sql` contains it and the check on the live database shows only OK. SQL files of earlier changes SHALL be kept separately and marked as not to be run again.

#### Scenario: Looking for the current structure
- **WHEN** somebody wants to know the current structure or build it
- **THEN** one file is enough, and no earlier change has to be run

### Requirement: Only needed rights
`anon`, `authenticated` and `service_role` SHALL have no table rights beyond reading, inserting, updating and deleting where the app needs them. Every function that runs with the rights of its owner SHALL have a fixed search path. Trigger functions SHALL NOT be executable by `PUBLIC`, `anon` or `authenticated`.

#### Scenario: Rights in the database
- **WHEN** the rights of the three roles are listed
- **THEN** none has `TRUNCATE`, `REFERENCES`, `TRIGGER` or `MAINTAIN` on a table of the app

#### Scenario: Triggers still work
- **WHEN** a portal login is created or a family confirms the handover
- **THEN** the role is entered and the iPad gets the status `in_use`, as before

### Requirement: Serial numbers are unique in any spelling
A serial number SHALL exist only once in the database, regardless of upper and lower case.

#### Scenario: Other spelling
- **WHEN** an iPad `abc1` is added and `ABC1` exists
- **THEN** it is refused and the app says that the serial number is already there

