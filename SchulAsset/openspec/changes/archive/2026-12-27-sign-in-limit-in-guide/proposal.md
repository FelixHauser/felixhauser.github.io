## Why

Supabase limits sign-ins per internet connection. With the default of 150 in 5 minutes, several classes in the school Wi-Fi reach it. The limit of the live project was raised to 600 on 2026-12-27; the guides do not name this setting yet.

## What Changes

- Part 1.4 of both guides: rate limit for sign-ins 600 instead of 150, with the reason.
- Part 6 of both guides: what to do when the message for too many sign-ins appears.
- Both PDF files made again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `setup-guide`: the guide names the sign-in limit

## Impact

`SETUP.md`, `SETUP_EN.md`, `SETUP.pdf`, `SETUP_EN.pdf`. No change of the website or the database.
