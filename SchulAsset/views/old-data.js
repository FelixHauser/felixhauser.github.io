// Old data: backup and deletion of former pupils, former Lehrkräfte and decommissioned iPads (OpenSpec changes
// `delete-former-pupils` and `delete-old-staff-and-ipads`). One page for the three kinds; it offers only what is
// older than the period set on the page "Schule".
//
// The database functions check everything again. What they cannot know is whether the backup was saved; so
// the deletion is unlocked only after the download and a confirmation, and only for exactly this backup.

const OLD_MAX   = 100;   // per run, the same limit as in the database functions
const OLD_CHUNK = 25;    // per request

// What belongs to a person or an iPad: [table, name in the backup, column with the date]
const OLD_DOCUMENTS = [
  ['terms_acceptance',   'Leihvertrag',       'accepted_at'],
  ['uebergabeprotokoll', 'Übergabeprotokoll', 'created_at'],
  ['rueckgabeprotokoll', 'Rückgabeprotokoll', 'created_at'],
  ['schadenmeldung',     'Schadenmeldung',    'filed_at'],
  ['verlustmeldung',     'Verlustmeldung',    'filed_at'],
];

// The three kinds:
//   link       column that connects history and documents, tables = the documents that have it
//   load       a query for the list; since = column with the start of the period
//   locked     why an entry cannot be chosen yet (HTML), or ''
//   call, ids  the database function and the name of its first parameter
const _personName = p => `${p.last_name}, ${p.first_name}`;
const OLD_KINDS = {
  pupils: {
    title: 'Daten ehemaliger Schüler', one: 'Schüler', many: 'Schüler', file: 'Schueler', list: 'schueler.csv',
    link: 'pupil_id', tables: OLD_DOCUMENTS, since: 'inactive_since', sinceText: 'nicht mehr an der Schule seit',
    call: 'delete_former_pupils', ids: 'p_pupils',
    load: cutoff => supabase.from('pupils')
      .select('id, first_name, last_name, address, inactive_since, created_at')
      .eq('is_active', false).lte('inactive_since', cutoff)
      .order('inactive_since').order('last_name').order('first_name').order('id'),
    name: _personName, fileName: p => [p.last_name, p.first_name], locked: () => '',
    columns: ['last_name', 'first_name', 'address', 'inactive_since'],
    fields: p => [['Schüler / Schülerin', ['Name, Vorname', _personName(p)], ['Adresse', p.address]]],
    intro: 'Hier stehen nur Schüler, die seit mindestens {period} nicht mehr an der Schule sind.',
    effect: `Gelöscht werden die Schüler und alle ihre Dokumente. Der Verlauf der iPads bleibt erhalten;
      dort steht dann „gelöschte Person“ statt des Namens, und die Notizen dieser Einträge werden geleert.`,
  },
  staff: {
    title: 'Daten ehemaliger Lehrkräfte', one: 'Lehrkraft', many: 'Lehrkräfte', file: 'Lehrkraefte', list: 'lehrkraefte.csv',
    link: 'staff_id', tables: OLD_DOCUMENTS.slice(3), since: 'inactive_since', sinceText: 'nicht mehr an der Schule seit',
    call: 'delete_former_staff', ids: 'p_staff',
    load: cutoff => supabase.from('staff')
      .select('id, first_name, last_name, kuerzel, user_id, inactive_since, created_at')
      .eq('is_active', false).lte('inactive_since', cutoff)
      .order('inactive_since').order('last_name').order('first_name').order('id'),
    name: s => `${_personName(s)} (${s.kuerzel})`, fileName: s => [s.last_name, s.first_name, s.kuerzel],
    locked: s => s.user_id ? `<a href="#staff-detail/${escapeHtml(s.id)}">Zuerst den Zugang löschen</a>` : '',
    columns: ['last_name', 'first_name', 'kuerzel', 'inactive_since'],
    fields: s => [['Lehrkraft', ['Name, Vorname', _personName(s)], ['Kürzel', s.kuerzel]]],
    intro: 'Hier stehen nur Lehrkräfte, die seit mindestens {period} nicht mehr an der Schule sind.',
    effect: `Gelöscht werden die Lehrkräfte und ihre Schadens- und Verlustmeldungen. Der Verlauf der iPads bleibt erhalten;
      dort steht dann „gelöschte Person“ statt des Namens, und die Notizen dieser Einträge werden geleert.`,
  },
  ipads: {
    title: 'Ausgemusterte iPads', one: 'iPad', many: 'iPads', file: 'iPads', list: 'ipads.csv',
    link: 'ipad_id', tables: OLD_DOCUMENTS, since: 'decommissioned_since', sinceText: 'ausgemustert seit',
    call: 'delete_old_ipads', ids: 'p_ipads',
    load: () => supabase.rpc('old_ipads').order('decommissioned_since').order('serial_number').order('id'),
    name: i => i.serial_number, fileName: i => [i.serial_number],
    locked: i => i.waiting ? 'wartet: Eine Person, die es hatte, ist noch gespeichert' : '',
    columns: ['serial_number', 'ipad_type', 'storage_capacity', 'decommissioned_since'],
    fields: i => [['iPad', ['Seriennummer', i.serial_number],
      ['Typ / Speicher', `${TYPE_LABEL[i.ipad_type] ?? i.ipad_type} · ${i.storage_capacity ?? '—'}`]]],
    intro: `Hier stehen nur iPads, die seit mindestens {period} ausgemustert sind. Ein iPad kann erst gelöscht werden,
      wenn niemand mehr gespeichert ist, der es hatte: zuerst die Personen, dann das iPad.`,
    effect: `Gelöscht werden die iPads mit ihrem ganzen Verlauf, den noch vorhandenen Dokumenten und dem Zugang zum Portal.`,
  },
};

