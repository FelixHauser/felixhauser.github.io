// "Rückgabe Abgänger" — a pupil leaves the school and hands in the iPad.
//
// One pupil after the other on one device: scan → check → the pupil signs → everything is
// completed with one button (protocol, assignment, portal access, pupil "nicht aktiv", history).
// Only for leavers: pupils who stay use Rückgabeprotokoll + "Zuweisung aufheben" on the iPad page.
//
// The accessory checklist is shared with the normal dialog (views/ipad-detail.js).

const RETURN_CONDITIONS = {
  ohne_maengel: 'Ohne Mängel',
  mit_maengeln: 'Funktionstüchtig, mit Mängeln',
  defekt:       'Defekt',
};

let _leaver     = null;   // the current return: { ipad, protocol, draft, protocolSaved }
let _leaverPad  = null;   // signature field
let _leaverLast = null;   // finished protocol of the last return (for its PDF)
let _leaverLookup = 0;    // number of the latest search; older answers are ignored

// ─── Step 1: find the iPad ────────────────────────────────────────

function renderLeaverReturn(noticeHtml = '') {
  _leaver = null;
  _leaverPad = null;
  _leaverLookup++;
  document.getElementById('view-container').innerHTML = `
    <div class="view-header"><h2>Rückgabe Abgänger</h2></div>
    <div id="lr-notice">${noticeHtml}</div>
    <div class="dash-search-section">
      <h3 class="section-title">iPad eines Schülers / einer Schülerin, der/die die Schule verlässt</h3>
      <div class="dash-search-bar">
        <input type="text" id="lr-sn" class="sn-input" placeholder="Seriennummer eingeben…"
               spellcheck="false" autocomplete="off" autocapitalize="characters">
        <button class="btn-search" onclick="findLeaverIpad()">Weiter</button>
        <button class="btn-qr lr-scan" onclick="openQrScanner(leaverScanned)">QR-Code scannen</button>
      </div>
      <div id="lr-body"></div>
    </div>
    <details class="dash-search-section lr-print" ontoggle="if (this.open) loadPrintList()">
      <summary>Protokolle drucken</summary>
      <div class="admin-form-group">
        <label for="lr-print-day">Tag der Rückgabe</label>
        <input type="date" id="lr-print-day" value="${todayIso()}" max="${todayIso()}" onchange="loadPrintList()">
      </div>
      <div id="lr-print-list"></div>
    </details>
    ${qrScannerHtml()}
    <div id="lr-sign" class="lr-sign" role="dialog" aria-modal="true" hidden></div>
  `;
  const input = document.getElementById('lr-sn');
  input.addEventListener('keydown', e => { if (e.key === 'Enter') findLeaverIpad(); });
  input.focus();
}

function leaverScanned(text) {
  const input = document.getElementById('lr-sn');
  if (!input) return;
  input.value = text;
  findLeaverIpad();
}

function _leaverMessage(text) {
  document.getElementById('lr-body').innerHTML = `<p class="error-inline">${escapeHtml(text)}</p>`;
}

async function findLeaverIpad() {
  const sn = document.getElementById('lr-sn').value.trim();
  if (!sn) return;
  const lookup = ++_leaverLookup;
  const isStale = () => lookup !== _leaverLookup || !document.getElementById('lr-body');
  _leaver = null;
  document.getElementById('lr-notice').innerHTML = '';
  document.getElementById('lr-body').innerHTML = '<p class="loading-msg">Suche…</p>';

  // ilike without wildcards = equal, ignoring case.
  const { data: found, error } = await supabase
    .from('ipads')
    .select(`id, serial_number, status, assigned_date, assigned_pupil_id, assigned_staff_id,
             pupils:assigned_pupil_id (id, first_name, last_name, address)`)
    .ilike('serial_number', sn.replace(/[\\%_]/g, '\\$&'))
    .limit(1);
  if (isStale()) return;
  if (error) return _leaverMessage('Fehler beim Suchen: ' + error.message);

  // Compared again here: never return an iPad whose number is only similar.
  const ipad = found.find(i => i.serial_number.toUpperCase() === sn.toUpperCase());
  if (!ipad) return _leaverMessage(`Es gibt kein iPad mit der Seriennummer „${sn}“.`);
  if (ipad.assigned_staff_id) return _leaverMessage(`Das iPad ${ipad.serial_number} gehört zu einer Lehrkraft und kann hier nicht zurückgegeben werden.`);
  if (!ipad.pupils)           return _leaverMessage(`Das iPad ${ipad.serial_number} ist niemandem zugewiesen.`);

  // A protocol of this assignment may already exist (made on the iPad page, perhaps signed in the portal).
  const { data: protocol, error: protocolError } = await supabase
    .from('rueckgabeprotokoll')
    .select('*')
    .eq('ipad_id', ipad.id)
    .gte('created_at', ipad.assigned_date || '1970-01-01')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isStale()) return;
  if (protocolError) return _leaverMessage('Fehler beim Laden des Rückgabeprotokolls: ' + protocolError.message);

  // The id is fixed now, so that a repeated attempt never creates a second protocol.
  _leaver = { ipad, protocol, protocolId: protocol?.id || crypto.randomUUID(), protocolSaved: !!protocol?.accepted_at };
  _renderLeaverForm();
}

