## Why

The logo file is called `mlks_logo.png`, after the Martin-Luther-King-Schule. More schools may use SchulAsset, and a school that installs it would put its own logo into a file named after another school.

## What Changes

- The file `mlks_logo.png` is renamed to `school_logo.png`. The picture stays the same.
- All places that name the file use the new name: `school-config.js` and the eight pages that show the logo.
- The old file is removed.

Nothing changes for users. Not part of this change: the school's name in the pages and one folder per school (`school-folders`, only when a second school joins).

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `school-config`: name of the default logo file

## Impact

- **Files:** the logo, `school-config.js`, `login.html`, `portal.html`, `admin.html`, `lookup.html`, `password.html`, `second-step.html`, `datenschutz.html`, `impressum.html`
- **Database, Edge Functions:** none
