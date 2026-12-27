## MODIFIED Requirements

### Requirement: Only teacher and admin logins
The function SHALL act only on logins of the calling admin's school that have the role `teacher` or `admin`. A login of another school SHALL be answered like one that does not exist. It SHALL refuse every address ending in `@schulasset.local` and every login without such a role, so iPad portal logins can never be changed by it.

#### Scenario: Portal login
- **WHEN** an id of an iPad portal login is sent
- **THEN** the entry is refused and the account is unchanged

#### Scenario: Login of another school
- **WHEN** an admin sends the id of a login of another school
- **THEN** the entry is refused, the login is unchanged and nothing about it is revealed

### Requirement: Safety rules on the server
The function SHALL refuse to lock or delete the login of the calling admin, and SHALL refuse any lock or delete that would leave the school without an active admin, counting all entries of the call together. Setting a new password for one's own login SHALL be allowed.

#### Scenario: Own login
- **WHEN** an admin tries to lock or delete their own login
- **THEN** the entry is refused with an explanation

#### Scenario: Last active admin
- **WHEN** an admin tries to lock the only other active admin while being the one to be removed in the same call
- **THEN** the entries that would leave no active admin are refused

#### Scenario: Admins of another school do not count
- **WHEN** a school has one active admin and another school has several
- **THEN** the login of that one admin cannot be locked or deleted

### Requirement: Listing logins
The function SHALL return the teacher and admin logins of the calling admin's school with e-mail, role, whether locked and the last sign-in, and SHALL NOT return iPad portal logins or any password data.

#### Scenario: List
- **WHEN** an admin opens a page that shows logins
- **THEN** the list contains teachers and admins only, each marked active or locked