// ─── Step 2: condition and accessories ────────────────────────────

function _renderLeaverForm() {
  const { ipad, protocol } = _leaver;
  const lost = ['lost', 'stolen'].includes(ipad.status);
  const head = `
    <div class="lr-person">
      <strong>${escapeHtml(assignedName(ipad))}</strong>
      <span class="mono">${escapeHtml(ipad.serial_number)}</span> ${statusBadge(ipad.status)}
    </div>
    ${lost ? '<div class="admin-modal-warn">Dieses iPad wurde als verloren oder gestohlen gemeldet. Es kann trotzdem zurückgegeben werden.</div>' : ''}`;

  if (protocol?.accepted_at) {
    document.getElementById('lr-body').innerHTML = `
      ${head}
      <div class="admin-modal-ok">✓ Das Rückgabeprotokoll wurde am ${formatDate(protocol.accepted_at)} bereits unterschrieben.</div>
      ${_leaverSummaryHtml(protocol)}
      <div id="lr-error" class="admin-modal-error" role="alert" hidden></div>
      <button id="lr-finish" class="btn-primary lr-main-btn" onclick="finishLeaverReturn()">Rückgabe abschließen</button>`;
    return;
  }

  const p = protocol || {};
  document.getElementById('lr-body').innerHTML = `
    ${head}
    ${accessoryChecklistHtml(p.missing_items)}
    <div class="admin-form-group">
      <label>Zustand</label>
      <select id="lr-condition" onchange="_toggleLeaverRows()">
        ${Object.entries(RETURN_CONDITIONS).map(([v, l]) => `<option value="${v}" ${v === p.condition ? 'selected' : ''}>${l}</option>`).join('')}
      </select>
    </div>
    <div class="admin-form-group" id="lr-maengel-row">
      <label>Mängelbeschreibung</label>
      <textarea id="lr-maengel" rows="2">${escapeHtml(p.maengel || '')}</textarea>
    </div>
    <div class="admin-form-group" id="lr-defekt-row">
      <label>Beschreibung des Defekts</label>
      <textarea id="lr-defekt" rows="2">${escapeHtml(p.defekt_beschreibung || '')}</textarea>
    </div>
    <div class="admin-form-group">
      <label>Weiteres Zubehör (optional)</label>
      <input type="text" id="lr-notes" value="${escapeHtml(p.notes || '')}">
    </div>
    <div class="admin-form-group">
      <label>Abgenommen von (Kürzel)</label>
      <input type="text" id="lr-kurzel" value="${escapeHtml(localStorage.getItem('schulasset_kurzel') || _adminName().split('@')[0])}">
    </div>
    <div id="lr-error" class="admin-modal-error" role="alert" hidden></div>
    <button class="btn-primary lr-main-btn" onclick="openLeaverSignature()">Weiter zur Unterschrift</button>`;
  _toggleLeaverRows();
}

function _toggleLeaverRows() {
  const condition = document.getElementById('lr-condition').value;
  document.getElementById('lr-maengel-row').hidden = condition !== 'mit_maengeln';
  document.getElementById('lr-defekt-row').hidden  = condition !== 'defekt';
}

function _leaverError(text, id = 'lr-error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.hidden = !text;
}

