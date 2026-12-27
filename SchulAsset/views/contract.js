// Page "Leihvertrag" (Verwaltung → Schule): prepare, check, preview and publish a new version.
// (OpenSpec change `manage-leihvertrag-in-app`.)
//
// The versions are rows of the table contract_versions. One row without published_at is the draft.
// Published versions are final: the database refuses every change (supabase/contract-versions.sql).
//
// What is typed here is kept in _ct.form until it is saved, also when the admin opens another
// page of the admin area in between.

const CONTRACT_COLUMNS = 'id, body_text, has_pdf, signature_pos, guardian_pos, updated_at, updated_by, published_at, published_by';
const CONTRACT_MAX_PDF = 2 * 1024 * 1024;

// The form fields the app fills (doc-generator.js) and what it writes into them.
const CONTRACT_FIELDS = [
  ['last_name',      'Nachname des Schülers / der Schülerin'],
  ['first_name',     'Vorname des Schülers / der Schülerin'],
  ['address',        'Adresse des Schülers / der Schülerin'],
  ['school_name',    'Name der Schule'],
  ['erz_last_name',  'Nachname des/der Erziehungsberechtigten'],
  ['erz_first_name', 'Vorname des/der Erziehungsberechtigten'],
  ['erz_address',    'Adresse des/der Erziehungsberechtigten'],
  ['seriual_number', 'Seriennummer des iPads (auch <code>serial_number</code> ist möglich)'],
  ['accepted_at',    'Datum der Unterschrift'],
];
// Optional fields that only mark a place on the last page.
const CONTRACT_PLACES = [
  ['signature',     'signature_pos', 'Unterschriften',  'Platz für die Unterschriften, über der Linie der Familie'],
  ['guardian_name', 'guardian_pos',  'Name der Eltern', 'Platz für den Namen des/der Erziehungsberechtigten neben dieser Linie'],
];
// Placeholders of the text with the sample data of the preview.
const CONTRACT_SAMPLE = {
  schueler:     'Muster, Mia',
  adresse:      'Musterstraße 1, 45768 Marl',
  schule:       'Musterschule',   // replaced by the own school when the page opens
  seriennummer: 'ABCD1234EFGH',
  erziehungsberechtigte: '(Ihre Angaben unter dem Vertrag)',
};

// versions: published ones, newest first · draft: the saved draft or null
// form: { id, text, pdf (Uint8Array, only if newly chosen), signature_pos, guardian_pos, check, dirty } or null
let _ct = { versions: [], draft: null, form: null };

