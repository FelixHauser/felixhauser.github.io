// Admin panel ("Verwaltung") — one place for setup and data-management jobs.
//
// The panel is a list of sections. To add a feature later (manage logins, settings,
// purge old data …), add one entry to ADMIN_PANEL_SECTIONS; nothing else changes.
//
// The dialogs opened from here (openNewIpadModal, openCsvImportModal, …) still live in
// their own view files (ipad-list.js, pupil-list.js, staff-list.js, csv-import.js).
// The panel only calls them.

// One row of the iOS-style grouped list (same look as the iPad detail actions).
// `description` is a short second line that says what the row does.
function _panelRow(label, onclick, description = '') {
  return `<button class="action-row" onclick="${onclick}">
            <span class="action-row-text">
              <span class="action-row-label">${label}</span>
              ${description ? `<span class="action-row-desc">${description}</span>` : ''}
            </span>
            <span class="action-row-chevron">›</span>
          </button>`;
}

// The privacy note under the export row of a subject section.
const _EXPORT_NOTE = 'Die Datei enthält personenbezogene Daten — sicher speichern und nach Gebrauch löschen.';

// Each section: { title, icon (Lucide name, optional), render() → HTML string,
//                 after() → optional, runs once the HTML is in the page }.
// Sections are grouped by subject. Every subject lists its actions in the same order:
// new → import from CSV → update status from CSV → export as CSV.
const ADMIN_PANEL_SECTIONS = [
  {
    title: 'Schüler', icon: 'users',
    render: () => `
      <div class="action-group-rows">
        ${_panelRow('Neuer Schüler', 'openNewPupilModal()', 'Einen Schüler von Hand anlegen')}
        ${_panelRow('Aus CSV importieren', "openCsvImportModal('pupils')", 'Mehrere neue Schüler aus einer Datei anlegen')}
        ${_panelRow('Status aus CSV aktualisieren', "openStatusImportModal('pupils')", 'Ehemalige Schüler als „nicht aktiv“ markieren (oder wieder aktivieren)')}
        ${_panelRow('Als CSV exportieren', 'exportPupils()', 'Alle Schüler als Datei, auch ehemalige — zum Bearbeiten und erneuten Einlesen')}
        ${_panelRow('Daten ehemaliger Schüler löschen', "routeToHash('former-pupils')", 'Nach der Aufbewahrungszeit: Backup herunterladen, dann löschen')}
      </div>
      <p id="export-status-pupils" class="panel-hint"></p>
      <p class="panel-hint">${_EXPORT_NOTE}</p>`,
  },
  {
    title: 'Lehrkräfte', icon: 'user-check',
    render: () => `
      <div class="action-group-rows">
        ${_panelRow('Neue Lehrkraft', 'openNewStaffModal()', 'Eine Lehrkraft von Hand anlegen, optional mit Zugang')}
        ${_panelRow('Aus CSV importieren', "openCsvImportModal('staff')", 'Mehrere neue Lehrkräfte aus einer Datei anlegen')}
        ${_panelRow('Status aus CSV aktualisieren', "openStatusImportModal('staff')", 'Ehemalige Lehrkräfte als „nicht aktiv“ markieren (oder wieder aktivieren)')}
        ${_panelRow('Als CSV exportieren', 'exportStaff()', 'Alle Lehrkräfte als Datei, auch ehemalige — ohne Zugangsdaten')}
        ${_panelRow('Daten ehemaliger Lehrkräfte löschen', "routeToHash('former-staff')", 'Nach der Aufbewahrungszeit: Backup herunterladen, dann löschen')}
      </div>
      <p id="export-status-staff" class="panel-hint"></p>
      <p class="panel-hint">${_EXPORT_NOTE}</p>`,
  },
  {
    title: 'iPads', icon: 'tablet',
    render: () => `
      <div class="action-group-rows">
        ${_panelRow('Neues iPad', 'openNewIpadModal()', 'Ein iPad von Hand anlegen')}
        ${_panelRow('Aus CSV importieren', "openCsvImportModal('ipads')", 'Mehrere neue iPads aus einer Datei anlegen')}
        ${_panelRow('Als CSV exportieren', 'exportIpads()', 'Alle iPads mit Status und Besitzer — für Bestandslisten')}
        ${_panelRow('Ausgemusterte iPads löschen', "routeToHash('old-ipads')", 'Nach der Aufbewahrungszeit: Backup herunterladen, dann löschen')}
      </div>
      <p id="export-status-ipads" class="panel-hint"></p>
      <p class="panel-hint">${_EXPORT_NOTE}</p>`,
  },
  {
    title: 'Zugänge',
    render: () => `
      <div class="action-group-rows">
        ${_panelRow('Admins verwalten', "routeToHash('admins')", 'Alle Admin-Zugänge: sperren, löschen, neues Passwort setzen')}
        ${_panelRow('Neuer Admin', 'openNewAdminModal()', 'Einen Admin-Zugang anlegen (nur E-Mail, keine Person)')}
      </div>
      <p class="panel-hint">Zugänge für Lehrkräfte werden auf der Seite „Lehrkräfte“ eingerichtet und verwaltet (auch mehrere auf einmal).</p>`,
  },
  {
    title: 'Anmeldung',
    render: () => `
      <div class="action-group-rows">
        <label class="action-row panel-switch-row">
          <span class="action-row-text">
            <span class="action-row-label">Auf diesem Gerät angemeldet bleiben</span>
            <span class="action-row-desc">Ein: angemeldet bis zum Abmelden. Aus: Die Anmeldung endet, wenn der Browser geschlossen wird.</span>
          </span>
          <input type="checkbox" role="switch" id="stay-switch" class="panel-switch" disabled>
        </label>
        ${_panelRow('Auf allen Geräten abmelden', 'openSignOutEverywhere()', 'Zum Beispiel, wenn ein Gerät verloren gegangen ist')}
      </div>
      <p class="panel-hint">Die Einstellung gilt nur für Sie und nur in diesem Browser. Bitte nur auf dem eigenen Gerät
        einschalten. An gemeinsam genutzten Geräten und am Handy immer „Abmelden“ drücken: Manche Browser stellen
        nach dem Schließen die letzte Sitzung wieder her.</p>`,
    after: () => _connectStaySwitch(),
  },
  {
    title: 'Schule',
    render: () => `
        <div class="detail-card">
          <div class="detail-field"><span>Name</span><strong id="panel-school-name">wird geladen…</strong></div>
          <div class="detail-field"><span>Logo</span>
            <img id="panel-school-logo" alt="" class="panel-logo-preview" hidden>
            <span id="panel-no-logo" hidden>Kein eigenes Logo</span>
          </div>
          <div class="detail-field"><span>Leihvertrag</span>
            <span id="panel-contract">wird geladen…</span>
          </div>
        </div>
        <p id="panel-school-missing" class="panel-hint" hidden></p>
        <div class="action-group-rows panel-rows-below">
          ${_panelRow('Angaben zur Schule', "routeToHash('school')", 'Name, Adresse, Logo, Aufbewahrungszeit, Datenschutzerklärung und Impressum')}
          ${_panelRow('Leihvertrag verwalten', "routeToHash('contract')", 'Neue Version vorbereiten und veröffentlichen, frühere Versionen')}
        </div>`,
    after: () => { _showPanelSchool(); _showPanelContract(); },
  },
  {
    title: 'Systemprüfung',
    render: () => `
      <button class="btn-action-detail" id="syscheck-btn" onclick="runSystemCheck()">Prüfung starten</button>
      <div id="syscheck-results" class="syscheck-results"></div>`,
  },
];

