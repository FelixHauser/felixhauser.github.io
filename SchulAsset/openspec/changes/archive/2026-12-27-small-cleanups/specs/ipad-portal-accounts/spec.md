## ADDED Requirements

### Requirement: Strong and readable iPad passwords
Generated portal passwords SHALL come from a cryptographically secure random generator, evenly distributed over at least 40 million combinations, and SHALL consist of two German words and a number, separated by hyphens.

#### Scenario: New password
- **WHEN** an admin creates a portal login or a new password
- **THEN** the password looks like `Blau-Hund-4827`

#### Scenario: Cards already printed
- **WHEN** a family uses a card printed before this change
- **THEN** it can still sign in
