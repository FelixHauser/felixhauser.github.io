## ADDED Requirements

### Requirement: A family signs a valid contract version
A portal login SHALL only be able to sign the current version of the Leihvertrag, or one that was replaced less than 24 hours ago.

#### Scenario: Current version
- **WHEN** a family signs the current version
- **THEN** the signature is stored

#### Scenario: Dialog was open during the change
- **WHEN** a new version is published while a family is reading the previous one, and the family then signs
- **THEN** the signature is stored with the version the family read

#### Scenario: Old, unknown or unpublished version
- **WHEN** a request signs a version replaced long ago, a draft or a version that does not exist
- **THEN** it is refused
