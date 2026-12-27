## Context

The sidebar footer holds the e-mail address and three actions with the class `logout-btn`; the link used the same class.

## Goals / Non-Goals

**Goals:** a link that can be found but does not compete with the actions.

**Non-Goals:** changes to the other buttons.

## Decisions

- Own class `sidebar-about`: size and colour of the e-mail address, line in the colour of the other sidebar lines, underlined on hover and keyboard focus like the links on the sign-in page.

## Risks / Trade-offs

- Small text is harder to tap on a phone → padding above and below enlarges the area.
