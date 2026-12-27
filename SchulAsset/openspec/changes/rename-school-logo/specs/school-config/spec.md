## MODIFIED Requirements

### Requirement: Safe fallback
If the config file is missing, broken or incomplete, every page SHALL still work and show the built-in defaults ("Martin Luther King Schule", "Stadt Marl", `school_logo.png`). Configured text SHALL be inserted as text, never as HTML.

#### Scenario: Config missing
- **WHEN** `school-config.js` cannot be loaded
- **THEN** the login page works and shows the default logo and name

#### Scenario: Markup in the name
- **WHEN** the configured name contains `<b>x</b>`
- **THEN** it is displayed as literal text

