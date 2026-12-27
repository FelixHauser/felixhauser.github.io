// Page "Schule" (Verwaltung → Schule): name, address, logo and legal texts of the own school.
// (OpenSpec change `school-identity-in-database`.)
//
// Everything is in the school's row of the table `schools`. The database only lets an admin change
// the own row, and never the school number (supabase/schema.sql).
//
// What is typed here is kept in _sc.form until it is saved, also when the admin opens another
// page of the admin area in between.

const SCHOOL_EDIT_COLUMNS = SCHOOL_COLUMNS + ', privacy_text, imprint_text, retention_years, updated_at';
const SCHOOL_LOGO_SIZE    = 600;      // longest side in pixels after scaling down
const SCHOOL_LOGO_MAX     = 400000;   // letters of the stored picture, about 290 KB

// Simple fields: [column, label, hint, longest text]
const SCHOOL_FIELDS = [
  ['name',       'Name (lang)', 'Steht über den Protokollen und auf der gedruckten Karte mit den Zugangsdaten.', 120],
  ['short_name', 'Name (kurz)', 'Steht im Leihvertrag und in der Schadenmeldung. Schon unterschriebene Verträge behalten ihren Namen.', 120],
  ['authority',  'Schulträger', 'Eigentümer der iPads, zum Beispiel „Stadt Marl“. Steht in der Schadenmeldung.', 120],
];
// The legal texts: [column, title, public page]
const SCHOOL_TEXTS = [
  ['privacy_text', 'Datenschutzerklärung', 'datenschutz.html'],
  ['imprint_text', 'Impressum',            'impressum.html'],
];

// row: as stored. form: the values on the screen, or null. dirty: form has unsaved changes.
let _sc = { row: null, form: null, dirty: false };

// The stored values, also the long texts.
async function loadSchoolRow() {
  const { data, error } = await supabase.from('schools').select(SCHOOL_EDIT_COLUMNS).maybeSingle();
  if (error || !data) throw new Error(error?.message || 'Keine Schule gefunden');
  return data;
}

