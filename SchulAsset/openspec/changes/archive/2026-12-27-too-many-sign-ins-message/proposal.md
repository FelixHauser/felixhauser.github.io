## Why

The sign-in page answers every failed sign-in with "E-Mail / Seriennummer oder Passwort falsch." Supabase also refuses sign-ins when too many come from one internet connection, by default more than about 30 at once. A whole class in the school Wi-Fi can reach that limit, and the families would then believe that their card is wrong. The message must be right before the test days with the colleagues.

## What Changes

- Too many sign-ins: own message that says it is not the password and asks to wait a few minutes.
- No connection to the server: own message, because it is the same mistake in the same place.
- Both in German, English and Turkish, for typing and for scanning the card.
- All other failures keep the message of today, also a locked account.

| | Too many sign-ins | No connection |
|---|---|---|
| de | Zurzeit melden sich zu viele Personen gleichzeitig an. Es liegt nicht an Ihrem Passwort. Bitte warten Sie einige Minuten und versuchen Sie es noch einmal. | Keine Verbindung. Bitte prüfen Sie die Internetverbindung und versuchen Sie es noch einmal. |
| en | Too many people are signing in at the moment. Your password is not the problem. Please wait a few minutes and try again. | No connection. Please check your internet connection and try again. |
| tr | Şu anda çok fazla kişi aynı anda giriş yapıyor. Sorun şifrenizde değil. Lütfen birkaç dakika bekleyip tekrar deneyin. | Bağlantı yok. Lütfen internet bağlantınızı kontrol edip tekrar deneyin. |

## Capabilities

### New Capabilities

- `sign-in-errors`: which message the sign-in page shows when a sign-in fails

### Modified Capabilities

None.

## Impact

`auth.js`, `translations.js`, new version number of the files. No change of the database, the Edge Functions, the printed cards or the setup guides. The limit itself is a setting in the Supabase dashboard and is not part of this change.