// items: the list. backup: { key, ids, file, items, documents, records } of the last download, or null.
let _old = { kind: OLD_KINDS.pupils, items: [], backup: null, busy: false };

const _oldCount  = n => `${n} ${n === 1 ? _old.kind.one : _old.kind.many}`;
const _docCount  = n => `${n} ${n === 1 ? 'Dokument' : 'Dokumente'}`;

// Who left on this day or earlier may be deleted (yyyy-mm-dd).
function oldDataCutoff(years, today = todayIso()) {
  const day = `${String(Number(today.slice(0, 4)) - years).padStart(4, '0')}${today.slice(4)}`;
  return day.endsWith('-02-29') ? day.slice(0, 8) + '28' : day;   // that year may have no 29 February
}

async function renderOldData(kindName, message = '') {
  const kind = OLD_KINDS[kindName];
  document.getElementById('view-container').innerHTML = `
    <div class="view-header detail-header">
      <button class="btn-back" onclick="routeToHash('admin')">← Verwaltung</button>
      <h2>${kind.title}</h2>
    </div>
    <div id="od-body"><p class="loading-msg">Wird geladen…</p></div>`;
  const body = document.getElementById('od-body');

  let years, items;
  try {
    const { data: school, error: schoolError } = await supabase.from('schools').select('retention_years').single();
    if (schoolError) throw schoolError;
    years = school.retention_years;
    const { data, error } = await fetchAllRows(() => kind.load(oldDataCutoff(years)));
    if (error) throw error;
    items = data;
  } catch (e) {
    body.innerHTML = `<p class="error-inline">Fehler beim Laden: ${escapeHtml(e.message || String(e))}</p>`;
    return;
  }
  if (!body.isConnected) return;   // the admin went to another page meanwhile
  _old = { kind, kindName, items, backup: null, busy: false };

  const period = `<strong>${years === 1 ? 'einem Jahr' : years + ' Jahren'}</strong>`;
  body.innerHTML = `
    ${message ? `<div class="admin-modal-ok od-block">${escapeHtml(message)}</div>` : ''}
    <p class="panel-hint od-block">${kind.intro.replace('{period}', period)}
      Die Aufbewahrungszeit steht unter <a href="#school">Angaben zur Schule</a>. Es wird nichts automatisch gelöscht.</p>
    ${items.length ? _oldListHtml() : `<p class="empty-msg">Zurzeit gibt es hier keine ${kind.many}.</p>`}`;
  if (items.length) oldSelectionChanged();
}

