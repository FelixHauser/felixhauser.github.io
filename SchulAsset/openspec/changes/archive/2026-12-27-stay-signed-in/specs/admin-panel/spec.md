## MODIFIED Requirements

### Requirement: Panel grouped by subject
The admin panel SHALL show one section each for "Schüler", "Lehrkräfte" and "iPads", followed by "Zugänge", "Anmeldung", "Schule" and "Systemprüfung". Each subject section SHALL list its actions in this order: new, import from CSV, update status from CSV (Schüler and Lehrkräfte only), export as CSV. Each row SHALL show a label and a short description of what it does, and the section titles SHALL have an icon. Row labels SHALL NOT repeat the subject, but the dialogs SHALL keep their titles with the subject.

#### Scenario: Pupil actions together
- **WHEN** an admin opens Verwaltung
- **THEN** the section "Schüler" contains "Neuer Schüler", "Aus CSV importieren", "Status aus CSV aktualisieren" and "Als CSV exportieren", and no row of another subject

#### Scenario: iPads without status update
- **WHEN** an admin looks at the section "iPads"
- **THEN** it contains "Neues iPad", "Aus CSV importieren" and "Als CSV exportieren", and no status update

#### Scenario: Same behaviour as before
- **WHEN** an admin clicks "Aus CSV importieren" in the section "Schüler"
- **THEN** the dialog "Schüler aus CSV importieren" opens, as before

#### Scenario: Section for the own sign-in
- **WHEN** an admin looks at the section "Anmeldung"
- **THEN** it contains the switch "Auf diesem Gerät angemeldet bleiben" and the action "Auf allen Geräten abmelden"
