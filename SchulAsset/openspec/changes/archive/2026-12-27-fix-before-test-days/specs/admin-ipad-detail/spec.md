## ADDED Requirements

### Requirement: An iPad changed meanwhile is not overwritten
"Zuweisen", "Zuweisung aufheben" and "Status ändern" SHALL be saved only if the iPad still has the assigned person and the status shown on the page. Otherwise nothing SHALL be changed: no history entry, no change of the Leihvertrag or the portal password, no access card. A message SHALL say that somebody else changed the iPad, and the page SHALL show the current state.

#### Scenario: Two admins assign the same iPad
- **WHEN** two admins assign the same free iPad to different people at the same moment
- **THEN** exactly one assignment is saved with one history entry and one access card, and the other admin gets the message

#### Scenario: Old page takes back an iPad
- **WHEN** an admin uses "Zuweisung aufheben" or "Status ändern" on a page that still shows the previous person
- **THEN** the new person keeps the iPad, the Leihvertrag and the portal password

#### Scenario: New person created in the dialog
- **WHEN** the assignment is refused after a new person was typed in
- **THEN** the message says that the person exists now and can be chosen from the list

#### Scenario: Nobody else changed anything
- **WHEN** the page is up to date
- **THEN** all three actions work as before
