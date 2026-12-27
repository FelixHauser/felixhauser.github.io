// Page "Daten ehemaliger Schüler" (OpenSpec change `delete-former-pupils`): backup and deletion of pupils
// who left the school longer ago than the period set on the page "Schule".
//
// The database function delete_former_pupils() checks everything again. What it cannot know is whether
// the backup was saved; so the deletion is unlocked only after the download and a confirmation, and
// only for exactly the pupils in this backup.

const FORMER_MAX   = 100;   // pupils per run, the same limit as in delete_former_pupils()
const FORMER_CHUNK = 25;    // pupils per request

// What belongs to a pupil: [table, name in the backup, column with the date]
const PUPIL_DOCUMENTS = [
  ['terms_acceptance',   'Leihvertrag',       'accepted_at'],
  ['uebergabeprotokoll', 'Übergabeprotokoll', 'created_at'],
  ['rueckgabeprotokoll', 'Rückgabeprotokoll', 'created_at'],
  ['schadenmeldung',     'Schadenmeldung',    'filed_at'],
  ['verlustmeldung',     'Verlustmeldung',    'filed_at'],
];

// pupils: the list. backup: { key, pupils, documents, records } of the last download, or null.
let _former = { years: 5, pupils: [], backup: null, busy: false };

// Who left on this day or earlier may be deleted (yyyy-mm-dd).
function formerCutoff(years, today = todayIso()) {
  const day = `${String(Number(today.slice(0, 4)) - years).padStart(4, '0')}${today.slice(4)}`;
  return day.endsWith('-02-29') ? day.slice(0, 8) + '28' : day;   // that year may have no 29 February
}

async function renderFormerPupils(message = '') {
  document.getElementById('view-container').innerHTML = `
    <div class="view-header detail-header">
      <button class="btn-back" onclick="routeToHash('admin')">← Verwaltung</button>
      <h2>Daten ehemaliger Schüler</h2>
    </div>
    <div id="fp-body"><p class="loading-msg">Wird geladen…</p></div>`;
  const body = document.getElementById('fp-body');

  try {
    const { data: school, error: schoolError } = await supabase.from('schools').select('retention_years').single();
    if (schoolError) throw schoolError;
    const { data, error } = await fetchAllRows(() => supabase.from('pupils')
      .select('id, first_name, last_name, address, inactive_since, created_at')
      .eq('is_active', false).lte('inactive_since', formerCutoff(school.retention_years))
      .order('inactive_since').order('last_name').order('first_name').order('id'));
    if (error) throw error;
    _former = { years: school.retention_years, pupils: data, backup: null, busy: false };
  } catch (e) {
    body.innerHTML = `<p class="error-inline">Fehler beim Laden: ${escapeHtml(e.message || String(e))}</p>`;
    return;
  }

  const { years, pupils } = _former;
  const period = years === 1 ? '1 Jahr' : `${years} Jahre`;
  body.innerHTML = `
    ${message ? `<div class="admin-modal-ok fp-block">${escapeHtml(message)}</div>` : ''}
    <p class="panel-hint fp-block">Hier stehen nur Schüler, die seit mindestens <strong>${period}</strong> nicht mehr an der Schule sind.
      Die Aufbewahrungszeit steht unter <a href="#school">Angaben zur Schule</a>. Es wird nichts automatisch gelöscht.</p>
    ${pupils.length ? _formerListHtml(pupils) : '<p class="empty-msg">Zurzeit gibt es keine Schüler, deren Daten gelöscht werden können.</p>'}`;
  if (pupils.length) formerSelectionChanged();
}

function _formerListHtml(pupils) {
  return `
    <label class="fp-all"><input type="checkbox" id="fp-all" onchange="selectAllFormer(this.checked)">
      ${pupils.length > FORMER_MAX ? `Die ersten ${FORMER_MAX} auswählen (höchstens ${FORMER_MAX} auf einmal)` : 'Alle auswählen'}</label>
    <div class="lr-print-rows fp-rows">
      ${pupils.map(p => `
        <label>
          <input type="checkbox" name="fp" value="${escapeHtml(p.id)}" onchange="formerSelectionChanged()">
          <span>${escapeHtml(p.last_name)}, ${escapeHtml(p.first_name)}</span>
          <span class="lr-print-date">nicht mehr an der Schule seit ${formatDate(p.inactive_since)}</span>
        </label>`).join('')}
    </div>

    <h3 class="section-title">1. Backup</h3>
    <p class="panel-hint fp-block">Eine ZIP-Datei mit einem PDF pro Schüler (Daten, Verlauf, Verträge, Protokolle, Meldungen)
      und einer Liste als CSV. Sie enthält personenbezogene Daten: Bitte sicher speichern.</p>
    <button class="btn-primary" id="fp-backup" onclick="downloadFormerBackup()"></button>
    <p class="panel-hint" id="fp-backup-info" role="status"></p>
    <div id="fp-error" class="admin-modal-error fp-block" role="alert" hidden></div>

    <h3 class="section-title">2. Löschen</h3>
    <label class="fp-all"><input type="checkbox" id="fp-saved" onchange="_showFormerState()">
      Ich habe das Backup geöffnet, geprüft und sicher gespeichert.</label>
    <button class="btn-primary fp-delete" id="fp-delete" onclick="openDeleteFormer()">Ausgewählte Schüler löschen…</button>
    <p class="panel-hint fp-block">Gelöscht werden die Schüler und alle ihre Dokumente. Der Verlauf der iPads bleibt erhalten;
      dort steht dann „gelöschte Person“ statt des Namens, und die Notizen dieser Einträge werden geleert.</p>`;
}

