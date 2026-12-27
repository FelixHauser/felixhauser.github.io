## Why

One website can serve several schools. An admin should see at a glance for which school they are signed in.

## What Changes

- Admin area, top left: the school's name under "SchulAsset"; on the phone also in the bar at the top.
- The short name is used, the long one if the short one is empty.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `school-config`: the admin area always shows the own school's name

## Impact

`admin.html`, `admin.css`, `school.js`. No change of the database, the lookup page or the portal.
