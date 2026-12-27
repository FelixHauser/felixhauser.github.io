## Context

`school-config.js` holds the path of the logo. The pages name the file as well, as a default in case the config cannot be loaded. The two legal pages load no scripts and name it only there.

## Decisions

### Name: `school_logo.png`
Says what it is, for every school. Replacing the logo then only means replacing this file; no page and no config has to be changed.

### No copy under the old name
The old name is used nowhere else in the repository.

## Risks / Trade-offs

- **A page that is open or stored in the browser during the update** may miss the logo for a few minutes, until it is reloaded. Only the picture is affected.