// ---- Anmeldung (OpenSpec change `stay-signed-in`; the rules are in account-pages.js) ----

async function _connectStaySwitch() {
  const { data: { session } } = await supabase.auth.getSession();
  const box = document.getElementById('stay-switch');
  if (!session || !box) return;
  box.checked  = staysSignedIn(session.user.id);
  box.disabled = false;
  box.onchange = () => setStaySignedIn(session.user.id, box.checked);
}

function openSignOutEverywhere() {
  _openModal('Auf allen Geräten abmelden', `
    <p style="font-size:0.875rem;color:var(--text-secondary)">
      Sie werden hier und auf allen anderen Geräten abgemeldet. Ein anderes Gerät, auf dem SchulAsset gerade offen ist,
      verliert den Zugriff nach spätestens einer Stunde.<br><br>
      <strong>Gerät gestohlen?</strong> Ändern Sie zusätzlich Ihr Passwort.
    </p>`, 'Überall abmelden', signOutEverywhere);
}

async function signOutEverywhere() {
  _setBusy(true, 'Überall abmelden');
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) {
    console.error('Signing out everywhere failed:', error);
    _setBusy(false, 'Überall abmelden');
    _modalError('Das Abmelden hat nicht geklappt. Bitte prüfen Sie die Internetverbindung und versuchen Sie es noch einmal.');
    return;
  }
  localStorage.removeItem(ADMIN_SESSION_KEY);
  window.location.href = 'login.html';
}

