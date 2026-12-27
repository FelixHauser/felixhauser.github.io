# portal-layout Specification

## Purpose
Families mostly use the portal on a phone: its main page fits on narrow screens in all languages, with a complete header.
## Requirements
### Requirement: The portal fits on narrow phones
The portal's main page SHALL NOT be wider than the screen on screens from 320 px width, in German, English and Turkish.

#### Scenario: Small phone in German
- **WHEN** a family opens the portal in German on a 320 px wide screen
- **THEN** the page cannot be moved sideways

#### Scenario: Language is changed
- **WHEN** the family switches to English or Turkish on a narrow phone
- **THEN** the page still fits on the screen

### Requirement: The header stays complete
On narrow phones the header SHALL show the logo, all three language buttons and the logout button completely. The logo SHALL keep its proportions.

#### Scenario: Header on a narrow phone
- **WHEN** the portal is shown on a 320 px wide screen
- **THEN** logo, language buttons and logout button are completely visible and do not overlap
- **AND** the logo is smaller but not distorted

#### Scenario: Larger screen
- **WHEN** the portal is shown on a screen wider than 420 px
- **THEN** the header looks the same as before this change

### Requirement: Details of a protocol are completely readable
In the portal all details of an Übergabe- or Rückgabeprotokoll SHALL be shown completely on screens from 320 px width, with line breaks where needed.

#### Scenario: Long accessories and defects
- **WHEN** a protocol has a long text for accessories or defects, or a very long word
- **THEN** the whole text can be read and the page cannot be moved sideways