// ── Selection ─────────────────────────────────────────────────────

const _formerIds = () => [...document.querySelectorAll('input[name="fp"]:checked')].map(el => el.value);

function selectAllFormer(on) {
  document.querySelectorAll('input[name="fp"]').forEach((el, i) => { el.checked = on && i < FORMER_MAX; });
  formerSelectionChanged();
}

// Another selection needs another backup.
function formerSelectionChanged() {
  if (_former.backup && _former.backup.key !== _formerIds().join()) _former.backup = null;
  if (!_former.backup) document.getElementById('fp-saved').checked = false;
  _formerError('');
  _showFormerState();
}

function _showFormerState() {
  const button = document.getElementById('fp-backup');
  if (!button) return;   // the admin went to another page meanwhile
  const { busy, backup } = _former;
  const count = _formerIds().length;
  const saved = document.getElementById('fp-saved');

  document.querySelectorAll('input[name="fp"], #fp-all').forEach(el => { el.disabled = busy; });
  document.getElementById('fp-all').checked = count > 0 && count === Math.min(FORMER_MAX, _former.pupils.length);
  button.disabled = busy || !count || count > FORMER_MAX;
  if (!busy) button.textContent = count > FORMER_MAX ? `Höchstens ${FORMER_MAX} Schüler auf einmal`
    : `↓ Backup herunterladen (${count} Schüler)`;
  saved.disabled = busy || !backup;
  document.getElementById('fp-delete').disabled = busy || !backup || !saved.checked;
  document.getElementById('fp-backup-info').textContent = backup
    ? `${backup.file} · ${backup.pupils} Schüler · ${backup.documents} Dokumente` : '';
}

