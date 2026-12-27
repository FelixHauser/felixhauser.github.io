# distribution-package Specification

## Purpose
Another school gets everything it needs to run SchulAsset in one file, without details of the own installation.
## Requirements
### Requirement: Package for another school
A script SHALL create one ZIP file with everything the setup guide needs: website files, database files, Edge Functions and both guides. It SHALL NOT change the project folder.

#### Scenario: Package used
- **WHEN** a person unpacks the file and follows the setup guide
- **THEN** every file named in the guide is there

### Requirement: Nothing of the own installation
The package SHALL contain neither the address and key of the own Supabase project nor the school's logo as logo of the sign-in page, nor internal notes. If the address of the own project is found in the package, the script SHALL stop without a ZIP file.

#### Scenario: Own address left in a file
- **WHEN** a file of the package contains the address of the own Supabase project
- **THEN** the script names the file and creates no ZIP file