// What is recorded, in words. The pupil signs exactly this.
function _leaverSummaryHtml(p) {
  const row = (label, value) => value
    ? `<div class="lr-row"><span>${label}</span><strong>${escapeHtml(value)}</strong></div>` : '';
  const known = Array.isArray(p.missing_items);
  return `
    <div class="lr-summary">
      ${row('Zustand', RETURN_CONDITIONS[p.condition] || p.condition)}
      ${row('Mängel', p.maengel)}
      ${row('Defekt', p.defekt_beschreibung)}
      ${known ? row('Zurückgegeben', ['iPad', ...accessoryLabels(p.missing_items, false)].join(', ')) : ''}
      ${known && p.missing_items.length
        ? `<div class="lr-row lr-missing"><span>Nicht zurückgegeben</span><strong>${escapeHtml(accessoryLabels(p.missing_items).join(', '))}</strong></div>` : ''}
      ${row('Weiteres Zubehör', p.notes)}
    </div>`;
}

// ─── Step 3: signature, full screen (no menu, no other pupils visible) ───

function openLeaverSignature() {
  const value = id => document.getElementById(id).value.trim();
  const condition = value('lr-condition');
  const maengel = condition === 'mit_maengeln' ? value('lr-maengel') : '';
  const defekt  = condition === 'defekt'       ? value('lr-defekt')  : '';
  if (condition === 'mit_maengeln' && !maengel) return _leaverError('Bitte die Mängel beschreiben.');
  if (condition === 'defekt' && !defekt)        return _leaverError('Bitte den Defekt beschreiben.');
  _leaverError('');

  const missing = readMissingAccessories();
  if (!confirmMissingAccessories(missing)) return;

  const kurzel = value('lr-kurzel') || _adminName().split('@')[0];
  localStorage.setItem('schulasset_kurzel', kurzel);
  _leaver.draft = {
    kurzel, condition,
    maengel:             maengel || null,
    defekt_beschreibung: defekt || null,
    notes:               value('lr-notes') || null,
    missing_items:       missing,
  };

  const box = document.getElementById('lr-sign');
  box.innerHTML = `
    <div class="lr-sign-card">
      <h2>Rückgabeprotokoll</h2>
      <p><strong>${escapeHtml(assignedName(_leaver.ipad))}</strong> gibt das iPad
         <span class="mono">${escapeHtml(_leaver.ipad.serial_number)}</span> zurück.</p>
      ${_leaverSummaryHtml(_leaver.draft)}
      <p class="lr-sign-label">Unterschrift der Schülerin / des Schülers</p>
      <canvas id="lr-canvas" class="lr-canvas"></canvas>
      <button type="button" class="btn-link" id="lr-clear" onclick="_leaverPad.clear()">Unterschrift löschen</button>
      <div id="lr-sign-error" class="admin-modal-error" role="alert" hidden></div>
      <div class="lr-sign-buttons">
        <button id="lr-back" class="btn-secondary" onclick="closeLeaverSignature()">Zurück</button>
        <button id="lr-finish" class="btn-primary" onclick="finishLeaverReturn()">Rückgabe abschließen</button>
      </div>
    </div>`;
  box.hidden = false;
  _openLeaverPad();
}

function closeLeaverSignature() {
  document.getElementById('lr-sign').hidden = true;
  _leaverPad = null;
}

// The drawing area must have as many pixels as the screen shows, otherwise the line is offset.
function _openLeaverPad() {
  const canvas = document.getElementById('lr-canvas');
  _leaverPad?.off();
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  canvas.width  = canvas.offsetWidth  * ratio;
  canvas.height = canvas.offsetHeight * ratio;
  canvas.getContext('2d').scale(ratio, ratio);
  _leaverPad = new SignaturePad(canvas, {
    backgroundColor: 'rgb(255,255,255)', penColor: '#1a202c', minWidth: 0.8, maxWidth: 2.5,
  });
  _leaverPad.shownWidth = canvas.offsetWidth;
}

// Device turned: the field has a new size, so the signature starts again.
window.addEventListener('resize', () => {
  const canvas = document.getElementById('lr-canvas');
  if (_leaverPad && canvas?.offsetWidth && canvas.offsetWidth !== _leaverPad.shownWidth && !_leaver?.protocolSaved) _openLeaverPad();
});

// ─── Completing the return ────────────────────────────────────────