async function renderSchool() {
  document.getElementById('view-container').innerHTML = `
    <div class="view-header detail-header">
      <button class="btn-back" onclick="routeToHash('admin')">← Verwaltung</button>
      <h2>Schule</h2>
    </div>
    <div id="sc-body"><p class="loading-msg">Wird geladen…</p></div>`;

  let row;
  try { row = await loadSchoolRow(); } catch (e) {
    const body = document.getElementById('sc-body');
    if (body) body.innerHTML = `<p class="error-inline">Fehler beim Laden: ${escapeHtml(e.message)}</p>`;
    return;
  }
  const body = document.getElementById('sc-body');
  if (!body) return;   // the admin went to another page meanwhile
  if (!_sc.dirty) _sc = { row, form: { ...row }, dirty: false };

  const field = ([column, label, hint, max]) => `
    <div class="admin-form-group">
      <label for="sc-${column}">${label}</label>
      <input type="text" id="sc-${column}" maxlength="${max}" autocomplete="off" oninput="schoolChanged('${column}', this.value)">
      <p class="panel-hint">${hint}</p>
    </div>`;

  body.innerHTML = `
    <div class="detail-card ct-form">
      ${SCHOOL_FIELDS.map(field).join('')}
      <div class="admin-form-group">
        <label for="sc-address">Adresse</label>
        <textarea id="sc-address" rows="3" maxlength="300" placeholder="Straße und Hausnummer&#10;PLZ und Ort"
                  oninput="schoolChanged('address', this.value)"></textarea>
        <p class="panel-hint">Der Ort hinter der Postleitzahl steht in der Schaden- und der Verlustmeldung vor dem Datum.</p>
      </div>
      <div class="admin-form-group">
        <label for="sc-logo-file">Logo</label>
        <div class="sc-logo-row">
          <img id="sc-logo" class="sc-logo" alt="" hidden>
          <div id="sc-no-logo" class="sc-logo sc-no-logo">Kein eigenes Logo</div>
          <div>
            <input type="file" id="sc-logo-file" accept="image/png,image/jpeg" onchange="schoolLogoChosen(this.files[0])">
            <button class="btn-action-detail" id="sc-logo-remove" onclick="schoolChanged('logo', null)">Logo entfernen</button>
          </div>
        </div>
        <p class="panel-hint" id="sc-logo-hint"></p>
        <div id="sc-logo-error" role="alert"></div>
      </div>
      <div class="admin-form-group">
        <label for="sc-retention_years">Alte Daten aufbewahren (Jahre)</label>
        <input type="number" id="sc-retention_years" class="sc-years" min="1" max="30" step="1" oninput="schoolChanged('retention_years', this.value)">
        <p class="panel-hint">Gilt für ehemalige Schüler, ehemalige Lehrkräfte und ausgemusterte iPads. Erst nach so vielen vollen Jahren
          können sie in der Verwaltung gelöscht werden. Es wird nichts automatisch gelöscht. Bitte die Dauer mit dem Datenschutzbeauftragten abstimmen.</p>
      </div>
    </div>

    ${SCHOOL_TEXTS.map(([column, title, page]) => `
      <h3 class="section-title">${title}</h3>
      <div class="detail-card ct-form">
        <p class="panel-hint">Jeder kann diesen Text ohne Anmeldung lesen. Bitte nur den Text einsetzen, den die Schule freigegeben hat,
          und die freigegebene Fassung aufbewahren: Frühere Fassungen werden hier nicht gespeichert.<br>
          Zeichen: <code>## Überschrift</code>, <code>- Punkt</code> für eine Aufzählung, eine leere Zeile für einen neuen Absatz.</p>
        <div class="ct-columns">
          <div class="admin-form-group">
            <label for="sc-${column}">Text</label>
            <textarea id="sc-${column}" class="sc-text" spellcheck="true" lang="de" maxlength="200000"
                      oninput="schoolChanged('${column}', this.value)"></textarea>
          </div>
          <div class="admin-form-group">
            <label>Vorschau</label>
            <div id="sc-${column}-preview" class="ct-preview" tabindex="0"></div>
          </div>
        </div>
        <div class="ct-buttons">
          <button class="btn-action-detail" onclick="downloadSchoolText('${column}')">Text herunterladen</button>
          <a class="btn-action-detail sc-link" target="_blank" rel="noopener" href="${page}?schule=${Number(row.school_number)}">Öffentliche Seite ansehen</a>
        </div>
      </div>`).join('')}

    <div class="sc-save-bar">
      <div id="sc-message" role="alert"></div>
      <span class="panel-hint" id="sc-saved"></span>
      <button class="btn-action-detail" id="sc-discard" onclick="discardSchoolChanges()">Änderungen verwerfen</button>
      <button class="btn-action-detail ct-publish-btn" id="sc-save" onclick="saveSchool()">Speichern</button>
    </div>`;

  // Set here and not in the HTML, so that nothing gets lost or runs as HTML.
  for (const column of ['name', 'short_name', 'authority', 'address', 'retention_years', ...SCHOOL_TEXTS.map(t => t[0])]) {
    document.getElementById('sc-' + column).value = _sc.form[column] ?? '';
  }
  _showSchoolState();
}

// Everything that depends on the form: previews, logo, note about saving.
function _showSchoolState() {
  const { form, dirty, row } = _sc;
  if (!document.getElementById('sc-save')) return;
  for (const [column] of SCHOOL_TEXTS) {
    document.getElementById(`sc-${column}-preview`).innerHTML = form[column]?.trim()
      ? contractTextToHtml(form[column])
      : '<p>Noch kein Text. Auf der öffentlichen Seite steht der allgemeine Text der Webseite.</p>';
  }
  // Without an own logo the box stays empty: the logo of the landing page would look like a saved one.
  const logo = document.getElementById('sc-logo');
  if (form.logo) logo.src = form.logo; else logo.removeAttribute('src');
  logo.hidden = !form.logo;
  document.getElementById('sc-no-logo').hidden = !!form.logo;
  document.getElementById('sc-logo-remove').hidden = !form.logo;
  document.getElementById('sc-logo-hint').textContent = form.logo
    ? 'Erscheint nach der Anmeldung und auf der gedruckten Karte. PNG oder JPEG.'
    : 'Bis dahin erscheint überall das Logo der Anmeldeseite. PNG oder JPEG, am besten 300 Pixel oder größer.';
  document.getElementById('sc-save').disabled    = !dirty;
  document.getElementById('sc-discard').disabled = !dirty;
  document.getElementById('sc-saved').textContent = dirty
    ? 'Es gibt Änderungen, die noch nicht gespeichert sind.' : `Zuletzt geändert am ${formatDateTime(row.updated_at)}`;
}