function _oldListHtml() {
  const { kind, items } = _old;
  const free = _oldFree().length;
  return `
    <label class="od-all"><input type="checkbox" id="od-all" onchange="selectAllOld(this.checked)">
      ${free > OLD_MAX ? `Die ersten ${OLD_MAX} auswählen (höchstens ${OLD_MAX} auf einmal)` : 'Alle auswählen'}</label>
    ${free < items.length ? `<p class="panel-hint">Noch nicht löschbar: ${items.length - free} von ${items.length}</p>` : ''}
    <div class="lr-print-rows od-rows">
      ${items.map(item => {
        const locked = kind.locked(item);
        return `
        <label>
          <input type="checkbox" ${locked ? 'disabled' : `name="od" value="${escapeHtml(item.id)}" onchange="oldSelectionChanged()"`}>
          <span>${escapeHtml(kind.name(item))}</span>
          <span class="lr-print-date">${kind.sinceText} ${formatDate(item[kind.since])}</span>
          ${locked ? `<span class="lr-print-missing">${locked}</span>` : ''}
        </label>`;
      }).join('')}
    </div>

    <h3 class="section-title">1. Backup</h3>
    <p class="panel-hint od-block">Eine ZIP-Datei mit einem PDF pro ${kind.one} (Daten, Verlauf, vorhandene Dokumente)
      und einer Liste als CSV. Sie enthält personenbezogene Daten: Bitte sicher speichern.</p>
    <button class="btn-primary" id="od-backup" onclick="downloadOldBackup()"></button>
    <p class="panel-hint" id="od-backup-info" role="status"></p>
    <div id="od-error" class="admin-modal-error od-block" role="alert" hidden></div>

    <h3 class="section-title">2. Löschen</h3>
    <label class="od-all"><input type="checkbox" id="od-saved" onchange="_showOldState()">
      Ich habe das Backup geöffnet, geprüft und sicher gespeichert.</label>
    <button class="btn-primary od-delete" id="od-delete" onclick="openDeleteOld()">Ausgewählte ${kind.many} löschen…</button>
    <p class="panel-hint od-block">${kind.effect}</p>`;
}

// ── Selection ─────────────────────────────────────────────────────

const _oldFree = () => _old.items.filter(item => !_old.kind.locked(item));
const _oldIds  = () => [...document.querySelectorAll('input[name="od"]:checked')].map(el => el.value);

function selectAllOld(on) {
  document.querySelectorAll('input[name="od"]').forEach((el, i) => { el.checked = on && i < OLD_MAX; });
  oldSelectionChanged();
}

// Another selection needs another backup.
function oldSelectionChanged() {
  if (_old.backup && _old.backup.key !== _oldIds().join()) _old.backup = null;
  if (!_old.backup) document.getElementById('od-saved').checked = false;
  _oldError('');
  _showOldState();
}

function _showOldState() {
  const button = document.getElementById('od-backup');
  if (!button) return;   // the admin went to another page meanwhile
  const { busy, backup } = _old;
  const count = _oldIds().length;
  const free  = _oldFree().length;
  const saved = document.getElementById('od-saved');
  const all   = document.getElementById('od-all');

  document.querySelectorAll('input[name="od"]').forEach(el => { el.disabled = busy; });
  all.disabled = busy || !free;
  all.checked  = count > 0 && count === Math.min(OLD_MAX, free);
  button.disabled = busy || !count || count > OLD_MAX;
  if (!busy) button.textContent = count > OLD_MAX ? `Höchstens ${OLD_MAX} auf einmal` : `↓ Backup herunterladen (${_oldCount(count)})`;
  saved.disabled = busy || !backup;
  document.getElementById('od-delete').disabled = busy || !backup || !saved.checked;
  document.getElementById('od-backup-info').textContent = backup
    ? `${backup.file} · ${_oldCount(backup.items)} · ${_docCount(backup.documents)}` : '';
}