async function renderContract() {
  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="view-header detail-header">
      <button class="btn-back" onclick="routeToHash('admin')">← Verwaltung</button>
      <h2>Leihvertrag</h2>
    </div>
    <div id="ct-body"><p class="loading-msg">Wird geladen…</p></div>`;

  try { CONTRACT_SAMPLE.schule = schoolShortName(await loadSchool()); } catch { /* the sample name stays */ }

  const { data, error } = await supabase.from('contract_versions').select(CONTRACT_COLUMNS)
    .order('published_at', { ascending: false });
  const body = document.getElementById('ct-body');
  if (!body) return;   // the admin went to another page meanwhile
  if (error) {
    body.innerHTML = `<p class="error-inline">Fehler beim Laden: ${escapeHtml(error.message)}</p>`;
    return;
  }
  _ct.versions = data.filter(v => v.published_at);
  _ct.draft    = data.find(v => !v.published_at) || null;
  if (!_ct.form?.dirty) _ct.form = _ct.draft ? _contractFormFromDraft(_ct.draft) : null;

  body.innerHTML = `
    ${_contractCurrentHtml()}
    ${_contractGuideHtml()}
    <h3 class="section-title">Neue Version</h3>
    <div id="ct-draft"></div>
    ${_contractOldHtml()}`;
  _renderContractDraft();
}

function _contractFormFromDraft(draft) {
  return { id: draft.id, text: draft.body_text, pdf: null, dirty: false, check: null,
           signature_pos: draft.signature_pos, guardian_pos: draft.guardian_pos };
}

// ── Published versions ────────────────────────────────────────────

function _contractDownloads(v) {
  return `<button class="btn-doc-download" onclick="downloadContractText('${escapeHtml(v.id)}')">↓ Text</button>
          <button class="btn-doc-download" onclick="downloadContractPdf('${escapeHtml(v.id)}')">↓ PDF</button>`;
}

function _contractCurrentHtml() {
  const v = _ct.versions[0];
  return `<h3 class="section-title">Aktuelle Version</h3>` + (v
    ? `<div class="detail-card ct-current">
         <div><strong>Version ${escapeHtml(v.id)}</strong>
           <span class="ct-muted">gilt seit ${formatDate(v.published_at)} für alle neuen Unterschriften</span></div>
         <div class="ct-buttons">${_contractDownloads(v)}</div>
       </div>`
    : `<div class="admin-modal-warn">Es ist noch keine Version veröffentlicht. Familien können den Leihvertrag nicht unterschreiben.</div>`);
}

function _contractOldHtml() {
  const old = _ct.versions.slice(1);
  if (!old.length) return '';
  return `<h3 class="section-title">Frühere Versionen</h3>
    <div class="detail-card">${old.map(v => `
      <div class="ct-current">
        <div><strong>Version ${escapeHtml(v.id)}</strong> <span class="ct-muted">veröffentlicht am ${formatDate(v.published_at)}</span></div>
        <div class="ct-buttons">${_contractDownloads(v)}</div>
      </div>`).join('')}</div>`;
}

function downloadContractText(id) {
  const v = _ct.versions.find(x => x.id === id);
  if (v) _downloadContractFile(new Blob([v.body_text], { type: 'text/plain;charset=utf-8' }), `Leihvertrag_${id}.txt`);
}

async function downloadContractPdf(id) {
  try {
    _downloadPdf((await loadContractFile(id)).pdf, `Leihvertrag_${id}.pdf`);
  } catch (e) { alert(e.message); }
}

function _downloadContractFile(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ── Instructions ──────────────────────────────────────────────────

function _contractGuideHtml() {
  const row = ([name, meaning]) => `<tr><td><code>${name}</code></td><td>${meaning}</td></tr>`;
  return `
    <details class="ct-guide">
      <summary>Anleitung: So entsteht eine neue Version</summary>
      <ol>
        <li><strong>PDF vorbereiten.</strong> Am einfachsten laden Sie oben das aktuelle PDF herunter und sehen sich an, wie die
          Formularfelder heißen. Das neue PDF braucht Textfelder mit genau denselben Namen (Tabelle unten). Höchstens 2 MB, ohne Passwortschutz.</li>
        <li><strong>„Neue Version vorbereiten“</strong> anklicken und einen Namen eingeben, zum Beispiel <code>2.2_2027</code>.</li>
        <li><strong>PDF auswählen.</strong> Die App prüft sofort, ob alle Felder da sind.</li>
        <li><strong>Text anpassen.</strong> Diesen Text lesen die Familien am Bildschirm. Er muss dasselbe sagen wie das PDF.</li>
        <li><strong>Vorschau ansehen,</strong> vor allem die Unterschrift auf der letzten Seite.</li>
        <li><strong>Veröffentlichen.</strong> Ab dann gilt die Version für neue Unterschriften. Sie kann danach nicht mehr geändert werden.
          Wer schon unterschrieben hat, behält seine Version.</li>
      </ol>
      <h4>Formularfelder im PDF</h4>
      <table class="ct-table"><thead><tr><th>Name des Feldes</th><th>Das schreibt die App hinein</th></tr></thead>
        <tbody>${CONTRACT_FIELDS.map(row).join('')}</tbody></table>
      <p>Ein Feld darf an mehreren Stellen stehen. Weitere Felder sind erlaubt und behalten ihren Inhalt.</p>
      <h4>Zwei Felder, die nur nötig sind, wenn sich die letzte Seite ändert</h4>
      <table class="ct-table"><tbody>${CONTRACT_PLACES.map(p => row([p[0], p[3]])).join('')}</tbody></table>
      <p>Sie müssen auf der letzten Seite stehen und sind im fertigen Vertrag nicht zu sehen.
        Ohne sie gelten die Stellen der vorherigen Version.</p>
      <h4>Zeichen im Text</h4>
      <table class="ct-table"><tbody>
        ${[['# Titel', 'große Überschrift'], ['## 1. Abschnitt', 'Überschrift eines Abschnitts'], ['- Punkt', 'Aufzählung'],
           ['(1) Absatz', 'nummerierter Absatz'], ['leere Zeile', 'neuer Absatz']].map(row).join('')}
        ${Object.entries({ schueler: 'Nachname, Vorname', adresse: 'Adresse des Schülers / der Schülerin', schule: 'Name der Schule',
           seriennummer: 'Seriennummer des iPads', erziehungsberechtigte: 'Hinweis auf die Angaben unter dem Vertrag' })
           .map(([k, v]) => row([`{${k}}`, v])).join('')}
      </tbody></table>
    </details>`;
}

// ── Draft ─────────────────────────────────────────────────────────

function startContractDraft() {
  _ct.form = { id: '', text: _ct.versions[0]?.body_text || '', pdf: null, signature_pos: null, guardian_pos: null, check: null, dirty: true };
  _renderContractDraft();
  document.getElementById('ct-id').focus();
}

function _renderContractDraft() {
  const el = document.getElementById('ct-draft'), f = _ct.form;
  if (!f) {
    el.innerHTML = `<button class="btn-action-detail" onclick="startContractDraft()">Neue Version vorbereiten</button>`;
    return;
  }
  el.innerHTML = `
    <div class="detail-card ct-form">
      <div class="admin-form-group">
        <label for="ct-id">Name der Version</label>
        <input type="text" id="ct-id" value="${escapeHtml(f.id)}" maxlength="40" placeholder="z. B. 2.2_2027" autocomplete="off"
               onchange="contractIdChanged(this.value)">
        <p class="panel-hint">Buchstaben, Zahlen, Punkt, Strich und Unterstrich. Der Name muss im Text vorkommen.</p>
      </div>
      <div class="admin-form-group">
        <label for="ct-pdf">PDF mit Formularfeldern</label>
        <input type="file" id="ct-pdf" accept="application/pdf,.pdf" onchange="contractPdfChosen(this.files[0])">
        <div id="ct-pdf-check"></div>
      </div>
      <div class="ct-columns">
        <div class="admin-form-group">
          <label for="ct-text">Text für die Familien</label>
          <textarea id="ct-text" spellcheck="true" lang="de" oninput="contractTextChanged(this.value)"></textarea>
        </div>
        <div class="admin-form-group">
          <label>So sehen ihn die Familien (Beispieldaten)</label>
          <div id="ct-preview" class="ct-preview" tabindex="0"></div>
        </div>
      </div>
      <div id="ct-warnings"></div>
      <div id="ct-message" role="alert"></div>
      <div class="ct-buttons">
        <button class="btn-action-detail" id="ct-save" onclick="saveContractDraft()">Entwurf speichern</button>
        <button class="btn-action-detail" id="ct-pdf-preview" onclick="previewContractPdf()">PDF-Vorschau öffnen</button>
        <button class="btn-action-detail ct-danger" id="ct-discard" onclick="discardContractDraft()">Entwurf verwerfen</button>
      </div>
      <p class="panel-hint" id="ct-saved"></p>
      <div class="ct-publish">
        <label><input type="checkbox" id="ct-same"> Ich habe Text und PDF verglichen, sie sagen dasselbe. Die PDF-Vorschau ist in Ordnung.</label>
        <button class="btn-action-detail ct-publish-btn" id="ct-publish" onclick="publishContract()">Veröffentlichen</button>
      </div>
    </div>`;
  document.getElementById('ct-text').value = f.text;   // set here, so that nothing is lost by HTML parsing
  _showContractState();
}

// Everything that depends on the form: preview, warnings, state of the PDF, note about saving.
function _showContractState() {
  const f = _ct.form;
  if (!f || !document.getElementById('ct-preview')) return;
  document.getElementById('ct-preview').innerHTML = contractTextToHtml(f.text, CONTRACT_SAMPLE);
  document.getElementById('ct-warnings').innerHTML = _contractWarnings(f)
    .map(w => `<p class="ct-warning">${escapeHtml(w)}</p>`).join('');
  document.getElementById('ct-pdf-check').innerHTML = _contractPdfHtml(f);
  document.getElementById('ct-saved').textContent = f.dirty ? 'Es gibt Änderungen, die noch nicht gespeichert sind.'
    : `Gespeichert am ${formatDateTime(_ct.draft.updated_at)} von ${_ct.draft.updated_by}. Familien sehen den Entwurf nicht.`;
}

// Things that look wrong in the text. They do not stop anybody from saving.
function _contractWarnings({ id, text }) {
  const used = t => new Set([...t.matchAll(/\{([^{}\n]*)\}/g)].map(m => m[1]));
  const now = used(text), before = used(_ct.versions[0]?.body_text || '');
  const out = [...now].filter(p => !Object.hasOwn(CONTRACT_SAMPLE, p)).map(p => `Der Platzhalter {${p}} ist unbekannt und bleibt so stehen.`);
  for (const p of before) if (!now.has(p)) out.push(`Der Platzhalter {${p}} aus der aktuellen Version fehlt im Text.`);
  if (id && !text.includes(id)) out.push(`Der Name der Version „${id}“ kommt im Text nicht vor.`);
  return out;
}

function _contractPdfHtml(f) {
  if (f.check) {
    const { errors, fields, inherited } = f.check;
    return `
      ${errors.map(e => `<p class="ct-warning">${escapeHtml(e)}</p>`).join('')}
      ${fields.length ? `<ul class="ct-fields">${fields.map(([name, ok]) =>
        `<li class="${ok ? '' : 'ct-missing'}">${ok ? '✓' : '✗'} <code>${name}</code>${ok ? '' : ' fehlt'}</li>`).join('')}</ul>` : ''}
      ${errors.length ? '<p class="panel-hint">Dieses PDF wurde nicht übernommen.</p>' : '<p class="panel-hint">Alle Felder sind vorhanden.</p>'}
      ${errors.length || !inherited.length ? '' : `<p class="panel-hint"><strong>${inherited.join(' und ')}:</strong> Position von Version
        ${escapeHtml(_ct.versions[0].id)} übernommen. Bitte in der Vorschau prüfen.</p>`}`;
  }
  return _contractHasPdf(f) ? '<p class="panel-hint">✓ Ein PDF ist gespeichert. Sie können ein anderes auswählen.</p>'
                            : '<p class="panel-hint">Noch kein PDF ausgewählt.</p>';
}

function _contractHasPdf(f) { return !!(f.pdf || _ct.draft?.has_pdf); }

function _contractMessage(text, ok = false) {
  const el = document.getElementById('ct-message');
  if (el) el.innerHTML = text ? `<p class="${ok ? 'ct-ok' : 'ct-warning'}">${escapeHtml(text)}</p>` : '';
}

function contractIdChanged(value) {
  const f = _ct.form, id = value.trim(), before = f.id || _ct.versions[0]?.id;
  // The text names its version. Replace the old name, so that this is not forgotten.
  if (id && before && id !== before && !f.text.includes(id)) {
    f.text = f.text.replaceAll(before, id);
    document.getElementById('ct-text').value = f.text;
  }
  f.id = id;
  f.dirty = true;
  _showContractState();
}

function contractTextChanged(value) {
  _ct.form.text  = value;
  _ct.form.dirty = true;
  _showContractState();
}

async function contractPdfChosen(file) {
  const f = _ct.form;
  if (!file) return;
  const check = await checkContractPdf(file, _ct.versions[0]);
  if (_ct.form !== f) return;
  f.check = check;
  if (!check.errors.length) {
    Object.assign(f, { pdf: check.pdf, signature_pos: check.signature_pos, guardian_pos: check.guardian_pos, dirty: true });
  } else {
    const input = document.getElementById('ct-pdf');
    if (input) input.value = '';
  }
  _showContractState();
}

// Can this file be used as the contract? previous = the current version (for the places) or undefined.
// Returns { errors, fields: [[name, found]], pdf, signature_pos, guardian_pos, inherited }.
async function checkContractPdf(file, previous) {
  const result = { errors: [], fields: [], inherited: [] };
  const fail = text => { result.errors.push(text); return result; };
  if (file.size > CONTRACT_MAX_PDF) return fail(`Die Datei ist zu groß (${(file.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB). Höchstens 2 MB sind möglich.`);

  const pdf = new Uint8Array(await file.arrayBuffer());
  let doc, form;
  try {
    if (!new TextDecoder('latin1').decode(pdf.subarray(0, 1024)).includes('%PDF-')) return fail('Die Datei ist kein PDF.');
    doc  = await window.PDFLib.PDFDocument.load(pdf);
    form = doc.getForm();
  } catch (e) {
    console.error('PDF check:', e);
    return fail(/encrypted/i.test(e.message) ? 'Das PDF ist geschützt. Bitte ohne Passwort und ohne Schutz speichern.'
                                             : 'Das PDF kann nicht gelesen werden. Bitte neu speichern oder ein anderes Programm verwenden.');
  }

  const isText = name => form.getFieldMaybe(name) instanceof window.PDFLib.PDFTextField;
  if (!form.getFields().length) return fail('Das PDF hat keine Formularfelder. Ein eingescannter oder nur gedruckter Vertrag reicht nicht.');
  result.fields = CONTRACT_FIELDS.map(([name]) => [name, isText(name) || (name === 'seriual_number' && isText('serial_number'))]);
  const missing = result.fields.filter(([, ok]) => !ok).map(([name]) => name);
  if (missing.length) fail(`Diese Textfelder fehlen: ${missing.join(', ')}.`);
  for (const [name] of [...CONTRACT_FIELDS, ['serial_number']]) {
    if (isText(name) && form.getTextField(name).getMaxLength() !== undefined) {
      fail(`Das Feld ${name} hat eine Höchstlänge. Lange Namen passen dann nicht. Bitte die Begrenzung entfernen.`);
    }
  }

  // Places: from the fields on the last page, otherwise from the previous version.
  const onLastPage = doc.getPages().at(-1).node.Annots();
  for (const [name, column, label] of CONTRACT_PLACES) {
    const field = form.getFieldMaybe(name);
    if (!field) {
      result[column] = previous?.[column] ?? null;
      if (previous?.[column]) result.inherited.push(label);
      else fail(`Das Feld ${name} fehlt. Bei der ersten Version ist es nötig.`);
      continue;
    }
    const widget = field.acroField.getWidgets().find(w =>
      Array.from({ length: onLastPage?.size() ?? 0 }, (_, i) => onLastPage.lookup(i)).includes(w.dict));
    if (!widget) { fail(`Das Feld ${name} muss auf der letzten Seite stehen.`); continue; }
    const { x, y, width, height } = widget.getRectangle();
    const round = n => Math.round(n * 10) / 10;
    // The name is one line of 9 points: put it in the middle of the field's height.
    result[column] = column === 'guardian_pos'
      ? { x: round(x), y: round(y + Math.max(0, (height - 6.5) / 2)), width: round(width) }
      : { x: round(x), y: round(y), width: round(width), height: round(height) };
  }
  result.pdf = pdf;
  return result;
}

// ── Saving and publishing ─────────────────────────────────────────

function _contractBusy(on) {
  for (const id of ['ct-save', 'ct-pdf-preview', 'ct-discard', 'ct-publish', 'ct-id', 'ct-text', 'ct-pdf']) {
    const el = document.getElementById(id);
    if (el) el.disabled = on;
  }
}

function _bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const CONTRACT_CONFLICT = 'Jemand anderes hat den Entwurf inzwischen geändert. Ihre Änderungen sind nicht gespeichert. '
  + 'Bitte kopieren Sie Ihren Text, laden Sie die Seite neu und fügen Sie ihn wieder ein.';

// Saves the draft. Returns true if everything on the screen is stored.
async function saveContractDraft() {
  const f = _ct.form;
  _contractMessage('');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(f.id)) {
    _contractMessage('Bitte einen Namen für die Version eingeben (Buchstaben, Zahlen, Punkt, Strich, Unterstrich).');
    return false;
  }
  if (_ct.versions.some(v => v.id.toLowerCase() === f.id.toLowerCase())) {
    _contractMessage(`Version ${f.id} gibt es schon. Bitte einen anderen Namen wählen.`);
    return false;
  }
  if (!f.text.trim()) { _contractMessage('Der Text ist leer.'); return false; }
  if (!f.dirty) return true;

  const row = { id: f.id, body_text: f.text, signature_pos: f.signature_pos, guardian_pos: f.guardian_pos };
  if (f.pdf) row.pdf_base64 = _bytesToBase64(f.pdf);

  _contractBusy(true);
  const table = supabase.from('contract_versions');
  const { data, error } = _ct.draft
    ? await table.update(row).eq('id', _ct.draft.id).eq('updated_at', _ct.draft.updated_at).select(CONTRACT_COLUMNS)
    : await table.insert(row).select(CONTRACT_COLUMNS);
  _contractBusy(false);

  if (error?.code === '23505' || (!error && !data.length)) { _contractMessage(CONTRACT_CONFLICT); return false; }
  if (error) { _contractMessage('Nicht gespeichert: ' + error.message); return false; }
  _ct.draft = data[0];
  Object.assign(f, { dirty: false });
  _showContractState();
  _contractMessage('Entwurf gespeichert.', true);
  return true;
}

async function discardContractDraft() {
  if (!confirm('Entwurf verwerfen? Name, Text und PDF des Entwurfs werden gelöscht.')) return;
  if (_ct.draft) {
    _contractBusy(true);
    const { data, error } = await supabase.from('contract_versions').delete()
      .eq('id', _ct.draft.id).eq('updated_at', _ct.draft.updated_at).select('id');
    _contractBusy(false);
    if (error)        { _contractMessage('Nicht gelöscht: ' + error.message); return; }
    if (!data.length) { _contractMessage(CONTRACT_CONFLICT); return; }
  }
  _ct.form = null;
  renderContract();
}

async function publishContract() {
  const f = _ct.form;
  _contractMessage('');
  const missing = [
    !_contractHasPdf(f) && 'Es fehlt noch das PDF.',
    f.id && !f.text.includes(f.id) && `Der Name der Version „${f.id}“ muss im Text vorkommen.`,
    !document.getElementById('ct-same').checked && 'Bitte bestätigen Sie, dass Text und PDF dasselbe sagen.',
  ].filter(Boolean);
  if (missing.length) { _contractMessage(missing.join(' ')); return; }
  if (!await saveContractDraft()) return;
  if (!confirm(`Version ${f.id} veröffentlichen?\n\nAb sofort unterschreiben Familien diese Version. Sie kann danach nicht mehr geändert oder gelöscht werden.`)) return;

  _contractBusy(true);
  const { data, error } = await supabase.from('contract_versions').update({ published_at: new Date().toISOString() })
    .eq('id', _ct.draft.id).eq('updated_at', _ct.draft.updated_at).select('id');
  _contractBusy(false);
  if (error)        { _contractMessage('Nicht veröffentlicht: ' + error.message); return; }
  if (!data.length) { _contractMessage(CONTRACT_CONFLICT); return; }
  _ct.form = null;
  await renderContract();
  alert(`Version ${f.id} ist veröffentlicht und gilt ab sofort für neue Unterschriften.`);
}

// ── PDF preview ───────────────────────────────────────────────────

// Opens the PDF filled with sample data. The tab is opened at once: after the work it would be blocked.
async function previewContractPdf() {
  const f = _ct.form;
  _contractMessage('');
  if (!_contractHasPdf(f)) { _contractMessage('Bitte zuerst ein PDF auswählen.'); return; }
  const tab = window.open('', '_blank');
  try {
    let pdf = f.pdf;
    if (!pdf) {
      const { data, error } = await supabase.from('contract_versions').select('pdf_base64').eq('id', _ct.draft.id).single();
      if (error) throw error;
      pdf = base64ToBytes(data.pdf_base64);
    }
    const bytes = await makeLeihvertragPdf(
      { pdf, signature: f.signature_pos, guardianName: f.guardian_pos },
      { accepted_at: new Date().toISOString(), erz_first_name: 'Erika', erz_last_name: 'Muster', erz_address: CONTRACT_SAMPLE.adresse,
        signature_url: _sampleSignature() },
      CONTRACT_SAMPLE.seriennummer,
      { first_name: 'Mia', last_name: 'Muster', address: CONTRACT_SAMPLE.adresse });
    if (tab) tab.location.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    else _downloadPdf(bytes, `Vorschau_Leihvertrag_${f.id || 'neu'}.pdf`);
  } catch (e) {
    tab?.close();
    console.error('Contract preview:', e);
    _contractMessage('Die Vorschau konnte nicht erstellt werden: ' + (e.message || e));
  }
}

// Two scribbles in the shape of the real signature field: pupil on the left, parent on the right.
function _sampleSignature() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 900, height: 300 });
  const c = canvas.getContext('2d');
  c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = '#1a2b5c';
  for (const x of [60, 510]) {
    c.beginPath(); c.moveTo(x, 200);
    c.bezierCurveTo(x + 60, 20, x + 100, 300, x + 150, 130);
    c.bezierCurveTo(x + 190, 40, x + 210, 280, x + 330, 120);
    c.stroke();
  }
  return canvas.toDataURL('image/png');
}

// Closing or reloading the browser page would lose unsaved changes, so the browser asks.
window.addEventListener('beforeunload', e => { if (_ct.form?.dirty) e.preventDefault(); });
