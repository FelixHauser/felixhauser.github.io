# password-email Specification

## Purpose
The e-mail sent after "Passwort vergessen?" is written in German, names SchulAsset but no school, and tells the person what to do if they did not ask for it.
## Requirements
### Requirement: German password e-mail
The e-mail after "Passwort vergessen?" SHALL be in German, name SchulAsset but no school, contain the link, and say what to do if the person did not ask for it. Its text SHALL be kept in the repository, and the setup guide SHALL say where to enter it.

#### Scenario: Forgotten password
- **WHEN** a Lehrkraft clicks "Passwort vergessen?"
- **THEN** a German e-mail arrives whose link opens the page for the new password

