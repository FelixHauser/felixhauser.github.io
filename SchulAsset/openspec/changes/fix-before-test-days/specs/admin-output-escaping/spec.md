## ADDED Requirements

### Requirement: Protocol details in the portal are escaped
Text from the database that the portal shows in the details of a protocol SHALL pass through `escapeHtml`.

#### Scenario: Markup in the accessories
- **WHEN** an admin types `<b>Hülle</b>` or a script as accessories or defects
- **THEN** the family sees exactly this text, and nothing runs
