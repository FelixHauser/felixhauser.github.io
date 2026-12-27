## MODIFIED Requirements

### Requirement: Read-only display in the panel
The panel section "Schule" SHALL show the configured name, Schulträger and logo preview and a short description of how to change them. It SHALL NOT offer editing or uploading them. The Leihvertrag is not part of the config file; the section SHALL only show its version and lead to its own page.

#### Scenario: Opening the section
- **WHEN** an admin opens the Verwaltung panel
- **THEN** the "Schule" section shows the values the app is using, without any input fields