function _oldError(text) {
  const el = document.getElementById('od-error');
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

// ── Backup ────────────────────────────────────────────────────────

async function downloadOldBackup() {
  const { kind } = _old;
  const ids    = _oldIds();
  const items  = _old.items.filter(item => ids.includes(item.id));
  const view   = document.getElementById('od-body');
  const button = document.getElementById('od-backup');
  _old.backup = null;
  _old.busy   = true;
  document.getElementById('od-saved').checked = false;
  _oldError('');
  _showOldState();

  let item = null;   // named in the message if its document cannot be made
  try {
    button.textContent = 'Daten werden geladen…';
    const records = await _loadOldRecords(kind, ids);
    const files = [], list = [], names = new Set();
    let documents = 0, history = 0;

    for (item of items) {
      if (!view.isConnected) return;   // the admin went to another page: stop
      button.textContent = `Backup wird erstellt… ${files.length + 1} von ${items.length}`;
      const own  = records.get(item.id);
      const name = _backupFileName([...kind.fileName(item), item[kind.since]], names);
      files.push({ name, data: await makeBackupPdf(kind, item, own) });
      documents += own.documents.length;
      history   += own.history.length;
      list.push({ ...item, file: name, documents: own.documents.length, history_entries: own.history.length });
      await new Promise(resolve => setTimeout(resolve));   // lets the page show the progress
    }
    item = null;
    const csv = buildCsv([...kind.columns, 'documents', 'history_entries', 'file'], list);
    files.push({ name: kind.list, data: new TextEncoder().encode('\uFEFF' + csv) });

    if (!view.isConnected) return;
    const file = `SchulAsset-Backup-${kind.file}-${todayIso()}.zip`;
    _downloadContractFile(makeZip(files), file);
    _old.backup = { key: ids.join(), ids, file, items: items.length, documents, records: documents + history };
  } catch (e) {
    console.error('Backup not created:', e);
    if (view.isConnected) _oldError(`Es wurde kein Backup erstellt, und es kann nichts gelöscht werden.${
      item ? ` Problem bei: ${kind.name(item)}.` : ''} (${e.message || e})`);
  } finally {
    if (view.isConnected) {
      _old.busy = false;
      _showOldState();
    }
  }
}

// Everything linked to these ids: Map of id → { documents: [{ kind, date, row, serial }], history: [row] }
async function _loadOldRecords({ link, tables }, ids) {
  const records = new Map(ids.map(id => [id, { documents: [], history: [] }]));
  const load = async (table, part) => {
    const { data, error } = await fetchAllRows(() => supabase.from(table)
      .select('*, ipad:ipad_id (serial_number)').in(link, part).order('id'));
    if (error) throw error;
    return data;
  };
  for (let i = 0; i < ids.length; i += OLD_CHUNK) {
    const part = ids.slice(i, i + OLD_CHUNK);
    const [history, ...found] = await Promise.all([load('ipad_history', part), ...tables.map(([table]) => load(table, part))]);
    history.forEach(row => records.get(row[link]).history.push(row));
    found.forEach((rows, t) => rows.forEach(row => records.get(row[link]).documents.push({
      kind: tables[t][1], date: row[tables[t][2]], row, serial: row.serial_number || row.ipad?.serial_number || '',
    })));
  }
  for (const own of records.values()) {
    own.documents.sort((a, b) => new Date(a.date) - new Date(b.date));
    own.history.sort((a, b) => new Date(a.changed_at) - new Date(b.changed_at));
  }
  return records;
}

// For example Mueller_Max_2027-07-31.pdf: only letters that every computer accepts, and never twice.
function _backupFileName(parts, used) {
  const plain = text => String(text ?? '').normalize('NFC')
    .replace(/[äöüÄÖÜßæÆøØıłŁđĐ]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss',
      æ: 'ae', Æ: 'Ae', ø: 'o', Ø: 'O', ı: 'i', ł: 'l', Ł: 'L', đ: 'd', Đ: 'D' })[c])
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const base = parts.map(plain).filter(Boolean).join('_');
  let name = base;
  for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base}_${i}`;
  used.add(name.toLowerCase());
  return name + '.pdf';
}

// ── The PDF of one person or iPad ─────────────────────────────────
// First the data, the list of documents and the history, then the documents themselves.
// Throws if a single part cannot be made.

async function makeBackupPdf(kind, item, { documents, history }) {
  for (const { row } of documents) if (row.signature_url) await _checkPicture(row.signature_url);

  const doc = await _createPdf();
  _drawBackupOverview(doc, kind, item, documents, history);

  // Protocols and loss reports are drawn into the same file …
  const separate = [];
  const unknown = { last_name: '(nicht gespeichert)' };   // very old contracts of an iPad
  for (const { kind: type, row, serial } of documents) {
    if (type === 'Leihvertrag') {
      separate.push(await makeLeihvertragPdf(await loadContractFile(row.terms_version), row, serial,
        row.pupil_last_name ? { first_name: row.pupil_first_name, last_name: row.pupil_last_name, address: row.pupil_address }
          : kind === OLD_KINDS.pupils ? item : unknown));
    } else if (type === 'Schadenmeldung') {
      separate.push(await makeSchadenmeldungPdf(reportPdfData(row, serial)));
    } else {
      doc.addPage();
      if (type === 'Übergabeprotokoll')      _drawUebergabeprotokoll(doc, row);
      else if (type === 'Rückgabeprotokoll') _drawRueckgabeprotokoll(doc, row);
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

function _drawBackupOverview(doc, kind, item, documents, history) {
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

  for (const [title, ...fields] of kind.fields(item)) {
    y = _section(doc, title, y);
    for (const [label, value] of fields) y = _field(doc, label, clean(value), 20, y);
  }
  y = _field(doc, 'In SchulAsset angelegt am', _d(item.created_at), 20, y);
  y = _field(doc, kind.sinceText, _d(item[kind.since]), 20, y);
  y = _field(doc, 'Datensicherung erstellt am', _dt(new Date().toISOString()), 20, y);

  y += 2;
  y = _section(doc, `Dokumente (${documents.length})`, y);
  for (const { kind: type, date, row, serial } of documents) {
    entry(`${_dt(date)}  ·  ${type}  ·  iPad ${serial}`, [
      type === 'Leihvertrag' && `Version ${row.terms_version}`,
      row.damage_type && `Art des Schadens: ${DAMAGE_LABELS[row.damage_type] ?? row.damage_type}`,
      row.filed_by && `Gemeldet von: ${row.filed_by}`,
      row.accepted_by && `Unterschrieben von: ${row.accepted_by} am ${_dt(row.accepted_at)}`,
      type.endsWith('protokoll') && !row.accepted_at && 'Nicht unterschrieben',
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

function openDeleteOld() {
  const { backup } = _old;
  if (!backup) return;
  _openModal('Endgültig löschen', `
    <p class="admin-modal-warn">
      Endgültig löschen: <strong>${_oldCount(backup.items)}</strong> und <strong>${_docCount(backup.documents)}</strong>.<br>
      Das kann nicht rückgängig gemacht werden. Danach gibt es die Daten nur noch im Backup.
    </p>`, 'Endgültig löschen', submitDeleteOld);
}

async function submitDeleteOld() {
  const { kind, kindName, backup } = _old;
  _setBusy(true, 'Endgültig löschen');
  const { data, error } = await supabase.rpc(kind.call, { [kind.ids]: backup.ids, p_records: backup.records });
  if (error) {
    console.error('Deletion failed:', error);
    _setBusy(false, 'Endgültig löschen');
    _modalError(error.code === '55000'
      ? 'Es wurde nichts gelöscht: Seit dem Backup hat sich etwas geändert. Bitte ein neues Backup herunterladen.'
      : error.code
      ? 'Es wurde nichts gelöscht. Bitte laden Sie die Seite neu. (' + error.message + ')'
      : 'Keine Antwort vom Server. Bitte laden Sie die Seite neu und prüfen Sie, ob die Einträge noch in der Liste stehen.');
    return;
  }
  closeAdminModal();
  await renderOldData(kindName, `Gelöscht: ${_oldCount(data)}, ${_docCount(backup.documents)}.`);
}

// Make the pure functions testable from Node (no effect in the browser).
if (typeof module !== 'undefined') module.exports = { oldDataCutoff, _backupFileName };
