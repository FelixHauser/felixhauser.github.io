<header>

![Martin-Luther-King-Schule](setup-images/logo.png)

Martin-Luther-King-Schule · Georg-Herwegh-Str. 67 · 45772 Marl

</header>

# SchulAsset einrichten und betreiben

Anleitung für IT-Fachleute

Dr. Marçal Casas Cartagena · Lehrkraft und IT-Verantwortung · Konzeption, Design und Architektur von SchulAsset

Fassung vom 28.12.2026 · Englische Fassung: [`SETUP_EN.md`](SETUP_EN.md)

Diese Anleitung richtet sich an alle, die SchulAsset neu einrichten, umziehen oder betreuen. Vorkenntnisse zu SchulAsset oder Supabase sind nicht nötig. SchulAsset ist an der Martin-Luther-King-Schule entstanden. Andere Schulen tragen Name, Adresse und Logo in SchulAsset selbst ein, siehe [3.2](#32-angaben-zur-schule).

**So ist jeder Schritt aufgebaut:** was zu tun ist, *Warum* und *Prüfen*. Gehen Sie erst weiter, wenn die Prüfung stimmt.

**Markierungen**

- **Vorsicht:** Hier kann man etwas kaputt machen oder Daten verlieren.
- Schritte ohne Markierung sind einzeln erprobt oder im laufenden Betrieb so eingestellt. Die Anleitung wurde aber noch nicht in einem Stück mit einem leeren Projekt durchgespielt.
- **Nicht erprobt:** Dieser Schritt folgt der Dokumentation von Supabase, wurde mit SchulAsset aber noch nicht erprobt. Bitte zuerst mit Testdaten ausführen.

Supabase ändert seine Oberfläche öfter. Heißt ein Menü anders als hier, suchen Sie den Begriff in der Nähe.

## Inhalt

- [0. Überblick](#0-überblick)
- [1. Supabase einrichten](#1-supabase-einrichten)
- [2. Website einrichten](#2-website-einrichten)
- [3. Erste Anmeldung und Probelauf](#3-erste-anmeldung-und-probelauf)
- [4. Bestehende Installation umziehen](#4-bestehende-installation-umziehen)
- [5. Betrieb](#5-betrieb)
- [6. Fehler finden](#6-fehler-finden)
- [Anhang: Prompts für Testdaten](#anhang-prompts-für-testdaten)

---

## 0. Überblick

### Wie die Teile zusammenarbeiten

![Webspace, Browser, Supabase-Projekt und Mailserver mit ihren Verbindungen](setup-images/parts-de.svg)

SchulAsset besteht aus zwei Teilen:

1. **Website:** einfache Dateien auf einem beliebigen Webspace. Dort läuft kein Programm und dort liegen keine Daten. PHP oder eine Datenbank beim Webhoster sind nicht nötig.
2. **Supabase-Projekt:** Hier liegen alle Daten und Zugänge. Der Browser spricht direkt mit Supabase. Was jemand sehen und ändern darf, entscheiden Regeln in der Datenbank, nicht die Website.

Drei kleine Serverprogramme bei Supabase (*Edge Functions*) legen Zugänge an und verwalten sie. Bibliotheken, zum Beispiel für PDF-Dateien und QR-Codes, lädt der Browser von öffentlichen Servern (CDN).

### Welchen Teil brauche ich?

![Vier Vorhaben und der passende Teil dieser Anleitung](setup-images/choice-de.svg)

| Vorhaben | Teil |
|---|---|
| Neu einrichten | [1](#1-supabase-einrichten), [2](#2-website-einrichten) und [3](#3-erste-anmeldung-und-probelauf) |
| Neue Internetadresse | [4.1](#41-nur-die-website-neue-internetadresse) |
| Projekt an ein anderes Supabase-Konto übergeben, zum Beispiel an den Schulträger | [4.2](#42-das-supabase-projekt-an-eine-andere-organisation-übergeben) |
| Andere Region oder neues Projekt | [4.3](#43-in-ein-neues-projekt-kopieren-nicht-erprobt) |
| Neue Version | [5.1](#51-aktualisieren) |
| Weitere Schule | [5.4](#54-eine-schule-hinzufügen) |

### Reihenfolge bei einer neuen Einrichtung

![Reihenfolge der Schritte 1.1 bis 3.6 mit zwei Prüfungen](setup-images/order-de.svg)

In Worten: erst die Datenbank, dann die Einstellungen und Funktionen, dann die erste Schule, dann die Website. Nach der Datenbank und am Ende gibt es je eine Prüfung. Echte Daten kommen erst nach dem Probelauf dazu.

### Checkliste: Das brauchen Sie

- [ ] Die **Projektdateien** von SchulAsset (dieser Ordner)
- [ ] Ein **Konto bei Supabase**, am besten eines der Schule oder des Schulträgers und nicht das einer einzelnen Person
- [ ] **Webspace mit HTTPS** und Zugang zum Hochladen (SFTP, FTP oder Dateimanager)
- [ ] Die **Internetadresse**, unter der SchulAsset laufen soll. Sie steht auf den gedruckten Zugangskarten und sollte sich danach nicht mehr ändern.
- [ ] Ein **Postfach nur für SchulAsset** mit SMTP-Zugangsdaten
- [ ] Die **amtliche Schulnummer** (sechsstellig)
- [ ] Name und E-Mail-Adresse der Person, die **erster Admin** wird, und eine **Authenticator-App** auf deren Handy
- [ ] **Leihvertrag** als PDF mit Formularfeldern und als Text
- [ ] **Logo** (PNG oder JPEG), **Datenschutzerklärung** und **Impressum** der Schule
- [ ] Ein **Passwortmanager** für das Datenbankpasswort und die Supabase-Anmeldung

**Netzwerk:** Filter oder Firewall der Schule müssen diese Adressen erlauben:

| Adresse | Wofür |
|---|---|
| Ihre Internetadresse | Website |
| `*.supabase.co` | Daten und Anmeldung |
| `cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com` | Bibliotheken |

**Vor den ersten echten Daten** klären Sie bitte mit der Schule und den Datenschutzbeauftragten:

- Vertrag zur Auftragsverarbeitung (AVV) mit Supabase
- Eintrag im Verarbeitungsverzeichnis
- Aufbewahrungs- und Löschfristen
- Supabase-Tarif, siehe [5.3](#53-tarif-und-sicherungen)

---

## 1. Supabase einrichten

### 1.1 Projekt anlegen

1. Melden Sie sich auf <https://supabase.com/dashboard> an. Schalten Sie für dieses Konto die Zwei-Faktor-Anmeldung ein.
2. Legen Sie eine Organisation an, falls noch keine da ist, und darin mit **New project** ein Projekt.
3. Wählen Sie als Region ausdrücklich **Central EU (Frankfurt)**, nicht die allgemeine Auswahl „Europe“.
4. Lassen Sie ein starkes Datenbankpasswort erzeugen und speichern Sie es im Passwortmanager.
5. Lassen Sie alle anderen Einstellungen, wie sie sind.

*Warum:* Wer das Supabase-Konto hat, kann alle Daten lesen. Die Region bestimmt, wo die Daten liegen, und **lässt sich später nicht ändern**. „Europe“ kann auch einen Ort außerhalb der EU bedeuten. Ist Frankfurt gerade nicht wählbar, versuchen Sie es später noch einmal oder klären Sie eine andere EU-Region mit den Datenschutzbeauftragten.

*Prüfen:* Das Projekt ist fertig angelegt. Unter **Project Settings → General** steht die richtige Region.

### 1.2 Datenbank aufbauen

1. Öffnen Sie links den **SQL Editor**.
2. Öffnen Sie die Datei [`supabase/schema.sql`](supabase/schema.sql) in einem Texteditor. Kopieren Sie den **ganzen** Inhalt in den SQL Editor.
3. Klicken Sie auf **Run**. Warnt Supabase vor einer Änderung der Datenbank, bestätigen Sie.

*Warum:* Die Datei legt alle Tabellen, Funktionen und Zugriffsregeln an. Sie enthält keine Daten. Es wird alles ausgeführt oder nichts. In einer Datenbank, die schon Tabellen hat, bricht sie sofort ab.

*Prüfen:* Es erscheint „Success. No rows returned“.

### 1.3 Datenbank prüfen

1. Öffnen Sie im SQL Editor eine neue, leere Abfrage.
2. Kopieren Sie den ganzen Inhalt von [`supabase/check-schema.sql`](supabase/check-schema.sql) hinein und klicken Sie auf **Run**.

*Warum:* Die Abfrage vergleicht die Datenbank mit `schema.sql`. Sie liest nur und ändert nichts.

*Prüfen:* In **jeder** Zeile steht `OK`. Steht irgendwo etwas anderes, machen Sie nicht weiter, siehe [Teil 6](#6-fehler-finden).

### 1.4 Anmeldung einstellen

Alle Einstellungen liegen links unter **Authentication**. Speichern Sie auf jeder Seite.

| Seite | Einstellung | Wert |
|---|---|---|
| Sign In / Providers | Allow new users to sign up | **aus** |
| Sign In / Providers | Allow anonymous sign-ins | **aus** |
| Sign In / Providers → Email | Email (Anbieter) | **an** |
| Sign In / Providers → Email | Confirm email | **aus** |
| Multi-Factor | TOTP (App Authenticator) | **an** |
| Rate Limits | Rate limit for sign-ins (PKCE flow, passwords, ID token) and token refreshes | **600** (statt 150) |
| URL Configuration | Site URL | `https://IHRE-ADRESSE/login.html` |
| URL Configuration | Redirect URLs | `https://IHRE-ADRESSE/**` |

`IHRE-ADRESSE` ist die Adresse mit Unterordner, zum Beispiel `www.schule.example/schulasset`.

*Warum:*

- **Keine Registrierung:** Zugänge legen nur Admins an. Fremde sollen sich nicht selbst eintragen können.
- **Confirm email aus:** Zugänge für iPads haben keine echte E-Mail-Adresse und könnten eine Bestätigung nie erhalten.
- **TOTP an:** Admins melden sich mit Passwort und 6-stelligem Code an. Ohne Code gibt die Datenbank ihnen nichts heraus.
- **Mehr Anmeldungen:** Supabase begrenzt die Anmeldungen pro Internetanschluss, und in der Schule teilen sich meist alle einen. 600 in 5 Minuten reichen für etwa vier Klassen pro Minute. Setzen Sie den Wert nicht viel höher, denn die Grenze bremst auch das Erraten von Passwörtern. Alle anderen Werte dieser Seite bleiben, wie sie sind.
- **Adressen:** Ohne sie führt der Link aus „Passwort vergessen?“ ins Leere.

*Prüfen:* Laden Sie die Seiten neu. Die Werte sind noch da.

### 1.5 Mailserver eintragen

1. Öffnen Sie **Authentication → Emails → SMTP Settings** und schalten Sie **Enable custom SMTP** ein.
2. Tragen Sie die Daten des Postfachs ein:

| Feld | Wert |
|---|---|
| Sender email | Adresse des Postfachs |
| Sender name | `SchulAsset` |
| Host | SMTP-Server Ihres E-Mail-Anbieters |
| Port | `465` oder `587`, je nach Anbieter |
| Username | meist die vollständige E-Mail-Adresse |
| Password | Passwort des Postfachs oder App-Passwort |

3. Speichern Sie.
4. Öffnen Sie **Authentication → Emails → Templates → Reset Password**. Dort steht ein englischer Standardtext. Ersetzen Sie ihn durch den Text aus [`supabase/email-reset-password.html`](supabase/email-reset-password.html) (alles unter dem Kommentar; der Betreff steht im Kommentar) und speichern Sie. Der Platzhalter `{{ .ConfirmationURL }}` muss im Text bleiben.

*Warum:* SchulAsset verschickt nur eine Art von E-Mail: den Link nach „Passwort vergessen?“ an Lehrkräfte und Admins. Ohne eigenen Mailserver schickt Supabase E-Mails nur an Mitglieder des Supabase-Teams und höchstens zwei pro Stunde. Das gilt in jedem Tarif.

Es gibt nur **einen** Absender pro Projekt, auch bei mehreren Schulen. Nehmen Sie dann ein neutrales Postfach, zum Beispiel beim Schulträger.

*Prüfen:* Das geht erst nach der ersten Anmeldung, siehe [3.5](#35-probelauf).

### 1.6 Edge Functions bereitstellen

Es sind drei Funktionen. Die Namen müssen **genau** so lauten:

| Name | Datei |
|---|---|
| `create-ipad-account` | [`supabase/functions/create-ipad-account/index.ts`](supabase/functions/create-ipad-account/index.ts) |
| `create-staff-account` | [`supabase/functions/create-staff-account/index.ts`](supabase/functions/create-staff-account/index.ts) |
| `manage-staff-account` | [`supabase/functions/manage-staff-account/index.ts`](supabase/functions/manage-staff-account/index.ts) |

Prüfen Sie zuerst unter **Project Settings → API Keys**, ob es unter „Publishable key“ **und** unter „Secret keys“ je einen Schlüssel mit dem Namen `default` gibt. Fehlen sie, legt **Create new API keys** sie an. Kopieren müssen Sie dafür nichts, denn die Funktionen erhalten die Schlüssel von selbst.

Dann für jede der drei Funktionen:

1. Klicken Sie unter **Edge Functions** auf **Deploy a new function → Via Editor**.
2. Tragen Sie den Namen aus der Tabelle ein.
3. Ersetzen Sie den Beispielcode vollständig durch den Inhalt der Datei.
4. Klicken Sie auf **Deploy function** und warten Sie auf die Erfolgsmeldung.
5. Lassen Sie die Einstellung **Verify JWT** eingeschaltet, falls sie angezeigt wird.

*Warum:* Zugänge anlegen, sperren und löschen darf nur ein Server, nicht der Browser. Die Funktionen prüfen selbst, ob der Aufruf von einem Admin der richtigen Schule kommt.

*Prüfen:* Alle drei Namen stehen in der Liste. Ob sie arbeiten, zeigen [3.4](#34-systemprüfung) und [3.5](#35-probelauf).

**Alte Schlüssel ausschalten:** Unter **Project Settings → API Keys → View legacy API keys** können Sie `anon` und `service_role` mit **Disable JWT-based API keys** ausschalten. SchulAsset benutzt sie nicht. **Vorsicht:** Ändern Sie dabei nicht das „JWT secret“ und nicht die „Signing keys“.

### 1.7 Erste Schule und erster Admin

1. Öffnen Sie **Authentication → Users → Add user → Create new user**. Tragen Sie E-Mail-Adresse und Passwort des ersten Admins ein und setzen Sie das Häkchen bei **Auto Confirm User**.
2. Öffnen Sie [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql). Kopieren Sie bei **TASK 1** nur die Zeilen **zwischen** `TASK-1-START` und `TASK-1-END` in eine neue Abfrage im SQL Editor.
3. Ersetzen Sie die Beispielwerte: `999999` durch die amtliche Schulnummer (an **zwei** Stellen), `Name of the school` durch den Namen der Schule und `first.admin@example.com` durch die E-Mail-Adresse aus Schritt 1.
4. Klicken Sie auf **Run**.

*Warum:* Der allererste Admin kann nicht in SchulAsset angelegt werden, weil dafür schon ein Admin nötig wäre. Alle weiteren Zugänge entstehen in SchulAsset.

*Prüfen:* Es erscheint eine Zeile mit Schulnummer, Name und `1` unter `admins`. Bei `0` stimmt die E-Mail-Adresse nicht mit dem Zugang aus Schritt 1 überein, siehe [Teil 6](#6-fehler-finden).

---

## 2. Website einrichten

### 2.1 Mit dem Supabase-Projekt verbinden

Öffnen Sie die Datei [`supabase-config.js`](supabase-config.js) und ersetzen Sie beide Werte:

```js
const SUPABASE_URL      = 'https://IHR-PROJEKT.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_…';
```

Die Adresse des Projekts finden Sie bei Supabase oben über **Connect**. Der Schlüssel ist der **Publishable key** `default` unter **Project Settings → API Keys**.

*Warum:* Nur diese Datei legt fest, welche Datenbank die Website benutzt.

**Vorsicht:** Tragen Sie hier **niemals** den „Secret key“ (`sb_secret_…`) ein. Er umgeht alle Zugriffsregeln, und diese Datei kann jeder lesen. Der Publishable key ist dafür gedacht, öffentlich zu sein.

*Prüfen:* Der Schlüssel beginnt mit `sb_publishable_`. Die Adresse endet mit `.supabase.co`, ohne Schrägstrich dahinter.

### 2.2 Logo der Anmeldeseite

Ersetzen Sie die Datei `schulasset_logo.png` durch Ihr Logo. Name und Format (PNG) bleiben gleich.

*Warum:* Dieses Logo sehen alle vor der Anmeldung. Danach erscheint das Logo der eigenen Schule, das in SchulAsset eingetragen wird. Bei mehreren Schulen passt hier das Logo des Schulträgers.

*Prüfen:* Der Dateiname lautet genau `schulasset_logo.png`.

### 2.3 Dateien hochladen

Diese Dateien gehören auf den Webspace:

| Hochladen | Nicht hochladen |
|---|---|
| alle `.html`- und `.css`-Dateien | `supabase/`, `openspec/`, `.claude/`, `.git/` |
| alle `.js`-Dateien außer den rechts genannten | `check-translations.js`, `export-translations.js`, `translation-tools.js` |
| `schulasset_logo.png` | `bump-version.sh` |
| die Ordner `views/`, `fonts/` und `document_templates/` | alle `.md`-Dateien, `SETUP.pdf`, `SETUP_EN.pdf` und der Ordner `setup-images/` |

Unter macOS oder Linux packt dieser Befehl im Projektordner genau die richtigen Dateien:

```bash
zip -r schulasset-web.zip *.html *.css *.js schulasset_logo.png views fonts document_templates \
  -x check-translations.js export-translations.js translation-tools.js '*.DS_Store'
```

Laden Sie den Inhalt in den vorgesehenen Ordner hoch. Die Ordnerstruktur muss gleich bleiben.

*Warum:* Die übrigen Dateien braucht nur die Entwicklung.

*Prüfen:* Öffnen Sie `https://IHRE-ADRESSE/login.html`. Die Anmeldeseite erscheint mit Ihrem Logo.

### 2.4 HTTPS

Richten Sie ein gültiges Zertifikat ein und leiten Sie `http://` dauerhaft auf `https://` um.

*Warum:* Es werden Passwörter und Daten von Kindern übertragen. Außerdem erlauben Browser die Kamera für den QR-Scanner nur mit HTTPS.

*Prüfen:* Rufen Sie die Adresse mit `http://` auf. Der Browser wechselt auf `https://` und zeigt keine Warnung.

---

## 3. Erste Anmeldung und Probelauf

Diesen Teil erledigt am besten der erste Admin selbst.

### 3.1 Anmelden

1. Öffnen Sie `https://IHRE-ADRESSE/login.html` und melden Sie sich mit E-Mail-Adresse und Passwort aus [1.7](#17-erste-schule-und-erster-admin) an.
2. Die Seite **Zwei-Schritt-Anmeldung** erscheint. Fügen Sie in der Authenticator-App ein neues Konto hinzu, scannen Sie den QR-Code und geben Sie den 6-stelligen Code ein.
3. Ändern Sie links unten mit **Passwort ändern** das Passwort, wenn es jemand anderes vergeben hat.

*Warum:* Admins sehen die Daten aller Kinder der Schule. Ein gestohlenes Passwort allein reicht nicht.

*Prüfen:* Die Verwaltung erscheint, links steht die eigene E-Mail-Adresse.

### 3.2 Angaben zur Schule

Tragen Sie unter **Verwaltung → Angaben zur Schule** Namen, Adresse, Schulträger, Logo, Aufbewahrungszeit, Datenschutzerklärung und Impressum ein und speichern Sie. Die Aufbewahrungszeit für alte Daten (voreingestellt: 5 Jahre) legt die Schule mit ihrem Datenschutzbeauftragten fest.

*Warum:* Diese Angaben erscheinen in Dokumenten, auf den Zugangskarten und im Portal der Familien. Ohne eigene Texte zeigen Datenschutz und Impressum einen Platzhalter, der rechtlich nicht gültig ist.

*Prüfen:* Öffnen Sie `datenschutz.html` und `impressum.html`. Ihre Texte erscheinen ohne Platzhalter-Hinweis.

![Seite Schule](setup-images/school.png)

*Die Seite „Schule“ in der Verwaltung*

### 3.3 Leihvertrag

1. Öffnen Sie **Verwaltung → Leihvertrag verwalten → Neue Version vorbereiten**.
2. Geben Sie der Version einen Namen, zum Beispiel `1.0_2027`. Er muss auch im Text vorkommen.
3. Laden Sie das PDF mit Formularfeldern hoch und fügen Sie den Text für die Familien ein. Die Seite zeigt, welche Felder erwartet werden und welche fehlen.
4. Klicken Sie auf **PDF-Vorschau öffnen** und vergleichen Sie PDF und Text.
5. Klicken Sie auf **Veröffentlichen**.

*Warum:* Familien lesen den Text im Portal und unterschreiben dort. Daraus entsteht das ausgefüllte PDF.

**Vorsicht:** Eine veröffentlichte Version lässt sich **nicht mehr ändern oder löschen**, weil unterschriebene Verträge auf sie verweisen. Entwürfe können Sie beliebig oft speichern.

*Prüfen:* Die Version steht unter „Aktuelle Version“.

### 3.4 Systemprüfung

Klicken Sie unter **Verwaltung → Systemprüfung** auf **Prüfung starten**.

*Warum:* Sie prüft Datenbank, Edge Functions, Logo und Angaben zur Schule. Sie ändert nichts.

*Prüfen:* Datenbank und alle drei Funktionen haben ein ✓. Ein **!** ist ein Hinweis, zum Beispiel auf einen fehlenden Text.

![Systemprüfung](setup-images/system-check.png)

*Systemprüfung, wenn alles stimmt*

### 3.5 Probelauf

Spielen Sie alles einmal mit erfundenen Daten durch:

1. Legen Sie unter **Verwaltung** einen Schüler „ZZ Test“ und ein iPad mit der Seriennummer `ZZTEST1` an.
2. Öffnen Sie das iPad und weisen Sie es „ZZ Test“ zu. Die Zugangsdaten für das Portal erscheinen. Drucken Sie die Karte.
3. Scannen Sie den QR-Code der Karte mit einem Handy. Das Portal öffnet sich.
4. Unterschreiben Sie dort den Leihvertrag und laden Sie das PDF herunter.
5. Legen Sie eine Lehrkraft mit einer E-Mail-Adresse an, auf die Sie Zugriff haben und die **nicht** zum Supabase-Team gehört. Melden Sie sich in einem privaten Fenster mit ihr an und suchen Sie `ZZTEST1`.
6. Melden Sie sich ab und klicken Sie auf **Passwort vergessen?**. Die E-Mail kommt auf Deutsch an, und ihr Link führt zur Seite für das neue Passwort. Ist sie auf Englisch, fehlt Schritt 4 in [1.5](#15-mailserver-eintragen).

*Warum:* So sind Datenbank, Funktionen, Mailserver, Internetadresse und Dokumente einmal zusammen geprüft.

Wer auch den Import ausprobieren möchte, findet im [Anhang](#anhang-prompts-für-testdaten) Prompts für kleine Dateien mit erfundenen Daten.

*Prüfen:* Alle sechs Schritte haben geklappt. Verwenden Sie für alle Testdaten Namen mit `ZZ`, dann erinnert die Systemprüfung an übrig gebliebene Test-iPads.

![Zugangsdaten](setup-images/access-card.png)
![Leihvertrag im Portal](setup-images/portal.png)
![Nachschlagen](setup-images/teacher.png)

*Schritte 2, 4 und 5 mit erfundenen Daten: Zugangsdaten, Unterschrift im Portal, Suche der Lehrkraft*

### 3.6 Zweiter Admin

Legen Sie unter **Verwaltung → Neuer Admin** einen zweiten Admin an.

*Warum:* Verliert ein Admin das Handy, kann ein anderer die Zwei-Schritt-Anmeldung in SchulAsset zurücksetzen. Gibt es nur einen, geht das nur noch bei Supabase, siehe [5.5](#55-einziger-admin-hat-das-handy-verloren).

*Prüfen:* Unter **Admins verwalten** stehen zwei Admins, und beide haben sich einmal angemeldet.

**Echte Daten:** Schüler, Lehrkräfte und iPads lassen sich unter **Verwaltung → Aus CSV importieren** einlesen. Das Fenster zeigt, welche Spalten erwartet werden.

---

## 4. Bestehende Installation umziehen

![Entscheidung zwischen 4.1, 4.2 und 4.3](setup-images/move-de.svg)

In Worten: Braucht es ein neues Projekt oder eine andere Region, gilt 4.3. Soll das Projekt nur einem anderen Supabase-Konto gehören, gilt 4.2. Ändert sich nur die Adresse der Website, gilt 4.1. Bekommt die Website zusätzlich eine neue Adresse, kommt 4.1 am Ende dazu.

### Was bleibt erhalten?

| | 4.1 Neue Internetadresse | 4.2 Projekt übergeben | 4.3 Projekt kopieren (nicht erprobt) |
|---|---|---|---|
| Daten | bleiben | bleiben | werden kopiert |
| Zugänge und Passwörter | bleiben | bleiben | werden kopiert |
| Zwei-Schritt-Anmeldung | bleibt | bleibt | neu einrichten |
| Edge Functions | bleiben | bleiben | neu bereitstellen |
| Einstellungen der Anmeldung, Mailserver | nur Adressen ändern | bleiben, bitte prüfen | neu eintragen |
| `supabase-config.js` | bleibt | bleibt | ändern |
| Gedruckte Zugangskarten | brauchen eine Weiterleitung | bleiben gültig | bleiben gültig, wenn die Internetadresse gleich bleibt |

### 4.1 Nur die Website: neue Internetadresse

1. Laden Sie die Dateien wie in [2.3](#23-dateien-hochladen) auf den neuen Webspace. Ändern müssen Sie daran nichts.
2. Tragen Sie bei Supabase unter **Authentication → URL Configuration** die neue Adresse als Site URL ein und fügen Sie sie zu den Redirect URLs hinzu.
3. Richten Sie auf dem alten Webspace eine dauerhafte Weiterleitung (301) ein, die jede Seite auf dieselbe Seite der neuen Adresse schickt.
4. Entfernen Sie die alte Redirect URL erst, wenn die alte Adresse nicht mehr benutzt wird.

*Warum:* **Auf den gedruckten Zugangskarten steht die alte Adresse.** Mit der Weiterleitung funktionieren sie weiter, denn der Browser nimmt den Teil hinter dem `#` mit den Zugangsdaten mit. Ohne Weiterleitung braucht jede Familie eine neue Karte mit neuem Passwort, weil alte Passwörter nirgends lesbar gespeichert sind.

*Prüfen:* Scannen Sie eine **alte** Karte. Sie landen angemeldet im Portal der neuen Adresse. Testen Sie auch „Passwort vergessen?“.

Alle müssen sich unter der neuen Adresse einmal neu anmelden.

### 4.2 Das Supabase-Projekt an eine andere Organisation übergeben

Das ist der **empfohlene Weg**, wenn zum Beispiel der Schulträger das Projekt übernimmt. Nach der Dokumentation von Supabase bleiben Daten, Zugänge, Edge Functions, Adresse und Schlüssel gleich. Zwischen zwei Organisationen mit demselben Tarif gibt es keine Unterbrechung. **Nicht erprobt** mit SchulAsset.

1. Die neue Betreiberin oder der neue Betreiber legt bei Supabase eine Organisation an und lädt Sie als Mitglied ein. Die Rolle „Developer“ für die ganze Organisation genügt. Nehmen Sie die Einladung mit demselben Konto an, dem das Projekt gehört.
2. Öffnen Sie im Projekt **Project Settings → General → Transfer project** und wählen Sie die neue Organisation.
3. Lesen Sie die Hinweise. Supabase nennt, was die Übergabe verhindert oder ändert.
4. Bestätigen Sie mit **Transfer Project**.
5. Prüfen Sie die Einstellungen aus [1.4](#14-anmeldung-einstellen) und [1.5](#15-mailserver-eintragen).
6. Verlassen Sie zum Schluss die neue Organisation oder lassen Sie sich entfernen.

*Warum:* Sie müssen Eigentümer (*Owner*) der alten Organisation sein. Beim Verlassen löscht Supabase Ihre im Projekt gespeicherten SQL-Abfragen. Das ist unproblematisch, weil alles Nötige in diesem Ordner liegt.

*Prüfen:* Das Projekt steht in der neuen Organisation. Anmeldung und Systemprüfung funktionieren.

Anleitung von Supabase: <https://supabase.com/docs/guides/platform/project-transfer>

### 4.3 In ein neues Projekt kopieren (nicht erprobt)

Nur nötig, wenn sich die **Region** ändern soll oder eine Übergabe nicht möglich ist. Für diesen Weg brauchen Sie Erfahrung mit PostgreSQL, die [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), Docker und `psql`.

**Vorsicht:** Üben Sie zuerst mit einem Testprojekt. Während der Kopie darf niemand mit SchulAsset arbeiten, sonst fehlen Änderungen. Die Datei `data.sql` enthält **alle personenbezogenen Daten**: nur verschlüsselt aufbewahren und danach löschen.

1. Richten Sie das neue Projekt nach [1.1](#11-projekt-anlegen) bis [1.6](#16-edge-functions-bereitstellen) ein. **Lassen Sie 1.7 aus**, denn Schule und Admins kommen mit den Daten.
2. Holen Sie bei beiden Projekten über **Connect** die Verbindungszeile (*Session pooler*) und setzen Sie das Datenbankpasswort ein.
3. Speichern Sie die Daten des alten Projekts. Heißt die Option in Ihrer Version der CLI anders, zeigt `supabase db dump --help` den Namen.

   ```bash
   supabase db dump --remote="VERBINDUNG-ALT" -f data.sql --use-copy --data-only \
     -x "storage.buckets_vectors" -x "storage.vector_indexes"
   ```

4. Spielen Sie sie in das neue Projekt ein. Es wird alles übernommen oder nichts:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "VERBINDUNG-NEU"
   ```

5. Führen Sie im neuen Projekt [`check-schema.sql`](supabase/check-schema.sql) aus. Jede Zeile muss `OK` zeigen.
6. Vergleichen Sie die Anzahl der Zeilen. Führen Sie diese Abfrage in **beiden** Projekten aus:

   ```sql
   SELECT 'schools' AS tabelle, count(*) FROM public.schools
   UNION ALL SELECT 'pupils', count(*) FROM public.pupils
   UNION ALL SELECT 'staff', count(*) FROM public.staff
   UNION ALL SELECT 'ipads', count(*) FROM public.ipads
   UNION ALL SELECT 'ipad_history', count(*) FROM public.ipad_history
   UNION ALL SELECT 'terms_acceptance', count(*) FROM public.terms_acceptance
   UNION ALL SELECT 'uebergabeprotokoll', count(*) FROM public.uebergabeprotokoll
   UNION ALL SELECT 'rueckgabeprotokoll', count(*) FROM public.rueckgabeprotokoll
   UNION ALL SELECT 'schadenmeldung', count(*) FROM public.schadenmeldung
   UNION ALL SELECT 'verlustmeldung', count(*) FROM public.verlustmeldung
   UNION ALL SELECT 'contract_versions', count(*) FROM public.contract_versions
   UNION ALL SELECT 'user_roles', count(*) FROM public.user_roles
   UNION ALL SELECT 'auth.users', count(*) FROM auth.users;
   ```

7. Entfernen Sie im **neuen** Projekt die kopierten Einträge der Authenticator-Apps:

   ```sql
   DELETE FROM auth.mfa_factors;
   ```

8. Ändern Sie `supabase-config.js` wie in [2.1](#21-mit-dem-supabase-projekt-verbinden), vergeben Sie eine neue Versionsnummer ([5.1](#51-aktualisieren), Schritt 5) und laden Sie die Dateien hoch.
9. Alle Admins melden sich mit ihrem bisherigen Passwort an und richten ihre App neu ein. Danach folgen Systemprüfung und Probelauf aus Teil 3.

*Warum:* Schritt 4 schaltet während des Einspielens die Automatik der Datenbank ab, damit sie keine Einträge doppelt anlegt. Bei Schritt 7 ist nicht sicher, dass die Codes der alten Apps im neuen Projekt gelten. Mit einem alten Eintrag könnte sich ein Admin aussperren.

**Vorsicht:** Zwischen Schritt 7 und der ersten Anmeldung genügt das Passwort, um eine neue App einzurichten. Die Admins sollten sich deshalb sofort anmelden.

*Prüfen:* Die Zahlen aus Schritt 6 stimmen überein. Eine Familie, eine Lehrkraft und ein Admin können sich anmelden. Löschen Sie das alte Projekt erst nach einigen Wochen und erst, wenn sicher ist, dass Sie es nicht mehr brauchen. Dabei löscht Supabase auch alle Sicherungen.

Anleitung von Supabase: <https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore>

---

## 5. Betrieb

### 5.1 Aktualisieren

**Vorsicht:** Halten Sie die Reihenfolge ein: **erst Datenbank, dann Funktionen, dann Website.** Die neue Website kann Teile brauchen, die es in der alten Datenbank noch nicht gibt.

![Reihenfolge: Sicherung, Datenbank, Prüfung, Edge Functions, Website, Systemprüfung](setup-images/update-de.svg)

1. **Sicherung** anlegen, siehe [5.3](#53-tarif-und-sicherungen).
2. **Datenbank:** Sehen Sie in [`supabase/db-changes.md`](supabase/db-changes.md) nach, was seit Ihrer Version dazugekommen ist. Führen Sie nur die **neuen** Dateien aus `supabase/changes/` aus, in der Reihenfolge ihrer Namen und jede genau einmal. Lesen Sie vorher die Hinweise am Anfang der Datei. Führen Sie danach `check-schema.sql` aus.
3. **Edge Functions:** Ersetzen Sie bei geänderten Funktionen den Code und klicken Sie auf **Deploy updates**.
4. **Eigene Dateien behalten:** Übernehmen Sie Ihre `supabase-config.js` und Ihr `schulasset_logo.png` in die neue Version.
5. **Versionsnummer:** Haben Sie selbst eine `.js`- oder `.css`-Datei geändert, führen Sie unter macOS `./bump-version.sh` aus. Sonst zeigen Browser noch die alte Datei. Unter Linux und Windows erhöhen Sie die Nummer hinter `?v=` in allen `.html`-Dateien mit Suchen und Ersetzen.
6. **Website** hochladen, siehe [2.3](#23-dateien-hochladen).

**Vorsicht:** Führen Sie keine Datei aus `supabase/changes/` aus, die bei der Einrichtung schon vorhanden war. Ihr Inhalt steckt bereits in `schema.sql`.

*Prüfen:* `check-schema.sql` zeigt überall `OK`. Die Systemprüfung zeigt die neue Version und keine Fehler.

### 5.2 Regelmäßig prüfen

| Wann | Was |
|---|---|
| monatlich | Systemprüfung in SchulAsset |
| monatlich | Sicherung vorhanden? |
| halbjährlich | **Admins verwalten:** Hat jemand die Schule verlassen? Zugang sperren oder löschen. |
| halbjährlich | Wer hat Zugriff auf das Supabase-Konto? |
| nach jeder Änderung an der Datenbank | `check-schema.sql` |
| wenn sich das Passwort des Postfachs ändert | neues Passwort in den SMTP Settings eintragen |

### 5.3 Tarif und Sicherungen

| | Free | Pro |
|---|---|---|
| Automatische Sicherung | **keine** | täglich, 7 Tage lang |
| Pause bei wenig Nutzung | nach etwa 7 Tagen, zum Beispiel in den Ferien | nein |
| Aktive Projekte | 2 pro Person | mehr, gegen Aufpreis |

Stand Dezember 2026. Aktuelle Werte und Preise: <https://supabase.com/pricing>

Der Free-Tarif reicht zum Einrichten und Testen. Für echte Daten fehlen ihm die Sicherungen. Etwa eine Woche vor einer Pause kommt eine E-Mail. Ein pausiertes Projekt lässt sich ein Jahr lang mit **Resume project** wieder starten.

**Sicherung zurückspielen** (Pro): **Database → Backups**. **Vorsicht:** Alles, was nach der Sicherung eingetragen wurde, geht verloren.

**Sicherung von Hand** (nicht erprobt): Mit dem Befehl aus [4.3](#43-in-ein-neues-projekt-kopieren-nicht-erprobt), Schritt 3. Die Datei enthält personenbezogene Daten. Bewahren Sie sie verschlüsselt und nicht auf dem Webspace auf.

Der CSV-Export in SchulAsset ist **keine** Sicherung, denn er enthält weder Verlauf noch Verträge.

### 5.4 Eine Schule hinzufügen

Mehrere Schulen können dieselbe Installation nutzen. Jede sieht nur ihre eigenen Daten.

1. Klären Sie vorher den Datenschutz und den schriftlichen Auftrag für den Betrieb.
2. Führen Sie [1.7](#17-erste-schule-und-erster-admin) mit der Nummer der neuen Schule und ihrem ersten Admin aus.
3. Der neue Admin erledigt [Teil 3](#3-erste-anmeldung-und-probelauf).
4. Prüfen Sie, ob Absender ([1.5](#15-mailserver-eintragen)) und Logo der Anmeldeseite ([2.2](#22-logo-der-anmeldeseite)) neutral sind.

*Prüfen:* Der neue Admin sieht keine iPads und Personen der anderen Schule.

**Bekannte Grenze:** Im Formular der Schadensmeldung (`document_templates/Schadensmeldung_fillable.pdf`) steht fest „Stadt Marl“. Für einen anderen Schulträger muss dieses PDF angepasst werden. Die Namen der Formularfelder müssen dabei gleich bleiben.

### 5.5 Einziger Admin hat das Handy verloren

Gibt es einen zweiten Admin, setzt dieser unter **Admins verwalten** die Zwei-Schritt-Anmeldung zurück. Dann brauchen Sie Supabase nicht.

Sonst: Führen Sie **TASK 2** aus [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql) mit der E-Mail-Adresse des Admins aus.

**Vorsicht:** Vergewissern Sie sich vorher persönlich, dass die Anfrage echt ist. Danach schützt nur noch das Passwort, bis eine neue App eingerichtet ist. Wurde das Handy gestohlen, setzen Sie auch ein neues Passwort.

*Prüfen:* Nach der Anmeldung mit Passwort fordert SchulAsset auf, eine neue App einzurichten.

### 5.6 Häufige Aufgaben ohne Supabase

| Aufgabe | Wo |
|---|---|
| Lehrkraft oder Admin hat das Passwort vergessen | Anmeldeseite → **Passwort vergessen?**, oder ein Admin vergibt ein neues |
| Familie hat das Passwort vergessen | ein Admin erzeugt beim iPad ein neues und druckt die Karte |
| Zugang sperren | **Verwaltung → Admins verwalten** oder die Seite der Lehrkraft |
| Name, Logo oder Rechtstexte ändern | **Verwaltung → Angaben zur Schule** |
| Alte Daten löschen | **Verwaltung → Daten ehemaliger Schüler löschen**, **Daten ehemaliger Lehrkräfte löschen** oder **Ausgemusterte iPads löschen**, siehe unten |

**Alte Daten:** SchulAsset löscht nichts automatisch. Nach der Aufbewahrungszeit lädt ein Admin zuerst ein Backup herunter (ZIP-Datei mit einem PDF pro Person oder iPad und einer CSV-Liste) und löscht dann höchstens 100 Einträge auf einmal.

- **Schüler und Lehrkräfte:** Im Verlauf der iPads steht danach „gelöschte Person“. Bei einer Lehrkraft muss vorher der Zugang gelöscht sein.
- **Ausgemusterte iPads:** Das iPad wird mit Verlauf und Portalzugang gelöscht. Das geht erst, wenn niemand mehr gespeichert ist, der es hatte: zuerst die Personen, dann das iPad.

**Vorsicht:** Das Löschen lässt sich nicht rückgängig machen. Das Backup enthält personenbezogene Daten: Wo und wie lange es aufbewahrt wird, legt die Schule mit ihrem Datenschutzbeauftragten fest. In den automatischen Sicherungen von Supabase (Pro) sind die gelöschten Daten noch bis zu 7 Tage enthalten.

---

## 6. Fehler finden

| Was Sie sehen | Wahrscheinliche Ursache | Lösung |
|---|---|---|
| `schema.sql`: „Nothing was changed. This database is not empty“ | Es gibt schon Tabellen, vielleicht ist es das falsche Projekt. | Projektnamen prüfen. Nur in einem neuen, leeren Projekt ausführen. |
| `check-schema.sql`: `MISSING` | `schema.sql` nicht vollständig ausgeführt, oder eine Änderung fehlt | Bei einem neuen Projekt neu beginnen, sonst fehlende Datei aus `supabase/changes/` ausführen |
| `check-schema.sql`: `ADDITIONAL` oder `DIFFERENT` | Jemand hat die Datenbank von Hand geändert. | In `db-changes.md` nachsehen. [`read-structure.sql`](supabase/read-structure.sql) zeigt den jetzigen Stand. |
| TASK 1 zeigt `0` Admins | E-Mail-Adresse stimmt nicht mit dem Zugang überein | Nur die Anweisung `INSERT INTO public.user_roles …` mit der richtigen Adresse noch einmal ausführen. Die Schule ist schon angelegt. |
| Anmeldeseite ohne Gestaltung oder ohne Funktion | Ordnerstruktur beim Hochladen verändert, oder ein Filter sperrt die CDN-Adressen | [2.3](#23-dateien-hochladen) und die Netzwerk-Tabelle in Teil 0 prüfen |
| Anmeldung klappt nie, auch nicht mit richtigem Passwort | Adresse oder Schlüssel in `supabase-config.js` falsch, oder das Projekt ist pausiert | [2.1](#21-mit-dem-supabase-projekt-verbinden) prüfen, bei Supabase nach einer Pause sehen |
| Anmeldeseite: „Zurzeit melden sich zu viele Personen gleichzeitig an“ | Grenze für Anmeldungen pro Internetanschluss erreicht | Kurz warten, Klassen nacheinander anmelden lassen, Rate Limits in [1.4](#14-anmeldung-einstellen) prüfen |
| Nach einer Änderung erscheint noch die alte Website | Der Browser hat alte Dateien gespeichert. | Versionsnummer erhöhen ([5.1](#51-aktualisieren)), Seite mit Strg+Umschalt+R neu laden (Mac: Cmd+Umschalt+R) |
| Code der Authenticator-App wird nicht angenommen | Uhrzeit des Handys falsch | Automatische Uhrzeit einschalten |
| Systemprüfung: Funktion „nicht bereitgestellt, 404“ | Funktion fehlt oder heißt anders | [1.6](#16-edge-functions-bereitstellen), Namen genau vergleichen |
| „Key "default" is missing in …“ | Im Projekt fehlt der neue Schlüssel. | Unter **API Keys** anlegen, siehe [1.6](#16-edge-functions-bereitstellen) |
| „Passwort vergessen?“: keine E-Mail | SMTP-Daten falsch, Passwort des Postfachs geändert, oder Spam-Ordner | [1.5](#15-mailserver-eintragen) prüfen. Hinweise stehen bei Supabase unter **Logs → Auth**. |
| Link aus der E-Mail führt auf eine falsche Seite | Adresse fehlt | URL Configuration in [1.4](#14-anmeldung-einstellen) prüfen |
| QR-Scanner startet nicht | Kein HTTPS oder Kamera nicht erlaubt | [2.4](#24-https), Kamera im Browser freigeben |

**Hilfe suchen:** Notieren Sie Uhrzeit, Fehlermeldung und die Version aus der Systemprüfung. Verschicken Sie niemals Passwörter, den Secret key oder Links aus „Passwort vergessen?“.

---

## Anhang: Prompts für Testdaten

Diese Anleitung enthält keine fertigen CSV-Dateien. Geben Sie stattdessen einen Prompt in einen KI-Assistenten ein, der Dateien erstellen kann, und laden Sie das Ergebnis herunter. **Geben Sie dort niemals echte Namen, Adressen oder Seriennummern ein.**

Importieren Sie jede Datei unter **Verwaltung → Aus CSV importieren** im passenden Abschnitt (Schüler, Lehrkräfte oder iPads). Die Vorschau muss **20 neu** und überall sonst 0 zeigen.

![Vorschau des Imports](setup-images/import.png)

*Vorschau vor dem Import*

### Prompt 1: Schülerinnen und Schüler

```text
Erstelle mit einem Skript eine CSV-Datei "zz-schueler.csv" zum Herunterladen.
Alle Personen sind frei erfunden.
Format: UTF-8, Trennzeichen Semikolon, keine Anführungszeichen.
Erste Zeile genau: first_name;last_name;address
Danach genau 20 Datenzeilen:
- first_name: erfundene Vornamen, auch mit Umlauten
- last_name: "ZZ " und ein erfundener Nachname, zum Beispiel ZZ Muster
- address: Testweg, Hausnummer, Komma, 12345 Musterstadt;
  bei drei Zeilen leer
Prüfe am Ende im Skript: 21 Zeilen, keine Zeile doppelt.
```

### Prompt 2: Lehrkräfte

```text
Erstelle mit einem Skript eine CSV-Datei "zz-lehrkraefte.csv" zum Herunterladen.
Alle Personen sind frei erfunden.
Format: UTF-8, Trennzeichen Semikolon, keine Anführungszeichen.
Erste Zeile genau: first_name;last_name;kuerzel
Danach genau 20 Datenzeilen:
- first_name: erfundene Vornamen, auch mit Umlauten
- last_name: "ZZ " und ein erfundener Nachname, zum Beispiel ZZ Muster
- kuerzel: ZZ01 bis ZZ20, fortlaufend
Prüfe am Ende im Skript: 21 Zeilen, kein Kürzel doppelt.
```

### Prompt 3: iPads

```text
Erstelle mit einem Skript eine CSV-Datei "zz-ipads.csv" zum Herunterladen.
Format: UTF-8, Trennzeichen Semikolon, keine Anführungszeichen.
Erste Zeile genau: serial_number;ipad_type;storage_capacity;status
Danach genau 20 Datenzeilen:
- serial_number: ZZTEST0101 bis ZZTEST0120, fortlaufend
- ipad_type: bei jeder zehnten Zeile staff, sonst student
- storage_capacity: zufällig 64gb, 128gb oder 256gb
- status: leer
Prüfe am Ende im Skript: 21 Zeilen, keine Seriennummer doppelt.
```

### Danach aufräumen

**TASK 3** in [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql) leert eine Schule nach dem Probelauf. Die Hinweise stehen in der Datei.

**Vorsicht:** TASK 3 löscht **alle** Schüler, Lehrkräfte, iPads und Dokumente der Schule, nicht nur die Testdaten. Führen Sie es nur aus, solange noch keine echten Daten eingetragen sind.