function schoolChanged(column, value) {
  _sc.form[column] = value;
  _sc.dirty = true;
  _schoolMessage('');
  _showSchoolState();
}

function _schoolMessage(text, ok = false) {
  document.getElementById('sc-message').innerHTML = text ? `<p class="${ok ? 'ct-ok' : 'ct-warning'}">${escapeHtml(text)}</p>` : '';
}

// ── Logo ──────────────────────────────────────────────────────────

async function schoolLogoChosen(file) {
  const errorEl = document.getElementById('sc-logo-error');
  errorEl.innerHTML = '';
  if (!file) return;
  try {
    const logo = await schoolLogoFromFile(file);
    schoolChanged('logo', logo);
  } catch (e) {
    console.error('Logo:', e);
    errorEl.innerHTML = `<p class="ct-warning">${escapeHtml(e.userText || 'Dieses Bild kann nicht gelesen werden. Bitte ein anderes PNG oder JPEG wählen.')}</p>`;
  }
  document.getElementById('sc-logo-file').value = '';
}

// Draws the picture again, at most SCHOOL_LOGO_SIZE pixels long: small enough for every page, and
// without hidden data of the original file. Returns it as text (data URL).
async function schoolLogoFromFile(file) {
  if (!['image/png', 'image/jpeg'].includes(file.type)) {
    throw Object.assign(new Error(file.type), { userText: 'Bitte ein Bild als PNG oder JPEG wählen.' });
  }
  const image  = await createImageBitmap(file);
  const scale  = Math.min(1, SCHOOL_LOGO_SIZE / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement('canvas'),
    { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) });
  const c = canvas.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, 0, 0, canvas.width, canvas.height);

  const png = canvas.toDataURL('image/png');   // keeps transparent parts
  if (png.length <= SCHOOL_LOGO_MAX) return png;
  c.globalCompositeOperation = 'destination-over';   // a photo-like picture: JPEG on white
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

// ── Saving ────────────────────────────────────────────────────────

async function saveSchool() {
  const { form, row } = _sc;
  if (!form.name?.trim()) { _schoolMessage('Der lange Name darf nicht leer sein.'); return; }

  const years = Number(form.retention_years);
  if (!Number.isInteger(years) || years < 1 || years > 30) {
    _schoolMessage('Die Aufbewahrungszeit muss eine ganze Zahl von 1 bis 30 sein.');
    return;
  }

  // Only what was changed. Empty fields are stored as "nothing".
  const changes = years === row.retention_years ? {} : { retention_years: years };
  for (const column of ['name', 'short_name', 'authority', 'address', 'logo', 'privacy_text', 'imprint_text']) {
    const value = form[column]?.trim() || null;
    if (value !== row[column]) changes[column] = value;
  }
  if (!Object.keys(changes).length) { discardSchoolChanges(); return; }

  document.getElementById('sc-save').disabled = true;
  const { data, error } = await supabase.from('schools').update(changes)
    .eq('school_number', row.school_number).eq('updated_at', row.updated_at).select(SCHOOL_EDIT_COLUMNS);

  if (error || !data.length) {
    if (error) console.error('Saving the school failed:', error);
    if (!document.getElementById('sc-save')) return;
    document.getElementById('sc-save').disabled = false;
    _schoolMessage(error ? 'Nicht gespeichert: ' + error.message
      : 'Jemand anderes hat die Angaben inzwischen geändert. Ihre Änderungen sind nicht gespeichert. '
        + 'Bitte kopieren Sie Ihren Text, laden Sie die Seite neu und fügen Sie ihn wieder ein.');
    return;
  }
  _sc = { row: data[0], form: { ...data[0] }, dirty: false };
  await setSchool(data[0]);   // logo and names on this page, for example the printed card
  if (!document.getElementById('sc-save')) return;
  await renderSchool();
  _schoolMessage('Gespeichert.', true);
}

function discardSchoolChanges() {
  _sc.dirty = false;
  renderSchool();
}

function downloadSchoolText(column) {
  const title = SCHOOL_TEXTS.find(t => t[0] === column)[1];
  _downloadContractFile(new Blob([_sc.form[column] ?? ''], { type: 'text/plain;charset=utf-8' }), `${title}.txt`);
}

// Closing or reloading the browser page would lose unsaved changes, so the browser asks.
window.addEventListener('beforeunload', e => { if (_sc.dirty) e.preventDefault(); });
