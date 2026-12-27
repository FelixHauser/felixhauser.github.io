## ADDED Requirements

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