async function finishLeaverReturn() {
  const current = _leaver;
  const signing = !document.getElementById('lr-sign').hidden;
  const errorId = signing ? 'lr-sign-error' : 'lr-error';
  const btn = document.querySelector(signing ? '#lr-sign #lr-finish' : '#lr-body #lr-finish');

  if (!current.protocolSaved && (!_leaverPad || _leaverPad.isEmpty())) {
    return _leaverError('Bitte zuerst unterschreiben.', errorId);
  }

  const busy = on => {
    btn.disabled = on;
    btn.textContent = on ? 'Wird gespeichert…' : 'Rückgabe abschließen';
    const back = document.getElementById('lr-back'), clear = document.getElementById('lr-clear');
    // Once the protocol is saved, what was signed must not be edited any more.
    if (back)  back.disabled  = on || current.protocolSaved;
    if (clear) clear.disabled = on || current.protocolSaved;
  };
  busy(true);
  _leaverError('', errorId);

  try {
    await _saveLeaverProtocol(current);
    await _endLeaverAssignment(current);
  } catch (e) {
    console.error('Return not completed:', e);
    busy(false);
    const saved = current.protocolSaved && signing ? 'Das unterschriebene Protokoll ist gespeichert, die Rückgabe aber noch nicht abgeschlossen. ' : '';
    return _leaverError(saved + (e.message || e), errorId);
  }

  const { results, otherIpads } = await _leaverFollowUps(current);
  _leaverLast = current.protocol;
  if (_leaver !== current || !document.getElementById('lr-body')) {   // the admin went to another page meanwhile
    reportFailedSteps(results);
    return;
  }
  renderLeaverReturn(_leaverDoneHtml(current, results, otherIpads));
  reportFailedSteps(results);
}

// 1. The signed protocol. Throws if it cannot be saved; then nothing has changed.
async function _saveLeaverProtocol(current) {
  if (current.protocolSaved) return;
  const { ipad, draft } = current;

  const { data: now, error: checkError } = await supabase
    .from('ipads').select('assigned_pupil_id').eq('id', ipad.id).single();
  if (checkError) throw new Error('Es wurde nichts gespeichert. Bitte erneut versuchen. (' + checkError.message + ')');
  if (now.assigned_pupil_id !== ipad.assigned_pupil_id) throw new Error(LEAVER_CHANGED);

  const name = assignedName(ipad);
  const row = {
    ...draft,
    id:            current.protocolId,
    ipad_id:       ipad.id,
    serial_number: ipad.serial_number,
    pupil_id:      ipad.assigned_pupil_id,
    pupil_name:    name,
    accepted_at:   new Date().toISOString(),
    accepted_by:   name,
    signature_url: _leaverPad.toDataURL('image/png'),
  };
  // upsert: completes a prepared protocol, and a repeated attempt writes the same row again.
  const { error } = await supabase.from('rueckgabeprotokoll').upsert(row);
  if (error) throw new Error('Es wurde nichts gespeichert. Bitte erneut versuchen. (' + error.message + ')');
  current.protocol = row;
  current.protocolSaved = true;
}

const LEAVER_CHANGED = 'Das iPad wurde inzwischen von jemand anderem geändert. Bitte die Seriennummer neu eingeben.';

// 2. The iPad is free, but only if it still belongs to the pupil on the screen.
async function _endLeaverAssignment({ ipad }) {
  const { data, error } = await supabase.from('ipads')
    .update({ assigned_pupil_id: null, assigned_staff_id: null, assigned_date: null, status: 'to_be_erased' })
    .eq('id', ipad.id)
    .eq('assigned_pupil_id', ipad.assigned_pupil_id)
    .select('id');
  if (error) throw new Error('Bitte erneut versuchen. (' + error.message + ')');
  if (data.length) return;

  // Nothing changed: either an earlier attempt worked and only its answer got lost, or somebody else was faster.
  const { data: now, error: checkError } = await supabase
    .from('ipads').select('assigned_pupil_id, assigned_staff_id, status').eq('id', ipad.id).single();
  if (checkError) throw new Error('Bitte erneut versuchen. (' + checkError.message + ')');
  if (now.assigned_pupil_id || now.assigned_staff_id || now.status !== 'to_be_erased') throw new Error(LEAVER_CHANGED);
}

