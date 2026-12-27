<header>

![Martin-Luther-King-Schule](setup-images/logo.png)

Martin-Luther-King-Schule · Georg-Herwegh-Str. 67 · 45772 Marl

</header>

# Setting up and running SchulAsset

A guide for IT professionals

Dr. Marçal Casas Cartagena · Teacher responsible for IT · Concept, design and architecture of SchulAsset

Version of 28 December 2026 · German version: [`SETUP.md`](SETUP.md)

This guide is for everybody who sets up, moves or maintains SchulAsset. No previous knowledge of SchulAsset or Supabase is needed. SchulAsset was created at the Martin-Luther-King-Schule in Marl, Germany. Other schools enter their own name, address and logo in SchulAsset, see [3.2](#32-school-details).

**How each step is built:** what to do, *Why*, and *Check*. Only continue when the check is right.

**Language of the app:** The admin area of SchulAsset is in German. This guide gives the German labels as they appear on the screen, with the English meaning in brackets.

**Markings**

- **Careful:** something can break here, or data can be lost.
- Steps without a marking were tried one by one or are set this way in the running system. The guide has not yet been followed in one go with an empty project.
- **Not tried:** This step follows the Supabase documentation but has not been tried with SchulAsset yet. Please use test data first.

Supabase changes its pages quite often. If a menu has a different name than here, look for the term nearby.

## Contents

- [0. Overview](#0-overview)
- [1. Set up Supabase](#1-set-up-supabase)
- [2. Set up the website](#2-set-up-the-website)
- [3. First sign-in and trial run](#3-first-sign-in-and-trial-run)
- [4. Move an existing installation](#4-move-an-existing-installation)
- [5. Operation](#5-operation)
- [6. Troubleshooting](#6-troubleshooting)
- [Appendix: prompts for trial data](#appendix-prompts-for-trial-data)

---

## 0. Overview

### How the parts work together

![Web space, browser, Supabase project and mail server with their connections](setup-images/parts-en.svg)

SchulAsset has two parts:

1. **Website:** plain files on any web space. No program runs there and no data is stored there. The web host does not need PHP or a database.
2. **Supabase project:** holds all data and logins. The browser talks to Supabase directly. Rules in the database, not the website, decide what somebody may see and change.

Three small server programs at Supabase (*Edge Functions*) create and manage logins. The browser loads libraries, for example for PDF files and QR codes, from public servers (CDN).

### Which part do I need?

![Four tasks and the matching part of this guide](setup-images/choice-en.svg)

| Task | Part |
|---|---|
| New installation | [1](#1-set-up-supabase), [2](#2-set-up-the-website) and [3](#3-first-sign-in-and-trial-run) |
| New web address | [4.1](#41-only-the-website-new-web-address) |
| Hand the project over to another Supabase account, for example to the school authority | [4.2](#42-hand-the-supabase-project-over-to-another-organisation) |
| Another region or a new project | [4.3](#43-copy-to-a-new-project-not-tried) |
| New version | [5.1](#51-update) |
| Another school | [5.4](#54-add-a-school) |

### Order of a new installation

![Order of steps 1.1 to 3.6 with two checks](setup-images/order-en.svg)

In words: first the database, then the settings and functions, then the first school, then the website. There is a check after the database and another at the end. Real data is only entered after the trial run.

### Checklist: what you need

- [ ] The **project files** of SchulAsset (this folder)
- [ ] A **Supabase account**, preferably one of the school or the school authority and not of a single person
- [ ] **Web space with HTTPS** and access for uploading (SFTP, FTP or file manager)
- [ ] The **web address** for SchulAsset. It is printed on the access cards and should not change afterwards.
- [ ] A **mailbox only for SchulAsset** with SMTP access
- [ ] The **official school number** (six digits)
- [ ] Name and e-mail address of the person who will be the **first admin**, and an **authenticator app** on that person's phone
- [ ] The **loan contract** (Leihvertrag) as a PDF with form fields and as text
- [ ] The school's **logo** (PNG or JPEG), **privacy policy** (Datenschutzerklärung) and **legal notice** (Impressum)
- [ ] A **password manager** for the database password and the Supabase login

**Network:** the school's filter or firewall must allow these addresses:

| Address | Used for |
|---|---|
| Your web address | Website |
| `*.supabase.co` | Data and sign-in |
| `cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com` | Libraries |

**Before entering any real data,** please settle these points with the school and the data protection officer:

- Data processing agreement (AVV) with Supabase
- Entry in the record of processing activities (Verarbeitungsverzeichnis)
- Retention and deletion periods
- Supabase plan, see [5.3](#53-plan-and-backups)

---

## 1. Set up Supabase

### 1.1 Create the project

1. Sign in at <https://supabase.com/dashboard>. Switch on two-factor authentication for this account.
2. Create an organisation if there is none yet, and create a project in it with **New project**.
3. For the region, explicitly choose **Central EU (Frankfurt)**, not the general choice "Europe".
4. Let Supabase generate a strong database password and save it in the password manager.
5. Leave all other settings as they are.

*Why:* Whoever has the Supabase account can read all data. The region decides where the data is stored and **cannot be changed later**. "Europe" can also mean a place outside the EU. If Frankfurt is not available at the moment, try again later or agree on another EU region with the data protection officer.

*Check:* The project has been created. **Project Settings → General** shows the right region.

### 1.2 Build the database

1. Open the **SQL Editor** on the left.
2. Open the file [`supabase/schema.sql`](supabase/schema.sql) in a text editor. Copy its **whole** content into the SQL Editor.
3. Click **Run**. If Supabase warns that the database will be changed, confirm.

*Why:* The file creates all tables, functions and access rules. It contains no data. Either everything is carried out or nothing. In a database that already has tables, it stops at once.

*Check:* "Success. No rows returned" appears.

### 1.3 Check the database

1. Open a new, empty query in the SQL Editor.
2. Copy the whole content of [`supabase/check-schema.sql`](supabase/check-schema.sql) into it and click **Run**.

*Why:* The query compares the database with `schema.sql`. It only reads and changes nothing.

*Check:* **Every** row says `OK`. If any row says something else, do not continue; see [part 6](#6-troubleshooting).

### 1.4 Sign-in settings

All settings are under **Authentication** on the left. Save on each page.

| Page | Setting | Value |
|---|---|---|
| Sign In / Providers | Allow new users to sign up | **off** |
| Sign In / Providers | Allow anonymous sign-ins | **off** |
| Sign In / Providers → Email | Email (provider) | **on** |
| Sign In / Providers → Email | Confirm email | **off** |
| Multi-Factor | TOTP (App Authenticator) | **on** |
| Rate Limits | Rate limit for sign-ins (PKCE flow, passwords, ID token) and token refreshes | **600** (instead of 150) |
| URL Configuration | Site URL | `https://YOUR-ADDRESS/login.html` |
| URL Configuration | Redirect URLs | `https://YOUR-ADDRESS/**` |

`YOUR-ADDRESS` is the address including any subfolder, for example `www.school.example/schulasset`.

*Why:*

- **No sign-up:** only admins create logins. Strangers must not be able to register themselves.
- **Confirm email off:** logins for iPads have no real e-mail address and could never receive a confirmation.
- **TOTP on:** admins sign in with a password and a 6-digit code. Without the code, the database gives them nothing.
- **More sign-ins:** Supabase limits sign-ins per internet connection, and at a school everybody usually shares one. 600 in 5 minutes is enough for about four classes per minute. Do not set it much higher, because the limit also slows down the guessing of passwords. All other values on this page stay as they are.
- **Addresses:** without them, the link from "Passwort vergessen?" (forgotten password) leads nowhere.

*Check:* Reload the pages. The values are still there.

### 1.5 Enter the mail server

1. Open **Authentication → Emails → SMTP Settings** and switch on **Enable custom SMTP**.
2. Enter the details of the mailbox:

| Field | Value |
|---|---|
| Sender email | address of the mailbox |
| Sender name | `SchulAsset` |
| Host | SMTP server of your e-mail provider |
| Port | `465` or `587`, depending on the provider |
| Username | usually the full e-mail address |
| Password | password of the mailbox or an app password |

3. Save.
4. Open **Authentication → Emails → Templates → Reset Password**. It contains an English standard text. Replace it with the German text from [`supabase/email-reset-password.html`](supabase/email-reset-password.html) (everything below the comment; the subject is in the comment) and save. The placeholder `{{ .ConfirmationURL }}` must stay in the text.

*Why:* SchulAsset sends only one kind of e-mail: the link after "Passwort vergessen?" to teachers and admins. Without its own mail server, Supabase only sends e-mails to members of the Supabase team, and at most two per hour. This applies to every plan.

There is only **one** sender per project, even with several schools. In that case use a neutral mailbox, for example one of the school authority.

*Check:* This is only possible after the first sign-in, see [3.5](#35-trial-run).

### 1.6 Deploy the Edge Functions

There are three functions. Their names must be **exactly** these:

| Name | File |
|---|---|
| `create-ipad-account` | [`supabase/functions/create-ipad-account/index.ts`](supabase/functions/create-ipad-account/index.ts) |
| `create-staff-account` | [`supabase/functions/create-staff-account/index.ts`](supabase/functions/create-staff-account/index.ts) |
| `manage-staff-account` | [`supabase/functions/manage-staff-account/index.ts`](supabase/functions/manage-staff-account/index.ts) |

First look under **Project Settings → API Keys**: there must be a key named `default` under "Publishable key" **and** under "Secret keys". If they are missing, **Create new API keys** creates them. You do not have to copy anything, because the functions receive the keys automatically.

Then, for each of the three functions:

1. Under **Edge Functions**, click **Deploy a new function → Via Editor**.
2. Enter the name from the table.
3. Replace the sample code completely with the content of the file.
4. Click **Deploy function** and wait for the success message.
5. Leave the setting **Verify JWT** switched on, if it is shown.

*Why:* Only a server may create, lock and delete logins, not the browser. The functions check themselves whether the call comes from an admin of the right school.

*Check:* All three names are in the list. [3.4](#34-system-check) and [3.5](#35-trial-run) show whether they work.

**Switch off the old keys:** under **Project Settings → API Keys → View legacy API keys** you can switch off `anon` and `service_role` with **Disable JWT-based API keys**. SchulAsset does not use them. **Careful:** Do not change the "JWT secret" or the "Signing keys" while you are there.

### 1.7 First school and first admin

1. Open **Authentication → Users → Add user → Create new user**. Enter the e-mail address and a password for the first admin and tick **Auto Confirm User**.
2. Open [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql). Under **TASK 1**, copy only the lines **between** `TASK-1-START` and `TASK-1-END` into a new query in the SQL Editor.
3. Replace the sample values: `999999` with the official school number (in **two** places), `Name of the school` with the name of the school, and `first.admin@example.com` with the e-mail address from step 1.
4. Click **Run**.

*Why:* The very first admin cannot be created in SchulAsset, because that would already need an admin. All further logins are created in SchulAsset.

*Check:* One row appears with the school number, the name and `1` under `admins`. If it says `0`, the e-mail address does not match the login from step 1; see [part 6](#6-troubleshooting).

---

## 2. Set up the website

### 2.1 Connect it to the Supabase project

Open the file [`supabase-config.js`](supabase-config.js) and replace both values:

```js
const SUPABASE_URL      = 'https://YOUR-PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_…';
```

You find the address of the project in Supabase at the top under **Connect**. The key is the **Publishable key** `default` under **Project Settings → API Keys**.

*Why:* This file alone decides which database the website uses.

**Careful:** **Never** enter the "Secret key" (`sb_secret_…`) here. It bypasses all access rules, and anybody can read this file. The publishable key is meant to be public.

*Check:* The key starts with `sb_publishable_`. The address ends with `.supabase.co`, without a slash after it.

### 2.2 Logo of the sign-in page

Replace the file `schulasset_logo.png` with your logo. The name and the format (PNG) stay the same.

*Why:* Everybody sees this logo before signing in. After that, the logo of the person's own school appears, which is entered in SchulAsset. With several schools, the logo of the school authority is a good choice here.

*Check:* The file name is exactly `schulasset_logo.png`.

### 2.3 Upload the files

These files belong on the web space:

| Upload | Do not upload |
|---|---|
| all `.html` and `.css` files | `supabase/`, `openspec/`, `.claude/`, `.git/` |
| all `.js` files except those named on the right | `check-translations.js`, `export-translations.js`, `translation-tools.js` |
| `schulasset_logo.png` | `bump-version.sh` |
| the folders `views/`, `fonts/` and `document_templates/` | all `.md` files, `SETUP.pdf`, `SETUP_EN.pdf` and the folder `setup-images/` |

On macOS or Linux, this command in the project folder packs exactly the right files:

```bash
zip -r schulasset-web.zip *.html *.css *.js schulasset_logo.png views fonts document_templates \
  -x check-translations.js export-translations.js translation-tools.js '*.DS_Store'
```

Upload the content to the intended folder. The folder structure must stay the same.

*Why:* The other files are only needed for development.

*Check:* Open `https://YOUR-ADDRESS/login.html`. The sign-in page appears with your logo.

### 2.4 HTTPS

Set up a valid certificate and redirect `http://` permanently to `https://`.

*Why:* Passwords and children's data are transferred. Browsers also only allow the camera for the QR scanner with HTTPS.

*Check:* Open the address with `http://`. The browser changes to `https://` and shows no warning.

---

## 3. First sign-in and trial run

It is best if the first admin does this part.

### 3.1 Sign in

1. Open `https://YOUR-ADDRESS/login.html` and sign in with the e-mail address and password from [1.7](#17-first-school-and-first-admin).
2. The page **Zwei-Schritt-Anmeldung** (two-step sign-in) appears. Add a new account in the authenticator app, scan the QR code and enter the 6-digit code.
3. If somebody else set the password, change it at the bottom left with **Passwort ändern** (change password).

*Why:* Admins see the data of all children of the school. A stolen password alone is not enough.

*Check:* The admin area appears, with your own e-mail address on the left.

### 3.2 School details

Under **Verwaltung → Angaben zur Schule** (administration → school details), enter the names, address, school authority, logo, retention period, privacy policy and legal notice, and save. The school decides together with its data protection officer how long old data is kept (default: 5 years).

*Why:* These details appear in documents, on the access cards and in the families' portal. Without texts of your own, the privacy policy and the legal notice show a placeholder that is not legally valid.

*Check:* Open `datenschutz.html` and `impressum.html`. Your texts appear without the placeholder notice.

![Page Schule](setup-images/school.png)

*The page "Schule" (school) in the admin area: names, school authority, address, logo and retention period in years*

### 3.3 Loan contract

1. Open **Verwaltung → Leihvertrag verwalten → Neue Version vorbereiten** (manage loan contract → prepare new version).
2. Give the version a name, for example `1.0_2027`. The name must also appear in the text.
3. Upload the PDF with form fields and paste the text for the families. The page shows which fields it expects and which are missing.
4. Click **PDF-Vorschau öffnen** (open PDF preview) and compare the PDF with the text.
5. Click **Veröffentlichen** (publish).

*Why:* Families read the text in the portal and sign there. The filled-in PDF is made from this.

**Careful:** A published version **can no longer be changed or deleted**, because signed contracts refer to it. You can save drafts as often as you like.

*Check:* The version is listed under "Aktuelle Version" (current version).

### 3.4 System check

Under **Verwaltung → Systemprüfung** (system check), click **Prüfung starten** (start check).

*Why:* It checks the database, the Edge Functions, the logo and the school details. It changes nothing.

*Check:* The database and all three functions show a ✓. A **!** is a hint, for example about a missing text.

![System check](setup-images/system-check.png)

*The system check when everything is right: database, functions, test data, loan contract, logo, school details and file version*

### 3.5 Trial run

Go through everything once with made-up data:

1. Under **Verwaltung**, create a pupil "ZZ Test" and an iPad with the serial number `ZZTEST1`.
2. Open the iPad and assign it to "ZZ Test". The access details for the portal appear. Print the card.
3. Scan the QR code on the card with a phone. The portal opens.
4. Sign the loan contract there and download the PDF.
5. Create a teacher (Lehrkraft) with an e-mail address that you can read and that does **not** belong to the Supabase team. Sign in as this teacher in a private window and search for `ZZTEST1`.
6. Sign out and click **Passwort vergessen?** (forgotten password). The e-mail arrives in German, and its link leads to the page for the new password. If it is in English, step 4 in [1.5](#15-enter-the-mail-server) is missing.

*Why:* This checks the database, functions, mail server, web address and documents together.

If you also want to try the import, the [appendix](#appendix-prompts-for-trial-data) has prompts for small files with made-up data.

*Check:* All six steps worked. Use names with `ZZ` for all test data; the system check then reminds you of test iPads that are left over.

![Access details](setup-images/access-card.png)
![Loan contract in the portal](setup-images/portal.png)
![Lookup](setup-images/teacher.png)

*Steps 2, 4 and 5 with made-up data: access details, signature in the portal, search by a teacher*

### 3.6 Second admin

Create a second admin under **Verwaltung → Neuer Admin** (new admin).

*Why:* If an admin loses the phone, another admin can reset the two-step sign-in in SchulAsset. If there is only one, this is only possible in Supabase, see [5.5](#55-the-only-admin-has-lost-the-phone).

*Check:* **Admins verwalten** (manage admins) lists two admins, and both have signed in once.

**Real data:** pupils, teachers and iPads can be imported under **Verwaltung → Aus CSV importieren** (import from CSV). The window shows which columns it expects.

---

## 4. Move an existing installation

![Choice between 4.1, 4.2 and 4.3](setup-images/move-en.svg)

In words: if a new project or another region is needed, use 4.3. If the project only has to belong to another Supabase account, use 4.2. If only the address of the website changes, use 4.1. If the website gets a new address as well, do 4.1 at the end.

### What is kept?

| | 4.1 New web address | 4.2 Hand over project | 4.3 Copy project (not tried) |
|---|---|---|---|
| Data | kept | kept | copied |
| Logins and passwords | kept | kept | copied |
| Two-step sign-in | kept | kept | set up again |
| Edge Functions | kept | kept | deploy again |
| Sign-in settings, mail server | change only the addresses | kept, please check | enter again |
| `supabase-config.js` | unchanged | unchanged | change |
| Printed access cards | need a redirect | stay valid | stay valid if the web address does not change |

### 4.1 Only the website: new web address

1. Upload the files to the new web space as in [2.3](#23-upload-the-files). You do not have to change them.
2. In Supabase, under **Authentication → URL Configuration**, enter the new address as the Site URL and add it to the Redirect URLs.
3. On the old web space, set up a permanent redirect (301) that sends every page to the same page at the new address.
4. Only remove the old redirect URL when the old address is no longer used.

*Why:* **The old address is printed on the access cards.** With the redirect they keep working, because the browser carries over the part after the `#` that contains the access details. Without a redirect, every family needs a new card with a new password, because old passwords are not stored in readable form anywhere.

*Check:* Scan an **old** card. You arrive in the portal at the new address, signed in. Also test "Passwort vergessen?".

Everybody has to sign in again once at the new address.

### 4.2 Hand the Supabase project over to another organisation

This is the **recommended way** if, for example, the school authority takes over the project. According to the Supabase documentation, data, logins, Edge Functions, address and keys stay the same. Between two organisations on the same plan there is no downtime. **Not tried** with SchulAsset.

1. The new operator creates an organisation in Supabase and invites you as a member. The role "Developer" for the whole organisation is enough. Accept the invitation with the same account that owns the project.
2. In the project, open **Project Settings → General → Transfer project** and choose the new organisation.
3. Read the notes. Supabase lists what blocks the transfer or what it changes.
4. Confirm with **Transfer Project**.
5. Check the settings from [1.4](#14-sign-in-settings) and [1.5](#15-enter-the-mail-server).
6. Finally, leave the new organisation or have yourself removed.

*Why:* You must be the *Owner* of the old organisation. When you leave, Supabase deletes the SQL queries you saved in the project. That is no problem, because everything you need is in this folder.

*Check:* The project is listed in the new organisation. Sign-in and system check work.

Supabase guide: <https://supabase.com/docs/guides/platform/project-transfer>

### 4.3 Copy to a new project (not tried)

Only needed if the **region** has to change or a handover is not possible. For this way you need experience with PostgreSQL, the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), Docker and `psql`.

**Careful:** Practise with a test project first. Nobody may work with SchulAsset during the copy, otherwise changes will be missing. The file `data.sql` contains **all personal data**: only store it encrypted, and delete it afterwards.

1. Set up the new project as in [1.1](#11-create-the-project) to [1.6](#16-deploy-the-edge-functions). **Skip 1.7**, because the school and the admins come with the data.
2. For both projects, get the connection string (*Session pooler*) under **Connect** and insert the database password.
3. Save the data of the old project. If the option has a different name in your version of the CLI, `supabase db dump --help` shows it.

   ```bash
   supabase db dump --remote="CONNECTION-OLD" -f data.sql --use-copy --data-only \
     -x "storage.buckets_vectors" -x "storage.vector_indexes"
   ```

4. Load it into the new project. Either everything is taken over or nothing:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "CONNECTION-NEW"
   ```

5. Run [`check-schema.sql`](supabase/check-schema.sql) in the new project. Every row must say `OK`.
6. Compare the number of rows. Run this query in **both** projects:

   ```sql
   SELECT 'schools' AS table_name, count(*) FROM public.schools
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

7. In the **new** project, remove the copied entries of the authenticator apps:

   ```sql
   DELETE FROM auth.mfa_factors;
   ```

8. Change `supabase-config.js` as in [2.1](#21-connect-it-to-the-supabase-project), set a new version number ([5.1](#51-update), step 5) and upload the files.
9. All admins sign in with their existing password and set up their app again. Then do the system check and the trial run from part 3.

*Why:* While the data is loaded, step 4 switches off the automatic functions of the database, so that they do not create entries twice. As for step 7, it is not certain that the codes of the old apps are valid in the new project. An old entry could lock an admin out.

**Careful:** Between step 7 and the first sign-in, the password alone is enough to set up a new app. The admins should therefore sign in immediately.

*Check:* The numbers from step 6 match. A family, a teacher and an admin can sign in. Only delete the old project after some weeks, and only when you are sure that you no longer need it. Supabase then deletes all backups as well.

Supabase guide: <https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore>

---

## 5. Operation

### 5.1 Update

**Careful:** Keep to this order: **first the database, then the functions, then the website.** The new website may need parts that the old database does not have yet.

![Order: backup, database, check, Edge Functions, website, system check](setup-images/update-en.svg)

1. Make a **backup**, see [5.3](#53-plan-and-backups).
2. **Database:** look in [`supabase/db-changes.md`](supabase/db-changes.md) for what has been added since your version. Run only the **new** files from `supabase/changes/`, in the order of their names and each exactly once. Read the notes at the top of the file first. Then run `check-schema.sql`.
3. **Edge Functions:** for functions that have changed, replace the code and click **Deploy updates**.
4. **Keep your own files:** take your `supabase-config.js` and your `schulasset_logo.png` over into the new version.
5. **Version number:** if you have changed a `.js` or `.css` file yourself, run `./bump-version.sh` on macOS. Otherwise browsers will still show the old file. On Linux and Windows, increase the number after `?v=` in all `.html` files with search and replace.
6. Upload the **website**, see [2.3](#23-upload-the-files).

**Careful:** Do not run any file from `supabase/changes/` that was already there when you installed SchulAsset. Its content is already part of `schema.sql`.

*Check:* `check-schema.sql` says `OK` everywhere. The system check shows the new version and no errors.

### 5.2 Regular checks

| When | What |
|---|---|
| monthly | System check in SchulAsset |
| monthly | Is there a backup? |
| every six months | **Admins verwalten** (manage admins): has somebody left the school? Lock or delete the login. |
| every six months | Who has access to the Supabase account? |
| after every change of the database | `check-schema.sql` |
| when the password of the mailbox changes | enter the new password in the SMTP settings |

### 5.3 Plan and backups

| | Free | Pro |
|---|---|---|
| Automatic backup | **none** | daily, kept for 7 days |
| Paused when little used | after about 7 days, for example during the holidays | no |
| Active projects | 2 per person | more, at extra cost |

As of December 2026. Current values and prices: <https://supabase.com/pricing>

The Free plan is enough for setting up and testing. It lacks the backups needed for real data. An e-mail arrives about a week before a pause. A paused project can be started again with **Resume project** for one year.

**Restore a backup** (Pro): **Database → Backups**. **Careful:** Everything entered after the backup is lost.

**Manual backup** (not tried): with the command from [4.3](#43-copy-to-a-new-project-not-tried), step 3. The file contains personal data. Keep it encrypted and not on the web space.

The CSV export in SchulAsset is **not** a backup, because it contains neither the history nor the contracts.

### 5.4 Add a school

Several schools can use the same installation. Each one sees only its own data.

1. First settle data protection and the written assignment for running the system.
2. Carry out [1.7](#17-first-school-and-first-admin) with the number of the new school and its first admin.
3. The new admin does [part 3](#3-first-sign-in-and-trial-run).
4. Check that the sender ([1.5](#15-enter-the-mail-server)) and the logo of the sign-in page ([2.2](#22-logo-of-the-sign-in-page)) are neutral.

*Check:* The new admin sees no iPads and no people of the other school.

**Known limit:** the damage report form (`document_templates/Schadensmeldung_fillable.pdf`) has "Stadt Marl" printed in it. For another school authority this PDF has to be adapted. The names of the form fields must stay the same.

### 5.5 The only admin has lost the phone

If there is a second admin, that person resets the two-step sign-in under **Admins verwalten** (manage admins). Then you do not need Supabase.

Otherwise: run **TASK 2** from [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql) with the e-mail address of the admin.

**Careful:** Make sure in person first that the request is genuine. Afterwards only the password protects the login until a new app has been set up. If the phone was stolen, also set a new password.

*Check:* After signing in with the password, SchulAsset asks the admin to set up a new app.

### 5.6 Common tasks without Supabase

| Task | Where |
|---|---|
| A teacher or admin has forgotten the password | Sign-in page → **Passwort vergessen?**, or an admin sets a new one |
| A family has forgotten the password | an admin generates a new one on the page of the iPad and prints the card |
| Lock a login | **Verwaltung → Admins verwalten** or the page of the teacher |
| Change name, logo or legal texts | **Verwaltung → Angaben zur Schule** |
| Delete old data | **Verwaltung → Daten ehemaliger Schüler löschen** (former pupils), **Daten ehemaliger Lehrkräfte löschen** (former teachers) or **Ausgemusterte iPads löschen** (decommissioned iPads), see below |

**Old data:** SchulAsset deletes nothing automatically. After the retention period, an admin first downloads a backup (a ZIP file with one PDF per person or iPad and a CSV list) and then deletes up to 100 entries at a time.

- **Pupils and teachers:** the history of the iPads then shows "gelöschte Person" (deleted person). A teacher's login must be deleted first.
- **Decommissioned iPads:** the iPad is deleted together with its history and portal login. This only works when nobody who had it is stored any more: first the people, then the iPad.

**Careful:** The deletion cannot be undone. The backup contains personal data: the school decides together with its data protection officer where and how long it is kept. The automatic backups of Supabase (Pro) still contain the deleted data for up to 7 days.

---

## 6. Troubleshooting

| What you see | Likely cause | Solution |
|---|---|---|
| `schema.sql`: "Nothing was changed. This database is not empty" | There are already tables; it may be the wrong project. | Check the name of the project. Only run it in a new, empty project. |
| `check-schema.sql`: `MISSING` | `schema.sql` was not run completely, or a change is missing | With a new project, start again; otherwise run the missing file from `supabase/changes/` |
| `check-schema.sql`: `ADDITIONAL` or `DIFFERENT` | Somebody changed the database by hand. | Look in `db-changes.md`. [`read-structure.sql`](supabase/read-structure.sql) shows the current state. |
| TASK 1 shows `0` admins | The e-mail address does not match the login | Run only the statement `INSERT INTO public.user_roles …` again with the right address. The school already exists. |
| Sign-in page without design or not working | Folder structure changed during the upload, or a filter blocks the CDN addresses | Check [2.3](#23-upload-the-files) and the network table in part 0 |
| Sign-in never works, even with the right password | Wrong address or key in `supabase-config.js`, or the project is paused | Check [2.1](#21-connect-it-to-the-supabase-project), look in Supabase whether the project is paused |
| Sign-in page: "Zurzeit melden sich zu viele Personen gleichzeitig an" (too many people are signing in) | The limit for sign-ins per internet connection is reached | Wait a moment, let the classes sign in one after the other, check the Rate Limits in [1.4](#14-sign-in-settings) |
| The old website still appears after a change | The browser has stored old files. | Increase the version number ([5.1](#51-update)), reload the page with Ctrl+Shift+R (Mac: Cmd+Shift+R) |
| The code from the authenticator app is not accepted | The clock of the phone is wrong | Switch on automatic time |
| System check: function "nicht bereitgestellt, 404" (not deployed) | The function is missing or has another name | [1.6](#16-deploy-the-edge-functions), compare the names exactly |
| "Key "default" is missing in …" | The project does not have the new key. | Create it under **API Keys**, see [1.6](#16-deploy-the-edge-functions) |
| "Passwort vergessen?": no e-mail | Wrong SMTP details, password of the mailbox changed, or spam folder | Check [1.5](#15-enter-the-mail-server). Supabase shows details under **Logs → Auth**. |
| The link in the e-mail leads to a wrong page | The address is missing | Check the URL Configuration in [1.4](#14-sign-in-settings) |
| The QR scanner does not start | No HTTPS, or the camera is not allowed | [2.4](#24-https), allow the camera in the browser |

**Getting help:** note the time, the error message and the version from the system check. Never send passwords, the secret key or links from "Passwort vergessen?".

---

## Appendix: prompts for trial data

This guide does not come with CSV files. Instead, enter a prompt in an AI assistant that can create files, and download the result. **Never enter real names, addresses or serial numbers there.**

Import each file under **Verwaltung → Aus CSV importieren** (administration → import from CSV) in the matching section: **Schüler** (pupils), **Lehrkräfte** (teachers) or **iPads**. The preview must show **20 neu** (new) and 0 everywhere else.

![Preview of the import](setup-images/import.png)

*Preview before the import: 20 new, 0 already there, 0 twice in the file, 0 invalid*

### Prompt 1: Pupils

```text
Use a script to create a CSV file "zz-pupils.csv" for download.
All persons are made up.
Format: UTF-8, semicolon as separator, no quotation marks.
First line exactly: first_name;last_name;address
Then exactly 20 data rows:
- first_name: made-up first names, some with German umlauts
- last_name: "ZZ " and a made-up last name, for example ZZ Muster
- address: Testweg, house number, comma, 12345 Musterstadt;
  empty in three rows
At the end, check in the script: 21 lines, no row twice.
```

### Prompt 2: Teachers

```text
Use a script to create a CSV file "zz-teachers.csv" for download.
All persons are made up.
Format: UTF-8, semicolon as separator, no quotation marks.
First line exactly: first_name;last_name;kuerzel
Then exactly 20 data rows:
- first_name: made-up first names, some with German umlauts
- last_name: "ZZ " and a made-up last name, for example ZZ Muster
- kuerzel: ZZ01 to ZZ20, consecutive
At the end, check in the script: 21 lines, no kuerzel twice.
```

### Prompt 3: iPads

```text
Use a script to create a CSV file "zz-ipads.csv" for download.
Format: UTF-8, semicolon as separator, no quotation marks.
First line exactly: serial_number;ipad_type;storage_capacity;status
Then exactly 20 data rows:
- serial_number: ZZTEST0101 to ZZTEST0120, consecutive
- ipad_type: staff in every tenth row, otherwise student
- storage_capacity: random 64gb, 128gb or 256gb
- status: empty
At the end, check in the script: 21 lines, no serial number twice.
```

### Clean up afterwards

**TASK 3** in [`supabase/operator-tasks.sql`](supabase/operator-tasks.sql) empties a school after the trial run. The file contains the instructions.

**Careful:** TASK 3 deletes **all** pupils, teachers, iPads and documents of the school, not only the test data. Only run it while no real data has been entered yet.