function _formerError(text) {
  const el = document.getElementById('fp-error');
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

// ── Backup ────────────────────────────────────────────────────────

async function downloadFormerBackup() {
  const ids    = _formerIds();
  const pupils = _former.pupils.filter(p => ids.includes(p.id));
  const view   = document.getElementById('fp-body');
  const button = document.getElementById('fp-backup');
  _former.backup = null;
  _former.busy   = true;
  document.getElementById('fp-saved').checked = false;
  _formerError('');
  _showFormerState();

  let pupil = null;   // named in the message if the document of a pupil cannot be made
  try {
    button.textContent = 'Daten werden geladen…';
    const records = await _loadFormerRecords(ids);
    const files = [], list = [], names = new Set();
    let documents = 0, history = 0;

    for (pupil of pupils) {
      if (!view.isConnected) return;   // the admin went to another page: stop
      button.textContent = `Backup wird erstellt… ${files.length + 1} von ${pupils.length}`;
      const own  = records.get(pupil.id);
      const name = _backupFileName(pupil, names);
      files.push({ name, data: await makePupilBackupPdf(pupil, own) });
      documents += own.documents.length;
      history   += own.history.length;
      list.push({ ...pupil, file: name, documents: own.documents.length, history_entries: own.history.length });
      await new Promise(resolve => setTimeout(resolve));   // lets the page show the progress
    }
    pupil = null;
    const csv = buildCsv(['last_name', 'first_name', 'address', 'inactive_since', 'documents', 'history_entries', 'file'], list);
    files.push({ name: 'schueler.csv', data: new TextEncoder().encode('\uFEFF' + csv) });

    if (!view.isConnected) return;
    const file = `SchulAsset-Backup-${todayIso()}.zip`;
    _downloadContractFile(makeZip(files), file);
    _former.backup = { key: ids.join(), ids, file, pupils: pupils.length, documents, records: documents + history };
  } catch (e) {
    console.error('Backup not created:', e);
    _formerError(`Es wurde kein Backup erstellt, und es kann nichts gelöscht werden.${
      pupil ? ` Problem bei: ${pupil.last_name}, ${pupil.first_name}.` : ''} (${e.message || e})`);
  } finally {
    if (view.isConnected) {
      _former.busy = false;
      _showFormerState();
    }
  }
}

// Everything linked to these pupils: Map of pupil id → { documents: [{ kind, date, row, serial }], history: [row] }
async function _loadFormerRecords(ids) {
  const records = new Map(ids.map(id => [id, { documents: [], history: [] }]));
  const load = async (table, part) => {
    const { data, error } = await fetchAllRows(() => supabase.from(table)
      .select('*, ipad:ipad_id (serial_number)').in('pupil_id', part).order('id'));
    if (error) throw error;
    return data;
  };
  for (let i = 0; i < ids.length; i += FORMER_CHUNK) {
    const part = ids.slice(i, i + FORMER_CHUNK);
    const [history, ...tables] = await Promise.all(
      [load('ipad_history', part), ...PUPIL_DOCUMENTS.map(([table]) => load(table, part))]);
    history.forEach(row => records.get(row.pupil_id).history.push(row));
    tables.forEach((rows, t) => rows.forEach(row => records.get(row.pupil_id).documents.push({
      kind: PUPIL_DOCUMENTS[t][1], date: row[PUPIL_DOCUMENTS[t][2]], row, serial: row.serial_number || row.ipad?.serial_number || '',
    })));
  }
  for (const own of records.values()) {
    own.documents.sort((a, b) => new Date(a.date) - new Date(b.date));
    own.history.sort((a, b) => new Date(a.changed_at) - new Date(b.changed_at));
  }
  return records;
}

// For example Mueller_Max_2027-07-31.pdf: only letters that every computer accepts, and never twice.
function _backupFileName(pupil, used) {
  const plain = text => text.normalize('NFC')
    .replace(/[äöüÄÖÜßæÆøØıłŁđĐ]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss',
      æ: 'ae', Æ: 'Ae', ø: 'o', Ø: 'O', ı: 'i', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D' })[c])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const base = [pupil.last_name, pupil.first_name].map(plain).filter(Boolean).join('_') || 'Name';
  let name = `${base}_${pupil.inactive_since}`;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base}_${pupil.inactive_since}_${i}`;
  used.add(name.toLowerCase());
  return name + '.pdf';
}

// ── The PDF of one pupil ──────────────────────────────────────────
// First the data, the list of documents and the history, then the documents themselves.
// Throws if a single part cannot be made.

async function makePupilBackupPdf(pupil, { documents, history }) {
  for (const { row } of documents) if (row.signature_url) await _checkPicture(row.signature_url);

  const doc = await _createPdf();
  _drawPupilOverview(doc, pupil, documents, history);

  // Protocols and loss reports are drawn into the same file …
  const separate = [];
  for (const { kind, row, serial } of documents) {
    if (kind === 'Leihvertrag') {
      separate.push(await makeLeihvertragPdf(await loadContractFile(row.terms_version), row, serial,
        row.pupil_last_name ? { first_name: row.pupil_first_name, last_name: row.pupil_last_name, address: row.pupil_address } : pupil));
    } else if (kind === 'Schadenmeldung') {
      separate.push(await makeSchadenmeldungPdf(reportPdfData(row, serial)));
    } else {
      doc.addPage();
      if (kind === 'Übergabeprotokoll')      _drawUebergabeprotokoll(doc, row);
      else if (kind === 'Rückgabeprotokoll') _drawRueckgabeprotokoll(doc, row);
      else                                   _drawVerlustmeldung(doc, reportPdfData(row, serial));
    }
  }

  // … contracts and damage reports have their own templates and are added at the end.
  const bytes = doc.output('arraybuffer');
  if (!separate.length) return new Uint8Array(bytes);
  const all = await window.PDFLib.PDFDocument.load(bytes);
  for (const part of separate) {
    const source = await window.PDFLib.PDFDocument.load(part);
    (await all.copyPages(source, source.getPageIndices())).forEach(page => all.addPage(page));
  }
  return all.save();
}

// A document without its signature would be a gap that nobody notices.
async function _checkPicture(dataUrl) {
  try {
    (await createImageBitmap(await (await fetch(dataUrl)).blob())).close();
  } catch { throw new Error('Eine Unterschrift kann nicht gelesen werden'); }
}

function _drawPupilOverview(doc, pupil, documents, history) {
  const clean = value => _pdfText(String(value ?? ''), doc.hasLetter);
  let y = _drawHeader(doc, 'Datensicherung');
  const room = height => { if (y + height > 280) { doc.addPage(); y = 20; } };

  // A dark line and, below it, grey lines. Long texts continue on the next page.
  const entry = (title, details) => {
    const lines = [[title, 'bold', 40], ...details.filter(Boolean).map(text => [text, 'normal', 90])]
      .flatMap(([text, style, grey]) => {
        doc.setFont('LiberationSans', style);
        doc.setFontSize(9);
        return doc.splitTextToSize(clean(text), 170).map(line => [line, style, grey]);
      });
    room(Math.min(lines.length, 4) * 4.3);
    for (const [line, style, grey] of lines) {
      room(4.3);
      doc.setFont('LiberationSans', style);
      doc.setFontSize(9);
      doc.setTextColor(grey, grey, grey);
      doc.text(line, 20, y);
      y += 4.3;
    }
    y += 2.2;
  };

  y = _section(doc, 'Schüler / Schülerin', y);
  y = _field(doc, 'Name, Vorname', clean(`${pupil.last_name}, ${pupil.first_name}`), 20, y);
  y = _field(doc, 'Adresse', clean(pupil.address), 20, y);
  y = _field(doc, 'In SchulAsset angelegt am', _d(pupil.created_at), 20, y);
  y = _field(doc, 'Nicht mehr an der Schule seit', _d(pupil.inactive_since), 20, y);
  y = _field(doc, 'Datensicherung erstellt am', _dt(new Date().toISOString()), 20, y);

  y += 2;
  y = _section(doc, `Dokumente (${documents.length})`, y);
  for (const { kind, date, row, serial } of documents) {
    entry(`${_dt(date)}  ·  ${kind}  ·  iPad ${serial}`, [
      kind === 'Leihvertrag' && `Version ${row.terms_version}`,
      row.damage_type && `Art des Schadens: ${DAMAGE_LABELS[row.damage_type] ?? row.damage_type}`,
      row.filed_by && `Gemeldet von: ${row.filed_by}`,
      row.accepted_by && `Unterschrieben von: ${row.accepted_by} am ${_dt(row.accepted_at)}`,
      kind.endsWith('protokoll') && !row.accepted_at && 'Nicht unterschrieben',
      row.invalidated_at && `Beendet am ${_dt(row.invalidated_at)}`,
      row.resolved_at && `Erledigt am ${_dt(row.resolved_at)}`,
      row.missing_resolved_at && `Fehlendes Zubehör nachgereicht am ${_dt(row.missing_resolved_at)} (${row.missing_resolved_by ?? ''})`,
    ]);
  }

  y += 2;
  room(20);
  y = _section(doc, `Verlauf (${history.length})`, y);
  for (const h of history) {
    entry(`${_dt(h.changed_at)}  ·  ${EVENT_LABELS[h.event_type] ?? h.event_type}  ·  iPad ${h.ipad?.serial_number ?? ''}`, [
      `Status: ${STATUS_CONFIG[h.status]?.label ?? h.status}  ·  Eingetragen von: ${h.changed_by}`,
      h.assigned_to && `Zugewiesen an: ${h.assigned_to}`,
      h.notes,
    ]);
  }
}

// ── Deletion ──────────────────────────────────────────────────────

function openDeleteFormer() {
  const { backup } = _former;
  if (!backup) return;
  _openModal('Endgültig löschen', `
    <p class="admin-modal-warn">
      <strong>${backup.pupils} Schüler</strong> und <strong>${backup.documents} Dokumente</strong> werden gelöscht.<br>
      Das kann nicht rückgängig gemacht werden. Danach gibt es die Daten nur noch im Backup.
    </p>`, 'Endgültig löschen', submitDeleteFormer);
}

async function submitDeleteFormer() {
  const { backup } = _former;
  _setBusy(true, 'Endgültig löschen');
  const { data, error } = await supabase.rpc('delete_former_pupils', { p_pupils: backup.ids, p_records: backup.records });
  if (error) {
    console.error('Deletion failed:', error);
    _setBusy(false, 'Endgültig löschen');
    _modalError(error.code === '55000'
      ? 'Es wurde nichts gelöscht: Seit dem Backup hat sich etwas geändert. Bitte ein neues Backup herunterladen.'
      : error.code
      ? 'Es wurde nichts gelöscht. Bitte laden Sie die Seite neu. (' + error.message + ')'
      : 'Keine Antwort vom Server. Bitte laden Sie die Seite neu und prüfen Sie, ob die Schüler noch in der Liste stehen.');
    return;
  }
  closeAdminModal();
  await renderFormerPupils(`${data} Schüler und ${backup.documents} Dokumente wurden gelöscht.`);
}

// Make the pure functions testable from Node (no effect in the browser).
if (typeof module !== 'undefined') module.exports = { formerCutoff, _backupFileName };