// 3. Everything else; each step is tried twice and a failed one is named in a message.
async function _leaverFollowUps({ ipad, protocol }) {
  const now  = new Date().toISOString();
  const name = assignedName(ipad);
  const missing = accessoryLabels(protocol.missing_items || []);
  const signedHere = protocol.signature_url && _leaver?.draft;
  let otherIpads = [];

  const results = await Promise.all([
    _invalidateTerms('terms_remove', ipad.id, now),
    _lockPortalAccount(ipad.serial_number),
    runFollowUp('pupil_inactive', async () => {
      otherIpads = await findAssignedIpads('pupil', ipad.assigned_pupil_id);
      if (otherIpads.length) return { error: null };   // nobody with an iPad may be inactive
      const { data, error } = await supabase.from('pupils')
        .update({ is_active: false, inactive_since: todayIso() })
        .eq('id', ipad.assigned_pupil_id).select('id');
      return { error: error || (data.length ? null : new Error('No row was changed')) };
    }),
    addHistory({
      ipad_id: ipad.id, event_type: 'returned', status: 'to_be_erased',
      pupil_id: ipad.assigned_pupil_id, assigned_to: name, changed_by: _adminName(),
      // Same time as the signature: this is how the history finds the protocol for the download.
      // A protocol signed in the portal already has its own entry.
      changed_at: signedHere ? protocol.accepted_at : now,
      notes: `Rückgabe Abgänger: ${signedHere ? 'Rückgabeprotokoll unterschrieben, ' : ''}Zuweisung aufgehoben: ${name}`
           + (missing.length ? ` — Nicht zurückgegeben: ${missing.join(', ')}` : ''),
    }),
  ]);
  return { results, otherIpads };
}

function _leaverDoneHtml({ ipad, protocol }, results, otherIpads) {
  const missing  = accessoryLabels(protocol.missing_items || []);
  const inactive = results.every(r => r.step !== 'pupil_inactive' || r.ok) && !otherIpads.length;
  const warn = [
    missing.length ? `Nicht zurückgegeben: ${missing.join(', ')} (siehe Pending → Fehlendes Zubehör).` : '',
    protocol.condition === 'defekt' ? 'Das iPad ist defekt.' : '',
    otherIpads.length ? `Hat noch ein weiteres iPad (${otherIpads.join(', ')}) und bleibt deshalb aktiv.` : '',
  ].filter(Boolean);
  return `
    <div class="admin-modal-ok lr-done">
      ✓ Rückgabe abgeschlossen: <strong>${escapeHtml(assignedName(ipad))}</strong>,
      <span class="mono">${escapeHtml(ipad.serial_number)}</span>${inactive ? ' · nicht mehr aktiv' : ''}
      <button class="btn-doc-download" onclick="downloadLeaverProtocol()">↓ Rückgabeprotokoll</button>
    </div>
    ${warn.length ? `<div class="admin-modal-warn lr-done">${warn.map(escapeHtml).join('<br>')}</div>` : ''}`;
}

async function downloadLeaverProtocol() {
  try { await generateRueckgabeprotokoll(_leaverLast); }
  catch (e) { alert('Download fehlgeschlagen: ' + (e.message || e)); }
}

// ─── Protocols of a day as one PDF (every family gets a printed copy) ───

const PRINT_CHUNK_SIZE = 50;   // protocols per request (the ids go into the request address)
let _printRows   = [];         // the listed protocols, without signatures
let _printLookup = 0;