// What the school has not entered yet, as a list of words.
const _schoolMissing = school => [
  !school.logo && 'Logo', !school.privacy_text && 'Datenschutzerklärung', !school.imprint_text && 'Impressum',
].filter(Boolean);

// Name and logo of the school, and what is still missing.
async function _showPanelSchool() {
  let school;
  try { school = await loadSchoolRow(); } catch (e) {
    const el = document.getElementById('panel-school-name');
    if (el) el.textContent = 'nicht lesbar';
    return;
  }
  const name = document.getElementById('panel-school-name');
  if (!name) return;   // the admin went to another page meanwhile
  name.textContent = school.name;
  const logo = document.getElementById('panel-school-logo');
  if (school.logo) logo.src = school.logo;
  logo.hidden = !school.logo;
  document.getElementById('panel-no-logo').hidden = !!school.logo;
  const missing = _schoolMissing(school);
  const hint    = document.getElementById('panel-school-missing');
  hint.hidden      = !missing.length;
  hint.textContent = `Noch nicht eingetragen: ${missing.join(', ')}. Bis dahin erscheint, was für die Webseite allgemein eingerichtet ist.`;
}

// Version, date and blank PDF of the current Leihvertrag.
async function _showPanelContract() {
  const set = html => { const el = document.getElementById('panel-contract'); if (el) el.innerHTML = html; };
  try {
    const c = await loadCurrentContract();
    const text = `<strong>Version ${escapeHtml(c.id)}</strong> · seit ${formatDate(c.published_at)}`;
    set(text);
    set(`${text} · <a href="${await contractPdfUrl(c.id)}" target="_blank" rel="noopener">PDF ansehen</a>`);
  } catch (e) {
    set(`<span class="error-inline">${escapeHtml(e.message)}</span>`);
  }
}

