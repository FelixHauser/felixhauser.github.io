## Context

The whole school usually shares one internet address, so Supabase counts all its sign-ins together.

## Decisions

- 600 in 5 minutes: about 120 per minute, roughly four classes. Not more, because the limit also slows down guessing of passwords.
- The other limits stay at their defaults.

## Risks / Trade-offs

- The value was not tried with many real devices yet. → Test M3 of the test plan; if needed, the guides are corrected.