// Signed protocols that belong to `day` (yyyy-mm-dd), sorted by last name:
//   - signed on this day, or
//   - the last one of a pupil who left on this day (signed in the portal some days earlier).
async function _fetchPrintRows(day) {
  const start = new Date(day + 'T00:00:00');            // local time
  const end   = new Date(start);
  end.setDate(end.getDate() + 1);
  const columns = 'id, serial_number, pupil_name, missing_items, accepted_at, pupil_id';

  const [signed, left] = await Promise.all([
    fetchAllRows(() => supabase.from('rueckgabeprotokoll')
      .select(`${columns}, pupil:pupil_id (first_name, last_name)`)
      .gte('accepted_at', start.toISOString()).lt('accepted_at', end.toISOString()).order('id')),
    fetchAllRows(() => supabase.from('rueckgabeprotokoll')
      .select(`${columns}, pupil:pupil_id!inner (first_name, last_name, inactive_since)`)
      .eq('pupil.inactive_since', day).not('accepted_at', 'is', null).order('id')),
  ]);
  if (signed.error || left.error) throw signed.error || left.error;

  const lastOfPupil = new Map();
  left.data.forEach(r => {
    const known = lastOfPupil.get(r.pupil_id);
    if (!known || new Date(r.accepted_at) > new Date(known.accepted_at)) lastOfPupil.set(r.pupil_id, r);
  });

  const rows = new Map([...signed.data, ...lastOfPupil.values()].map(r => [r.id, r]));   // each protocol once
  const sortName = r => r.pupil ? `${r.pupil.last_name}, ${r.pupil.first_name}` : (r.pupil_name || '');
  return [...rows.values()]
    .map(r => ({ ...r, name: sortName(r), signedOtherDay: new Date(r.accepted_at) < start || new Date(r.accepted_at) >= end }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

async function loadPrintList() {
  const day = document.getElementById('lr-print-day').value;
  const box = document.getElementById('lr-print-list');
  const lookup = ++_printLookup;
  _printRows = [];
  if (!day) { box.innerHTML = ''; return; }
  box.innerHTML = '<p class="loading-msg">Wird geladen…</p>';

  let rows;
  try { rows = await _fetchPrintRows(day); }
  catch (e) {
    if (lookup === _printLookup) box.innerHTML = `<p class="error-inline">Fehler beim Laden: ${escapeHtml(e.message || String(e))}</p>`;
    return;
  }
  if (lookup !== _printLookup) return;                  // another day was chosen meanwhile
  _printRows = rows;
  if (!rows.length) { box.innerHTML = '<p class="empty-msg">Keine unterschriebenen Rückgabeprotokolle an diesem Tag.</p>'; return; }

  box.innerHTML = `
    <div class="lr-print-rows">
      ${rows.map(r => `
        <label>
          <input type="checkbox" name="lr-print" value="${escapeHtml(r.id)}" checked onchange="_updatePrintButton()">
          <span>${escapeHtml(r.name)}</span>
          <span class="mono">${escapeHtml(r.serial_number)}</span>
          ${r.missing_items?.length ? `<span class="lr-print-missing">fehlt: ${escapeHtml(accessoryLabels(r.missing_items).join(', '))}</span>` : ''}
          ${r.signedOtherDay ? `<span class="lr-print-date">unterschrieben am ${formatDate(r.accepted_at)}</span>` : ''}
        </label>`).join('')}
    </div>
    <div id="lr-print-error" class="admin-modal-error" role="alert" hidden></div>
    <div class="lr-print-actions">
      <button id="lr-print-btn" class="btn-primary" onclick="downloadPrintList()"></button>
      <span>Bitte <strong>einseitig</strong> drucken: eine Seite pro Familie.</span>
    </div>`;
  _updatePrintButton();
}

function _printIds() {
  return [...document.querySelectorAll('input[name="lr-print"]:checked')].map(el => el.value);
}

function _updatePrintButton() {
  const btn = document.getElementById('lr-print-btn');
  const n = _printIds().length;
  btn.textContent = n === 1 ? '↓ 1 Protokoll als PDF' : `↓ ${n} Protokolle als ein PDF`;
  btn.disabled = n === 0;
}

// All or nothing: in a file with a missing family nobody would notice the gap.
async function downloadPrintList() {
  const ids = _printIds();
  const day = document.getElementById('lr-print-day').value;
  const btn = document.getElementById('lr-print-btn');
  _leaverError('', 'lr-print-error');
  btn.disabled = true;
  btn.textContent = 'PDF wird erstellt…';
  try {
    const byId = new Map();
    for (let i = 0; i < ids.length; i += PRINT_CHUNK_SIZE) {
      const { data, error } = await supabase.from('rueckgabeprotokoll').select('*').in('id', ids.slice(i, i + PRINT_CHUNK_SIZE));
      if (error) throw error;
      data.forEach(r => byId.set(r.id, r));
    }
    const missing = ids.filter(id => !byId.has(id)).length;
    if (missing) throw new Error(`${missing} Protokolle wurden nicht gefunden`);
    await generateRueckgabeprotokolle(ids.map(id => byId.get(id)), `Rückgabeprotokolle_${day}.pdf`);
  } catch (e) {
    console.error('Collection not created:', e);
    _leaverError(`Es wurde kein PDF erstellt. Bitte erneut versuchen. (${e.message || e})`, 'lr-print-error');
  }
  if (document.getElementById('lr-print-btn') === btn) _updatePrintButton();   // the list may have changed meanwhile
}