function renderAdminPanel() {
  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="view-header"><h2>Verwaltung</h2></div>
    ${ADMIN_PANEL_SECTIONS.map(s => `
      <div class="action-group panel-section">
        <div class="action-group-label">
          ${s.icon ? `<i data-lucide="${s.icon}" class="panel-section-icon"></i>` : ''}${escapeHtml(s.title)}
        </div>
        ${s.render()}
      </div>`).join('')}
  `;
  window.lucide?.createIcons();        // icons of the section titles (the panel works without Lucide)
  ADMIN_PANEL_SECTIONS.forEach(s => s.after?.());
}

// ---- Systemprüfung (read-only; runs only when the button is pressed) ----

// Shows one result row. status: 'pending' | 'ok' | 'warn' | 'error'.
function _checkRow(id, label, status, text) {
  const icon = { pending: '…', ok: '✓', warn: '!', error: '✗' }[status];
  const el = document.getElementById('check-' + id);
  const html = `<span class="check-icon">${icon}</span>
                <span class="check-label">${escapeHtml(label)}</span>
                <span class="check-text">${escapeHtml(text || '')}</span>`;
  if (el) {
    el.className = 'check-row check-' + status;
    el.innerHTML = html;
  }
}

// Counts the rows of a table without transferring them (also correct above 1000 rows).
async function _countRows(table, filter) {
  let q = supabase.from(table).select('*', { count: 'exact', head: true });
  if (filter) q = filter(q);
  const { count, error } = await q;
  if (error) throw new Error(error.message);
  return count;
}

// Asks a function whether it is deployed, without running it. A bare POST without
// login data is refused by Supabase with 401 before any function code runs, so
// nothing can be created; a function that does not exist answers 404. No headers and
// no body, so the browser sends no preflight request. (An OPTIONS request does not
// work here: the browser blocks it because the functions do not allow that method.)
async function _probeFunction(name) {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, { method: 'POST' });
    if (res.status === 404) return { ok: false, text: 'nicht erreichbar (nicht bereitgestellt, 404)' };
    if (res.status >= 500)  return { ok: false, text: `Fehler auf dem Server (Status ${res.status})` };
    return { ok: true, text: 'bereitgestellt und erreichbar' };
  } catch (e) {
    return { ok: false, text: 'nicht erreichbar (' + e.message + ')' };
  }
}

async function runSystemCheck() {
  const btn = document.getElementById('syscheck-btn');
  const out = document.getElementById('syscheck-results');
  btn.disabled = true;

  // Same version the page was loaded with: the ?v= of admin.js.
  const version = (document.querySelector('script[src*="admin.js"]')?.src.match(/[?&]v=([\w-]+)/) || [])[1] || 'unbekannt';

  const tables = ['ipads', 'pupils', 'staff', 'user_roles'];
  const functions = ['create-ipad-account', 'create-staff-account', 'manage-staff-account'];

  // Result rows first, all "pending", so the admin sees what is being checked.
  const rows = [
    ...tables.map(t => ({ id: 'db-' + t, label: 'Datenbank: ' + t })),
    ...functions.map(f => ({ id: 'fn-' + f, label: 'Funktion: ' + f })),
    { id: 'testdata', label: 'Testdaten (Seriennummer ZZ…)' },
    { id: 'contract', label: 'Leihvertrag' },
    { id: 'logo',     label: 'Logo der Anmeldeseite' },
    { id: 'school',   label: 'Angaben zur Schule' },
    { id: 'version',  label: 'Dateiversion' },
  ];
  out.innerHTML = rows.map(r => `<div class="check-row check-pending" id="check-${escapeHtml(r.id)}"></div>`).join('');
  rows.forEach(r => _checkRow(r.id, r.label, 'pending'));

  // Each check catches its own error, so one failure never stops the others.
  const jobs = [];

  tables.forEach(t => jobs.push((async () => {
    try {
      const n = await _countRows(t);
      _checkRow('db-' + t, 'Datenbank: ' + t, 'ok', n + ' Einträge');
    } catch (e) {
      _checkRow('db-' + t, 'Datenbank: ' + t, 'error', 'Tabelle „' + t + '“ nicht lesbar: ' + e.message);
    }
  })()));

  functions.forEach(f => jobs.push((async () => {
    const r = await _probeFunction(f);
    _checkRow('fn-' + f, 'Funktion: ' + f, r.ok ? 'ok' : 'error',
      r.ok ? r.text : r.text + ' — Funktionen werden von Hand in Supabase bereitgestellt.');
  })()));

  jobs.push((async () => {
    try {
      const n = await _countRows('ipads', q => q.ilike('serial_number', 'ZZ%'));
      if (n > 0) _checkRow('testdata', 'Testdaten (Seriennummer ZZ…)', 'warn',
        `${n} iPad(s) mit Seriennummer ZZ… vorhanden — vor dem Produktivbetrieb löschen.`);
      else       _checkRow('testdata', 'Testdaten (Seriennummer ZZ…)', 'ok', 'keine gefunden');
    } catch (e) {
      _checkRow('testdata', 'Testdaten (Seriennummer ZZ…)', 'error', e.message);
    }
  })());

  jobs.push((async () => {
    try {
      const { id } = await loadCurrentContract();
      await window.PDFLib.PDFDocument.load((await loadContractFile(id)).pdf);
      _checkRow('contract', 'Leihvertrag', 'ok', `Version ${id} ist veröffentlicht, das PDF ist lesbar`);
    } catch (e) {
      _checkRow('contract', 'Leihvertrag', 'error', e.message + ' Familien können nicht unterschreiben.');
    }
  })());

  jobs.push((async () => {
    try {
      const res = await fetch(LANDING_LOGO, { method: 'HEAD', cache: 'no-cache' });
      if (res.ok) _checkRow('logo', 'Logo der Anmeldeseite', 'ok', LANDING_LOGO);
      else        _checkRow('logo', 'Logo der Anmeldeseite', 'error', `„${LANDING_LOGO}“ nicht gefunden (Status ${res.status})`);
    } catch (e) {
      _checkRow('logo', 'Logo der Anmeldeseite', 'error', `„${LANDING_LOGO}“ nicht ladbar (${e.message})`);
    }
  })());

  jobs.push((async () => {
    try {
      const missing = _schoolMissing(await loadSchoolRow());
      if (missing.length) _checkRow('school', 'Angaben zur Schule', 'warn', `Es fehlt: ${missing.join(', ')}.`);
      else                _checkRow('school', 'Angaben zur Schule', 'ok', 'Logo, Datenschutzerklärung und Impressum sind eingetragen');
    } catch (e) {
      _checkRow('school', 'Angaben zur Schule', 'error', 'nicht lesbar: ' + e.message);
    }
  })());

  _checkRow('version', 'Dateiversion', 'ok', version);

  await Promise.all(jobs);
  btn.disabled = false;
  btn.textContent = 'Prüfung erneut starten';
}
