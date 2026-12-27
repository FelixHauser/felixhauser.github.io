// iPad detail view — full info card and complete history timeline.

// Stands in the history instead of a deleted person (written by the database: delete_former_pupils, delete_former_staff).
const DELETED_PERSON = 'gelöschte Person';

// Event type labels for the history timeline.
const EVENT_LABELS = {
  assignment:      'Zuweisung',
  status_change:   'Statusänderung',
  terms_accepted:  'Leihvertrag akzeptiert',
  schadenmeldung:  'Schadenmeldung',
  verlustmeldung:  'Verlustmeldung',
  returned:        'Zurückgegeben',
  reassigned:      'Neu zugewiesen',
};

// Counts renders so a slow, older render can never overwrite a newer one.
// Every render takes the next number; after each await it checks it is still the latest.
let _detailRenderId = 0;

async function renderIpadDetail() {
  const container = document.getElementById('view-container');
  const id = window._currentIpadId;

  if (!id) { routeToHash('ipads'); return; }

  const myRender = ++_detailRenderId;
  // True when a newer render has started, or the admin has left this page meanwhile
  // (then #detail-body no longer exists and writing to it would throw).
  const isStale = () => myRender !== _detailRenderId || !document.getElementById('detail-body');

  container.innerHTML = `
    <div class="view-header detail-header">
      <button class="btn-back" onclick="history.back()">← Zurück</button>
      <h2 id="detail-title">iPad</h2>
      <button class="btn-back" onclick="renderIpadDetail()" style="margin-left:auto">↻ Aktualisieren</button>
    </div>
    <div id="detail-body"><p class="loading-msg">Wird geladen…</p></div>
  `;

  // Fetch iPad with assigned names (address needed for document generation)
  const { data: ipad, error: ipadError } = await supabase
    .from('ipads')
    .select(`
      id, serial_number, ipad_type, storage_capacity, status, assigned_date, created_at,
      assigned_pupil_id, assigned_staff_id,
      pupils:assigned_pupil_id (first_name, last_name, address),
      staff:assigned_staff_id  (first_name, last_name)
    `)
    .eq('id', id)
    .single();

  if (isStale()) return;

  if (ipadError || !ipad) {
    document.getElementById('detail-body').innerHTML =
      '<p class="error-inline">iPad konnte nicht geladen werden.</p>';
    return;
  }

  document.getElementById('detail-title').textContent = ipad.serial_number;
  window._detailIpad = ipad; // stored for document downloads

  // Fetch history, protocols, and active terms in parallel.
  const since = ipad.assigned_date || '1970-01-01';
  const [
    { data: history, error: histError },
    { data: uebergabe, error: uebergabeError },
    { data: rueckgabe, error: rueckgabeError },
    { data: terms,     error: termsError },
    { data: signedReturns, error: signedReturnsError },
  ] = await Promise.all([
    supabase
      .from('ipad_history')
      .select('id, event_type, status, assigned_to, changed_by, changed_at, notes')
      .eq('ipad_id', id)
      .order('changed_at', { ascending: false }),
    supabase
      .from('uebergabeprotokoll')
      .select('*')
      .eq('ipad_id', id)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('rueckgabeprotokoll')
      .select('*')
      .eq('ipad_id', id)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('terms_acceptance')
      .select('*')
      .eq('ipad_id', id)
      .is('invalidated_at', null)
      .maybeSingle(),
    supabase
      .from('rueckgabeprotokoll')
      .select('id, accepted_at')
      .eq('ipad_id', id)
      .not('accepted_at', 'is', null),
  ]);

  if (isStale()) return;

  // These queries do not block the page, but a failure must not stay invisible:
  // without it a missing Übergabe/Rückgabe/terms row looks the same as "not done yet".
  if (uebergabeError) console.error('uebergabeprotokoll query failed:', uebergabeError);
  if (rueckgabeError) console.error('rueckgabeprotokoll query failed:', rueckgabeError);
  if (termsError)     console.error('terms_acceptance query failed:', termsError);
  if (signedReturnsError) console.error('signed rueckgabeprotokoll query failed:', signedReturnsError);

  // Store for document download functions.
  window._detailTerms     = terms;
  window._detailUebergabe = uebergabe;
  window._detailRueckgabe = rueckgabe;

  const uebergabeAccepted = !!(uebergabe?.accepted_at);
  const termsAccepted     = !!(terms?.accepted_at);

  const historyHtml = buildHistoryHtml(history, histError, signedReturns || []);

  document.getElementById('detail-body').innerHTML = `
    <!-- Info card -->
    <div class="detail-card">
      <div class="detail-field">
        <span class="detail-key">Seriennummer</span>
        <span class="mono">${escapeHtml(ipad.serial_number)}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Typ</span>
        <span>${escapeHtml(TYPE_LABEL[ipad.ipad_type] ?? ipad.ipad_type)}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Speicher</span>
        <span>${escapeHtml(ipad.storage_capacity ?? '—')}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Status</span>
        <span>${statusBadge(ipad.status)}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Zugewiesen an</span>
        <span>${escapeHtml(assignedName(ipad))}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Zugewiesen seit</span>
        <span>${ipad.assigned_date ? formatDate(ipad.assigned_date) : '—'}</span>
      </div>
      <div class="detail-field">
        <span class="detail-key">Erfasst am</span>
        <span>${formatDate(ipad.created_at)}</span>
      </div>
    </div>

    <!-- Action buttons -->
    ${buildDetailActions(ipad, { uebergabeAccepted, termsAccepted })}

    <!-- Current documents -->
    ${buildDocumentsSection(ipad, { terms, uebergabe, rueckgabe })}

    <!-- History -->
    <h3 class="section-title" style="margin: 1.5rem 0 0.75rem">Verlauf</h3>
    ${historyHtml}
  `;
}

// Builds the history timeline HTML.
// signedReturns: signed Rückgabeprotokolle of this iPad ({ id, accepted_at }); an entry with the
// same time gets a download button.
function buildHistoryHtml(history, error, signedReturns = []) {
  if (error) {
    return `<p class="error-inline">Verlauf konnte nicht geladen werden: ${escapeHtml(error.message)}</p>`;
  }
  if (!history || history.length === 0) {
    return '<p class="empty-msg">Kein Verlauf vorhanden.</p>';
  }

  const DOWNLOADABLE = {
    terms_accepted: 'Leihvertrag herunterladen',
    schadenmeldung: 'Schadenmeldung herunterladen',
    verlustmeldung: 'Verlustmeldung herunterladen',
  };

  const entries = history.map(entry => {
    const dlLabel = DOWNLOADABLE[entry.event_type];
    const signedReturn = entry.event_type === 'returned'
      && signedReturns.find(r => new Date(r.accepted_at).getTime() === new Date(entry.changed_at).getTime());
    const dlBtn   = entry.assigned_to === DELETED_PERSON ? ''   // the documents are deleted, too
      : signedReturn
      ? `<button class="btn-history-download" data-id="${escapeHtml(signedReturn.id)}"
           onclick="downloadReturnProtocol(this.dataset.id)">↓ Rückgabeprotokoll herunterladen</button>`
      : dlLabel
      ? `<button class="btn-history-download"
           data-type="${escapeHtml(entry.event_type)}" data-at="${escapeHtml(entry.changed_at)}"
           onclick="downloadHistoryDoc(this.dataset.type, this.dataset.at)">
           ↓ ${dlLabel}
         </button>`
      : '';

    return `
      <div class="timeline-entry">
        <div class="timeline-dot"></div>
        <div class="timeline-content">
          <div class="timeline-top">
            <span class="timeline-event">${escapeHtml(EVENT_LABELS[entry.event_type] ?? entry.event_type)}</span>
            <span class="timeline-date">${formatDateTime(entry.changed_at)}</span>
          </div>
          ${entry.status      ? `<div class="timeline-detail">Status: ${statusBadge(entry.status)}</div>` : ''}
          ${entry.assigned_to ? `<div class="timeline-detail">Zugewiesen an: <strong>${escapeHtml(entry.assigned_to)}</strong></div>` : ''}
          ${entry.changed_by  ? `<div class="timeline-detail">Geändert von: ${escapeHtml(entry.changed_by)}</div>` : ''}
          ${entry.notes       ? `<div class="timeline-notes">${escapeHtml(entry.notes)}</div>` : ''}
          ${dlBtn}
        </div>
      </div>
    `;
  }).join('');

  return `<div class="timeline">${entries}</div>`;
}

// ---- Document downloads from history ----

async function downloadReturnProtocol(id) {
  const { data, error } = await supabase.from('rueckgabeprotokoll').select('*').eq('id', id).maybeSingle();
  if (error || !data) { alert(error ? 'Download fehlgeschlagen: ' + error.message : 'Datensatz nicht gefunden.'); return; }
  try { await generateRueckgabeprotokoll(data); }
  catch (e) { alert('Download fehlgeschlagen: ' + (e.message || e)); }
}

async function downloadHistoryDoc(type, changedAt) {
  const ipad = window._detailIpad;
  if (!ipad) return;

  try {
    if (type === 'terms_accepted') {
      // The contract that matches this history entry, never another one.
      const { data: row } = await supabase
        .from('terms_acceptance')
        .select('*')
        .eq('ipad_id', ipad.id)
        .eq('accepted_at', changedAt)
        .maybeSingle();
      if (!row) { alert('Datensatz nicht gefunden.'); return; }

      // Does it belong to the pupil who has the iPad now? Only then may that name be used
      // for an old row without a stored name.
      const isCurrent = !row.invalidated_at && !!ipad.assigned_pupil_id
        && new Date(row.accepted_at) >= new Date(ipad.assigned_date);
      await generateLeihvertrag(row, ipad.serial_number, isCurrent ? ipad.pupils : null);

    } else if (type === 'schadenmeldung') {
      const { data: row } = await supabase
        .from('schadenmeldung')
        .select('*')
        .eq('ipad_id', ipad.id)
        .eq('filed_at', changedAt)
        .maybeSingle();

      if (!row) { alert('Datensatz nicht gefunden.'); return; }

      await generateSchadenmeldung(reportPdfData(row, ipad.serial_number));

    } else if (type === 'verlustmeldung') {
      const { data: row } = await supabase
        .from('verlustmeldung')
        .select('*')
        .eq('ipad_id', ipad.id)
        .eq('filed_at', changedAt)
        .maybeSingle();

      if (!row) { alert('Datensatz nicht gefunden.'); return; }

      await generateVerlustmeldung(reportPdfData(row, ipad.serial_number));
    }
  } catch (e) {
    console.error('Download error:', e);
    alert('Download fehlgeschlagen: ' + (e.message || e));
  }
}

// ---- Helpers ----

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('de-DE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ════════════════════════════════════════════════════════════
// ADMIN WRITE ACTIONS
// ════════════════════════════════════════════════════════════

// ─── Modal infrastructure ────────────────────────────────────

// Inject the shared modal container once when the script loads.
(function () {
  const el = document.createElement('div');
  el.id        = 'admin-modal';
  el.className = 'admin-modal-backdrop';
  el.hidden    = true;
  el.innerHTML = `
    <div class="admin-modal-card">
      <div class="admin-modal-header">
        <span id="admin-modal-title" class="admin-modal-title"></span>
        <button class="admin-modal-close" onclick="closeAdminModal()">✕</button>
      </div>
      <div id="admin-modal-body" class="admin-modal-body"></div>
      <div id="admin-modal-error" class="admin-modal-error" hidden></div>
      <div class="admin-modal-footer">
        <button class="btn-secondary" onclick="closeAdminModal()">Abbrechen</button>
        <button class="btn-primary" id="admin-modal-submit">Bestätigen</button>
      </div>
    </div>
  `;
  document.body.appendChild(el);
}());

function _openModal(title, bodyHtml, submitLabel, submitFn) {
  document.getElementById('admin-modal-title').textContent = title;
  document.getElementById('admin-modal-body').innerHTML    = bodyHtml;
  const btn = document.getElementById('admin-modal-submit');
  btn.textContent = submitLabel;
  btn.disabled    = false;
  btn.onclick     = submitFn;
  const err = document.getElementById('admin-modal-error');
  err.hidden      = true;
  err.textContent = '';
  document.getElementById('admin-modal').hidden = false;
}

function closeAdminModal() {
  document.getElementById('admin-modal').hidden = true;
  // Empty the body: nothing shown in a dialog (for example a password) stays in the hidden page.
  document.getElementById('admin-modal-body').innerHTML = '';
  // The CSV import keeps generated passwords in memory until its dialog closes.
  if (typeof _discardImportCredentials === 'function') _discardImportCredentials();
  // Restore default footer in case _showPasswordCard replaced it.
  document.querySelector('.admin-modal-footer').innerHTML = `
    <button class="btn-secondary" onclick="closeAdminModal()">Abbrechen</button>
    <button class="btn-primary" id="admin-modal-submit">Bestätigen</button>
  `;
}

function _modalError(msg) {
  const el = document.getElementById('admin-modal-error');
  el.textContent = msg;
  el.hidden = false;
}

function _setBusy(busy, idleLabel) {
  const btn = document.getElementById('admin-modal-submit');
  btn.disabled    = busy;
  btn.textContent = busy ? 'Wird gespeichert…' : idleLabel;
}

function _adminName() {
  return document.getElementById('user-email')?.textContent || 'Admin';
}

// ─── Documents section ───────────────────────────────────────

function buildDocumentsSection(ipad, { terms, uebergabe, rueckgabe }) {
  const items = [];

  if (terms?.accepted_at) {
    items.push(`
      <div class="doc-item">
        <div class="doc-item-name">Leihvertrag</div>
        <div class="doc-item-date">${formatDate(terms.accepted_at)}</div>
        <button class="btn-doc-download" onclick="downloadCurrentLeihvertrag()">↓ Herunterladen</button>
      </div>`);
  }

  if (uebergabe?.accepted_at) {
    items.push(`
      <div class="doc-item">
        <div class="doc-item-name">Übergabeprotokoll</div>
        <div class="doc-item-date">${formatDate(uebergabe.accepted_at)}</div>
        <button class="btn-doc-download" onclick="downloadCurrentUebergabe()">↓ Herunterladen</button>
      </div>`);
  }

  if (rueckgabe) {
    const dateHtml = rueckgabe.accepted_at
      ? formatDate(rueckgabe.accepted_at)
      : '<span class="doc-pending">Ausstehend</span>';
    items.push(`
      <div class="doc-item">
        <div class="doc-item-name">Rückgabeprotokoll</div>
        <div class="doc-item-date">${dateHtml}</div>
        <button class="btn-doc-download" onclick="downloadCurrentRueckgabe()">↓ Herunterladen</button>
      </div>`);
  }

  if (items.length === 0) return '';

  return `
    <h3 class="section-title" style="margin: 1.5rem 0 0.75rem">Dokumente</h3>
    <div class="doc-grid">${items.join('')}</div>
  `;
}

async function downloadCurrentLeihvertrag() {
  const ipad  = window._detailIpad;
  const terms = window._detailTerms;
  if (!terms) return;
  try {
    // _detailTerms is the active contract, so it belongs to the current pupil.
    await generateLeihvertrag(terms, ipad.serial_number, ipad.pupils);
  } catch (e) { alert('Download fehlgeschlagen: ' + (e.message || e)); }
}

async function downloadCurrentUebergabe() {
  const ue = window._detailUebergabe;
  if (!ue) return;
  try { await generateUebergabeprotokoll(ue); }
  catch (e) { alert('Download fehlgeschlagen: ' + (e.message || e)); }
}

async function downloadCurrentRueckgabe() {
  const rg = window._detailRueckgabe;
  if (!rg) return;
  try { await generateRueckgabeprotokoll(rg); }
  catch (e) { alert('Download fehlgeschlagen: ' + (e.message || e)); }
}

// ─── Action buttons ──────────────────────────────────────────

function buildDetailActions(ipad, flags = {}) {
  const isAssigned      = !!(ipad.assigned_pupil_id || ipad.assigned_staff_id);
  const isAssignedPupil = !!ipad.assigned_pupil_id;
  const s = ipad.status;

  const canAssign    = !isAssigned && !['lost', 'stolen', 'decommissioned'].includes(s);
  const canUebergabe = isAssignedPupil && s === 'terms_pending' && flags.termsAccepted && !flags.uebergabeAccepted;
  const canProtocol  = isAssignedPupil && s === 'in_use';
  const canSchaden   = s !== 'decommissioned';
  const canVerlust   = !['lost', 'stolen', 'decommissioned'].includes(s);

  const _row = (label, onclick, mod = '') =>
    `<button class="action-row ${mod}" onclick="${onclick}">
       <span class="action-row-label">${label}</span>
       <span class="action-row-chevron">›</span>
     </button>`;

  const _section = (label, rows) => {
    const content = rows.filter(Boolean).join('');
    if (!content) return '';
    return `
      <div class="action-group">
        ${label ? `<div class="action-group-label">${label}</div>` : ''}
        <div class="action-group-rows">${content}</div>
      </div>`;
  };

  // Section 1 — Status (no label, prominent).
  const sectionStatus = _section('',
    [_row('Status ändern', 'openStatusModal()', 'action-row-primary')]
  );

  // Section 2 — Aktionen: assign side OR return side.
  const flowRows = isAssigned
    ? [
        _row('Zuweisung aufheben', 'openRemoveOwnerModal()', 'action-row-destructive'),
        canUebergabe ? _row('Übergabeprotokoll',  'openUebergabeModal()') : '',
        canProtocol  ? _row('Rückgabeprotokoll',  'openRueckgabeModal()') : '',
      ]
    : [
        canAssign ? _row('Zuweisen', 'openAssignModal()') : '',
      ];
  const sectionAktionen = _section('Aktionen', flowRows);

  // Section 3 — Meldungen.
  const sectionMeldungen = _section('Meldungen', [
    canSchaden ? _row('Schadenmeldung', 'openAdminSchadenModal()', 'action-row-warning')     : '',
    canVerlust ? _row('Verlustmeldung', 'openAdminVerlustModal()', 'action-row-destructive') : '',
  ]);

  // Section 4 — Sicherheit.
  const sectionSicherheit = _section('Sicherheit', [
    isAssignedPupil ? _row('Passwort zurücksetzen', 'openResetPortalPasswordModal()') : '',
  ]);

  return `
    <h3 class="section-title" style="margin: 1.5rem 0 0.75rem">Aktionen</h3>
    <div class="action-table">
      ${sectionStatus}
      ${sectionMeldungen}
      ${sectionAktionen}
      ${sectionSicherheit}
    </div>
  `;
}

// ─── 1. Assign ───────────────────────────────────────────────

async function openAssignModal() {
  _openModal('iPad zuweisen', `
    <div class="admin-form-group">
      <label>Zuweisen an</label>
      <select id="md-type" onchange="_loadPersonList()">
        <option value="pupil">Schüler/in</option>
        <option value="staff">Lehrkraft</option>
      </select>
    </div>
    <div id="md-existing-section">
      <div class="admin-form-group">
        <label>Person</label>
        <div id="md-person-picker"><p class="loading-msg">Wird geladen…</p></div>
      </div>
      <div style="margin-top:-0.4rem;text-align:right;margin-bottom:0.75rem">
        <button type="button" class="btn-link" style="font-size:0.8rem"
          onclick="_showNewPersonFields(true)">+ Neu anlegen</button>
      </div>
    </div>
    <div id="md-new-section" hidden>
      <div style="margin-bottom:0.75rem">
        <button type="button" class="btn-link" style="font-size:0.8rem"
          onclick="_showNewPersonFields(false)">← Aus Liste wählen</button>
      </div>
      <div class="admin-form-group">
        <label>Vorname</label>
        <input type="text" id="md-new-first" placeholder="Vorname">
      </div>
      <div class="admin-form-group">
        <label>Nachname</label>
        <input type="text" id="md-new-last" placeholder="Nachname">
      </div>
      <div class="admin-form-group" id="md-new-address-row">
        <label>Adresse (optional)</label>
        <input type="text" id="md-new-address" placeholder="Straße, PLZ Ort">
      </div>
      <div class="admin-form-group" id="md-new-kuerzel-row" hidden>
        <label>Kürzel</label>
        <input type="text" id="md-new-kuerzel" placeholder="z. B. MUS">
      </div>
    </div>
  `, 'Zuweisen', submitAssign);
  await _loadPersonList();
}

function _showNewPersonFields(show) {
  document.getElementById('md-existing-section').hidden = show;
  document.getElementById('md-new-section').hidden      = !show;
  const type = document.getElementById('md-type')?.value;
  const addrRow   = document.getElementById('md-new-address-row');
  const kuerzelRow = document.getElementById('md-new-kuerzel-row');
  if (addrRow)    addrRow.hidden    = (type !== 'pupil');
  if (kuerzelRow) kuerzelRow.hidden = (type !== 'staff');
}

async function _loadPersonList() {
  // Reset to existing-person view when type changes.
  const existSection = document.getElementById('md-existing-section');
  const newSection   = document.getElementById('md-new-section');
  if (existSection) existSection.hidden = false;
  if (newSection)   newSection.hidden   = true;

  const type    = document.getElementById('md-type')?.value;
  const pickerEl = document.getElementById('md-person-picker');
  const section = document.getElementById('md-uebergabe-section');
  if (!pickerEl) return;
  if (section) section.hidden = (type !== 'pupil');
  pickerEl.innerHTML = '<p class="loading-msg">Wird geladen…</p>';

  // Load everyone of the chosen group (paged), then let the admin search in the list.
  // Pupils are told apart by their address, staff by their Kürzel.
  let items;
  if (type === 'pupil') {
    const { data } = await fetchAllRows(() => supabase.from('pupils').select('id,first_name,last_name,address').eq('is_active', true).order('last_name').order('first_name').order('id'));
    items = (data || []).map(p => ({ id: p.id, label: `${p.last_name}, ${p.first_name}`, sub: p.address || '' }));
  } else {
    const { data } = await fetchAllRows(() => supabase.from('staff').select('id,first_name,last_name,kuerzel').eq('is_active', true).order('last_name').order('first_name').order('id'));
    items = (data || []).map(s => ({ id: s.id, label: `${s.last_name}, ${s.first_name}`, sub: s.kuerzel || '' }));
  }
  // The picker keeps the selected id in <input id="md-person">, which submitAssign() reads.
  createPersonPicker('md-person-picker', { items });
}

// Invalidates all active terms_acceptance rows for an iPad.
// Called whenever an iPad is freed (return, status change, or reassignment).
// `step` tells the message which advice to show. Zero changed rows is normal here
// (nothing was signed yet), so only a real error counts as failed.
function _invalidateTerms(step, ipadId, now) {
  return runFollowUp(step, () => supabase.from('terms_acceptance')
    .update({ invalidated_at: now })
    .eq('ipad_id', ipadId)
    .is('invalidated_at', null));
}

// Gives the portal account a new password that nobody knows, so that the previous
// pupil can no longer log in.
function _lockPortalAccount(serialNumber) {
  return runFollowUp('password', async () => {
    const { data, error } = await supabase.functions.invoke(
      'create-ipad-account', { body: { serial_number: serialNumber } });
    return { error: error || (data?.password ? null : new Error('No password in the answer')) };
  });
}

function _toggleRow(selectId, showValue, rowId, showValue2) {
  const val = document.getElementById(selectId)?.value;
  const row = document.getElementById(rowId);
  if (row) row.hidden = (val !== showValue && val !== showValue2);
}

// Saves a change of the iPad only if it still has the person and the status shown on this page.
// The condition is part of the UPDATE, so of two admins at the same moment exactly one succeeds.
async function _updateIpadIfUnchanged(ipad, update) {
  let query = supabase.from('ipads').update(update).eq('id', ipad.id).eq('status', ipad.status);
  for (const column of ['assigned_pupil_id', 'assigned_staff_id']) {
    query = ipad[column] ? query.eq(column, ipad[column]) : query.is(column, null);
  }
  const { data, error } = await query.select('id');
  return { error, changedMeanwhile: !error && data.length === 0 };
}

// Somebody else was faster: nothing was saved. Shows the current state and says so.
async function _reportChangedMeanwhile(extra = '') {
  closeAdminModal();
  await renderIpadDetail();
  alert('Dieses iPad wurde inzwischen von jemand anderem geändert. Es wurde nichts gespeichert. '
      + 'Die Seite zeigt jetzt den aktuellen Stand.' + extra);
}

async function submitAssign() {
  const type  = document.getElementById('md-type')?.value;
  const isNew = !document.getElementById('md-new-section')?.hidden;

  let personId;

  if (isNew) {
    const firstName = document.getElementById('md-new-first')?.value.trim();
    const lastName  = document.getElementById('md-new-last')?.value.trim();
    if (!firstName || !lastName) { _modalError('Vor- und Nachname sind Pflichtfelder.'); return; }
    _setBusy(true, 'Zuweisen');
    const newRow = { first_name: firstName, last_name: lastName };
    if (type === 'pupil') newRow.address = document.getElementById('md-new-address')?.value.trim() || null;
    else newRow.kuerzel = document.getElementById('md-new-kuerzel')?.value.trim() || null;
    const { data: created, error: ce } = await supabase
      .from(type === 'pupil' ? 'pupils' : 'staff')
      .insert(newRow).select('id').single();
    if (ce) { _setBusy(false, 'Zuweisen'); _modalError('Fehler beim Anlegen: ' + (type === 'staff' ? kuerzelErrorText(ce, newRow.kuerzel) : ce.message)); return; }
    personId = created.id;
  } else {
    personId = document.getElementById('md-person')?.value;
    if (!personId) { _modalError('Bitte eine Person auswählen.'); return; }
    _setBusy(true, 'Zuweisen');
  }

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();

  const { data: person } = type === 'pupil'
    ? await supabase.from('pupils').select('first_name,last_name,address').eq('id', personId).single()
    : await supabase.from('staff').select('first_name,last_name,kuerzel').eq('id', personId).single();

  const personName = person ? `${person.first_name} ${person.last_name}` : personId;

  const update = type === 'pupil'
    ? { assigned_pupil_id: personId, assigned_staff_id: null, assigned_date: now, status: 'terms_pending' }
    : { assigned_staff_id: personId, assigned_pupil_id: null, assigned_date: now, status: 'in_use' };

  const { error, changedMeanwhile } = await _updateIpadIfUnchanged(ipad, update);
  if (error) { _setBusy(false, 'Zuweisen'); _modalError('Fehler: ' + error.message); return; }
  if (changedMeanwhile) {
    // A person typed in here is already saved: say so, so that nobody is created twice.
    await _reportChangedMeanwhile(isNew
      ? `\n\n${personName} ist jetzt angelegt und kann aus der Liste gewählt werden.` : '');
    return;
  }

  const steps = await Promise.all([
    _invalidateTerms('terms_assign', ipad.id, now),
    addHistory({
      ipad_id: ipad.id, event_type: 'assignment', status: update.status,
      assigned_to: personName, changed_by: adminName, changed_at: now,
      notes: `Zugewiesen an: ${personName}`,
    }),
  ]);

  // The assignment is saved: refresh the page now, so it is already current behind the
  // modal and however the password card is closed (Verstanden, ✕ or Abbrechen).
  renderIpadDetail();
  reportFailedSteps(steps);   // before the password card, so the card stays on screen last

  // ── Create / reset the iPad portal account ──────────────────
  // Only needed for pupil assignments — staff don't use the portal.
  if (type === 'pupil') {
    const { data: fnData, error: fnError } = await supabase.functions.invoke(
      'create-ipad-account',
      { body: { serial_number: ipad.serial_number } }
    )

    if (fnError || !fnData?.password) {
      // Assignment was saved — just warn, don't block.
      // For non-2xx answers the real message is in the response body.
      // Read as text first (it may not be JSON, e.g. a platform error), then try to parse it.
      const rawBody = await fnError?.context?.text?.().catch(() => null);
      let detail = null;
      try { detail = JSON.parse(rawBody); } catch { detail = rawBody ? { error: rawBody } : null; }
      console.error('Account function error:', fnError?.context?.status, rawBody, fnError || fnData)
      closeAdminModal();
      alert('Zuweisung gespeichert, aber Passwort konnte nicht generiert werden.\nBitte manuell in Supabase Auth nachsehen.' + (detail?.error ? '\n\n' + detail.error : ''));
      return;
    }

    _showPasswordCard(ipad, fnData.password, personName, closeAdminModal);
    return;
  }

  closeAdminModal();
}

// ─── 2. Remove owner ─────────────────────────────────────────
// Clears the assignment, resets the portal password, invalidates terms.
// Does NOT create a Rückgabeprotokoll — that is a separate explicit action.

async function openRemoveOwnerModal() {
  const ipad     = window._detailIpad;
  const prevName = assignedName(ipad);

  // Check the state of the Rückgabeprotokoll before showing the confirmation.
  const { data: rg } = await supabase
    .from('rueckgabeprotokoll')
    .select('accepted_at')
    .eq('ipad_id', ipad.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let warningHtml = '';

  if (!rg) {
    warningHtml = `
      <div class="admin-modal-warn">
        ⚠️ Kein Rückgabeprotokoll vorhanden.<br>
        Bitte erstellen Sie zuerst ein Rückgabeprotokoll und warten Sie auf die Unterschrift
        des Schülers / der Schülerin, bevor Sie die Zuweisung aufheben.
      </div>`;
  } else if (!rg.accepted_at) {
    warningHtml = `
      <div class="admin-modal-warn">
        ⚠️ Das Rückgabeprotokoll wurde noch nicht unterschrieben.<br>
        Warten Sie auf die digitale Bestätigung durch den Schüler / die Schülerin,
        bevor Sie die Zuweisung aufheben.
      </div>`;
  } else {
    warningHtml = `
      <div class="admin-modal-ok">
        ✓ Rückgabeprotokoll wurde unterschrieben.
      </div>`;
  }

  _openModal('Zuweisung aufheben', `
    ${warningHtml}
    <p style="font-size:0.9rem;margin-top:0.9rem">
      Zuweisung von <strong>${escapeHtml(prevName)}</strong> aufheben?<br>
      <span style="color:var(--text-muted);font-size:0.82rem">
        Der Portalzugang wird gesperrt und der Leihvertrag wird zurückgesetzt.
      </span>
    </p>
  `, 'Trotzdem aufheben', submitRemoveOwner);
}

async function submitRemoveOwner() {
  _setBusy(true, 'Zuweisung aufheben');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();
  const prevName  = assignedName(ipad);

  const { error, changedMeanwhile } = await _updateIpadIfUnchanged(ipad,
    { assigned_pupil_id: null, assigned_staff_id: null, assigned_date: null, status: 'available' });
  if (error) { _setBusy(false, 'Zuweisung aufheben'); _modalError('Fehler: ' + error.message); return; }
  if (changedMeanwhile) { await _reportChangedMeanwhile(); return; }

  const steps = await Promise.all([
    _invalidateTerms('terms_remove', ipad.id, now),
    _lockPortalAccount(ipad.serial_number),
    addHistory({
      ipad_id: ipad.id, event_type: 'returned', status: ipad.status,
      pupil_id: ipad.assigned_pupil_id, staff_id: ipad.assigned_staff_id, changed_by: adminName, changed_at: now,
      notes: `Zuweisung aufgehoben: ${prevName}`,
    }),
  ]);

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps(steps);
}

// ─── 3. Übergabeprotokoll ─────────────────────────────────────
// Admin creates this explicitly when physically handing over the iPad.
// The pupil then signs it on the portal.

function openUebergabeModal() {
  const adminName = _adminName();
  _openModal('Übergabeprotokoll erstellen', `
    <div class="admin-form-group">
      <label>Zustand</label>
      <select id="md-ue-condition" onchange="_toggleRow('md-ue-condition','mit_maengeln','md-ue-maengel-row')">
        <option value="neuwertig">Neuwertig</option>
        <option value="ohne_maengel">Ohne Mängel</option>
        <option value="mit_maengeln">Mit folgenden Mängeln</option>
      </select>
    </div>
    <div class="admin-form-group" id="md-ue-maengel-row" hidden>
      <label>Mängelbeschreibung</label>
      <textarea id="md-ue-maengel" rows="3"></textarea>
    </div>
    <div class="admin-form-group">
      <label>Weiteres Zubehör (optional)</label>
      <input type="text" id="md-ue-notes" placeholder="z. B. Apple Pencil, Hülle">
    </div>
    <div class="admin-form-group">
      <label>Ausgehändigt von (Kürzel)</label>
      <input type="text" id="md-ue-kurzel" value="${escapeHtml(localStorage.getItem('schulasset_kurzel') || adminName.split('@')[0])}">
    </div>
  `, 'Protokoll erstellen', submitUebergabe);
}

async function submitUebergabe() {
  _setBusy(true, 'Protokoll erstellen');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();
  const pupilName = assignedName(ipad);
  const condition = document.getElementById('md-ue-condition')?.value || 'neuwertig';

  const { error } = await supabase.from('uebergabeprotokoll').insert({
    ipad_id:       ipad.id,
    serial_number: ipad.serial_number,
    pupil_name:    pupilName,
    kurzel:        (() => { const k = document.getElementById('md-ue-kurzel')?.value.trim() || adminName.split('@')[0]; localStorage.setItem('schulasset_kurzel', k); return k; })(),
    condition,
    maengel:       condition === 'mit_maengeln' ? (document.getElementById('md-ue-maengel')?.value.trim() || null) : null,
    notes:         document.getElementById('md-ue-notes')?.value.trim() || null,
  });

  if (error) { _setBusy(false, 'Protokoll erstellen'); _modalError('Fehler: ' + error.message); return; }

  // The history row shows the status the iPad really has.
  const statusStep  = await saveIpadStatus('status_handover', ipad.id, 'handover_pending');
  const historyStep = await addHistory({
    ipad_id: ipad.id, event_type: 'assignment', status: statusStep.ok ? 'handover_pending' : ipad.status,
    assigned_to: pupilName, changed_by: adminName, changed_at: now,
    notes: `Übergabeprotokoll erstellt — wartet auf Bestätigung durch Schüler/in`,
  });

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps([statusStep, historyStep]);
}

// ─── 4. Rückgabeprotokoll ─────────────────────────────────────
// Admin creates this explicitly when the pupil returns the iPad.
// The pupil signs it on the portal before the admin clears the assignment.

// Checklist of the accessories, also used by views/leaver-return.js. Nothing is ticked in
// advance, so that every part is really checked. `missing` = codes of a prepared protocol.
function accessoryChecklistHtml(missing) {
  return `
    <div class="admin-form-group">
      <label>Zurückgegebenes Zubehör (bitte jedes Teil prüfen)</label>
      <div class="admin-check-group">
        ${ACCESSORIES.map(a => `<label><input type="checkbox" name="rg-accessory" value="${a.code}"
          ${Array.isArray(missing) && !missing.includes(a.code) ? 'checked' : ''}> ${a.label}</label>`).join('')}
      </div>
    </div>`;
}

// Codes of the parts that are not ticked.
function readMissingAccessories() {
  const returned = [...document.querySelectorAll('input[name="rg-accessory"]:checked')].map(el => el.value);
  return ACCESSORIES.map(a => a.code).filter(code => !returned.includes(code));
}

// A part that is not ticked may be missing or just forgotten, so ask.
function confirmMissingAccessories(missing) {
  return missing.length === 0
    || confirm(`Nicht zurückgegeben: ${accessoryLabels(missing).join(', ')}.\n\nIst das richtig? So steht es dann im Protokoll.`);
}

function openRueckgabeModal() {
  const adminName = _adminName();
  _openModal('Rückgabeprotokoll erstellen', `
    ${accessoryChecklistHtml()}
    <div class="admin-form-group">
      <label>Zustand</label>
      <select id="md-rg-condition" onchange="_toggleRgRows()">
        <option value="ohne_maengel">Ohne Mängel</option>
        <option value="mit_maengeln">Funktionstüchtig, mit Mängeln</option>
        <option value="defekt">Defekt</option>
      </select>
    </div>
    <div class="admin-form-group" id="md-rg-maengel-row" hidden>
      <label>Mängelbeschreibung</label>
      <textarea id="md-rg-maengel" rows="3"></textarea>
    </div>
    <div class="admin-form-group" id="md-rg-defekt-row" hidden>
      <label>Beschreibung des Defekts</label>
      <textarea id="md-rg-defekt" rows="3"></textarea>
    </div>
    <div class="admin-form-group">
      <label>Weiteres Zubehör (optional)</label>
      <input type="text" id="md-rg-notes">
    </div>
    <div class="admin-form-group">
      <label>Abgenommen von (Kürzel)</label>
      <input type="text" id="md-rg-kurzel" value="${escapeHtml(localStorage.getItem('schulasset_kurzel') || adminName.split('@')[0])}">
    </div>
  `, 'Protokoll erstellen', submitRueckgabe);
}

function _toggleRgRows() {
  const val = document.getElementById('md-rg-condition')?.value;
  const mr  = document.getElementById('md-rg-maengel-row');
  const dr  = document.getElementById('md-rg-defekt-row');
  if (mr) mr.hidden = (val === 'ohne_maengel');
  if (dr) dr.hidden = (val !== 'defekt');
}

async function submitRueckgabe() {
  const missing = readMissingAccessories();
  if (!confirmMissingAccessories(missing)) return;
  _setBusy(true, 'Protokoll erstellen');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();
  const pupilName = assignedName(ipad);
  const condition = document.getElementById('md-rg-condition')?.value || 'ohne_maengel';

  const { error } = await supabase.from('rueckgabeprotokoll').insert({
    ipad_id:             ipad.id,
    serial_number:       ipad.serial_number,
    pupil_id:            ipad.assigned_pupil_id,
    pupil_name:          pupilName,
    missing_items:       missing,
    kurzel:              (() => { const k = document.getElementById('md-rg-kurzel')?.value.trim() || adminName.split('@')[0]; localStorage.setItem('schulasset_kurzel', k); return k; })(),
    condition,
    maengel:             condition !== 'ohne_maengel' ? (document.getElementById('md-rg-maengel')?.value.trim() || null) : null,
    defekt_beschreibung: condition === 'defekt'       ? (document.getElementById('md-rg-defekt')?.value.trim()  || null) : null,
    notes:               document.getElementById('md-rg-notes')?.value.trim() || null,
  });

  if (error) { _setBusy(false, 'Protokoll erstellen'); _modalError('Fehler: ' + error.message); return; }

  const historyStep = await addHistory({
    ipad_id: ipad.id, event_type: 'returned', status: ipad.status,
    assigned_to: pupilName, changed_by: adminName, changed_at: now,
    notes: `Rückgabeprotokoll erstellt — wartet auf Bestätigung durch Schüler/in`,
  });

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps([historyStep]);
}

// ─── 6. Status change ────────────────────────────────────────

function openStatusModal() {
  const ipad    = window._detailIpad;
  const options = Object.entries(STATUS_CONFIG)
    .filter(([, c]) => !c.auto)
    .map(([v, c]) => `<option value="${v}" ${v === ipad.status ? 'selected' : ''}>${c.label}</option>`)
    .join('');

  _openModal('Status ändern', `
    <div class="admin-form-group">
      <label>Neuer Status</label>
      <select id="md-status" onchange="_toggleEigenreparaturFields()">${options}</select>
    </div>
    <div id="md-eigenreparatur-fields" hidden>
      <div class="admin-form-group">
        <label>Durchgeführte Maßnahmen</label>
        <div class="admin-check-group">
          <label><input type="checkbox" name="md-eigen" value="Software-Update"> Software-Update</label>
          <label><input type="checkbox" name="md-eigen" value="Zurücksetzen"> Zurücksetzen</label>
          <label><input type="checkbox" name="md-eigen" value="Datenlöschung (Wipe)"> Datenlöschung (Wipe)</label>
          <label><input type="checkbox" name="md-eigen" value="Intune-Anmeldung"> Intune-Anmeldung</label>
        </div>
      </div>
      <div class="admin-form-group">
        <label>Sonstiges</label>
        <input type="text" id="md-eigen-other" placeholder="Weitere Maßnahmen…">
      </div>
    </div>
  `, 'Speichern', submitStatusChange);

  // Show fields immediately if eigenreparatur is already the current status.
  _toggleEigenreparaturFields();
}

function _toggleEigenreparaturFields() {
  const val    = document.getElementById('md-status')?.value;
  const fields = document.getElementById('md-eigenreparatur-fields');
  if (fields) fields.hidden = (val !== 'eigenreparatur');
}

// Statuses that sever the pupil/staff assignment.
// Repairs keep the assignment (per business rules); these do not.
const SEVERS_ASSIGNMENT = new Set(['available', 'to_be_erased', 'decommissioned']);

async function submitStatusChange() {
  const newStatus = document.getElementById('md-status')?.value;
  if (!newStatus) return;
  _setBusy(true, 'Speichern');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();
  const prevName  = assignedName(ipad);
  const isAssigned = ipad.assigned_pupil_id || ipad.assigned_staff_id;
  const shouldSever = SEVERS_ASSIGNMENT.has(newStatus) && isAssigned;

  const update = shouldSever
    ? { status: newStatus, assigned_pupil_id: null, assigned_staff_id: null }
    : { status: newStatus };

  const { error, changedMeanwhile } = await _updateIpadIfUnchanged(ipad, update);
  if (error) { _setBusy(false, 'Speichern'); _modalError('Fehler: ' + error.message); return; }
  if (changedMeanwhile) { await _reportChangedMeanwhile(); return; }

  let statusNote = `Status: "${STATUS_CONFIG[ipad.status]?.label}" → "${STATUS_CONFIG[newStatus]?.label}"`;
  if (newStatus === 'eigenreparatur') {
    const checked = [...document.querySelectorAll('input[name="md-eigen"]:checked')].map(el => el.value);
    const other   = document.getElementById('md-eigen-other')?.value.trim();
    if (other) checked.push(other);
    if (checked.length > 0) statusNote += ` — ${checked.join(', ')}`;
  }

  const steps = [await addHistory({
    ipad_id: ipad.id, event_type: 'status_change', status: newStatus,
    changed_by: adminName, changed_at: now,
    notes: statusNote,
  })];

  if (shouldSever) {
    steps.push(...await Promise.all([
      _invalidateTerms('terms_remove', ipad.id, now),
      _lockPortalAccount(ipad.serial_number),
      addHistory({
        ipad_id: ipad.id, event_type: 'returned', status: newStatus,
        pupil_id: ipad.assigned_pupil_id, staff_id: ipad.assigned_staff_id, changed_by: adminName, changed_at: now,
        notes: `Zuweisung aufgehoben (Statusänderung): ${prevName}`,
      }),
    ]));
  }

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps(steps);
}

// ─── Reports: whom they concern ──────────────────────────────
// Stored with every damage and loss report, so that its PDF names the same people also after
// the iPad was passed on. The guardian comes from the valid Leihvertrag (pupils only).
// Throws if that cannot be loaded: a report must not be saved with an unnoticed gap.

async function _reportPeople(ipad) {
  const person = ipad.pupils || ipad.staff;
  let guardian = null;

  if (ipad.pupils) {
    const { data, error } = await supabase
      .from('terms_acceptance')
      .select('erz_first_name, erz_last_name, erz_address')
      .eq('ipad_id', ipad.id)
      .is('invalidated_at', null)
      .order('accepted_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    guardian = data;
  }

  return {
    person_first_name: person?.first_name       || null,
    person_last_name:  person?.last_name        || null,
    erz_first_name:    guardian?.erz_first_name || null,
    erz_last_name:     guardian?.erz_last_name  || null,
    erz_address:       guardian?.erz_address    || null,
  };
}

// For the two dialogs: returns the people, or null after showing a message in the open dialog.
async function _reportPeopleOrMessage(ipad) {
  try {
    return await _reportPeople(ipad);
  } catch (e) {
    console.error('Guardian data could not be loaded:', e);
    _setBusy(false, 'Meldung speichern');
    _modalError('Die Daten der Erziehungsberechtigten konnten nicht geladen werden. Es wurde nichts gespeichert. Bitte erneut versuchen.');
    return null;
  }
}

// ─── 7. Admin Schadenmeldung ─────────────────────────────────

function openAdminSchadenModal() {
  _openModal('Schadenmeldung', `
    <div class="admin-form-group">
      <label>Art des Schadens</label>
      <div class="admin-radio-group">
        <label><input type="radio" name="md-dmg" value="screen"> Display</label>
        <label><input type="radio" name="md-dmg" value="water">  Wasserschaden</label>
        <label><input type="radio" name="md-dmg" value="other">  Sonstiges</label>
      </div>
    </div>
    <div class="admin-form-group">
      <label>Beschreibung des Schadens</label>
      <textarea id="md-s-desc" rows="4"></textarea>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem">
      <div class="admin-form-group">
        <label>Eingetreten am</label>
        <input type="date" id="md-s-ein">
      </div>
      <div class="admin-form-group">
        <label>Entdeckt am (falls abw.)</label>
        <input type="date" id="md-s-ent">
      </div>
    </div>
    <div class="admin-form-group">
      <label>Schadensverursacher/in (falls abweichend)</label>
      <input type="text" id="md-s-perp">
    </div>
  `, 'Meldung speichern', submitAdminSchaden);
}

async function submitAdminSchaden() {
  const typeEl = document.querySelector('input[name="md-dmg"]:checked');
  const desc   = document.getElementById('md-s-desc')?.value.trim();
  if (!typeEl || !desc) { _modalError('Bitte Art des Schadens und Beschreibung ausfüllen.'); return; }
  _setBusy(true, 'Meldung speichern');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();
  const filedBy   = assignedName(ipad) !== '—' ? assignedName(ipad) : adminName;

  const people = await _reportPeopleOrMessage(ipad);
  if (!people) return;

  const { error } = await supabase.from('schadenmeldung').insert({
    ...people,
    ipad_id:           ipad.id,
    damage_type:       typeEl.value,
    description:       desc,
    filed_by:          filedBy,
    filed_at:          now,
    datum_eingetreten: document.getElementById('md-s-ein')?.value  || null,
    datum_entdeckt:    document.getElementById('md-s-ent')?.value  || null,
    perpetrator:       document.getElementById('md-s-perp')?.value.trim() || null,
    pdf_url:           null,
  });
  if (error) { _setBusy(false, 'Meldung speichern'); _modalError('Fehler: ' + error.message); return; }

  const historyStep = await addHistory({
    ipad_id: ipad.id, event_type: 'schadenmeldung', status: ipad.status,
    assigned_to: assignedName(ipad), changed_by: adminName, changed_at: now,
    notes: `Schaden gemeldet (Admin): ${typeEl.value} — ${desc}`,
  });

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps([historyStep]);
}

// ─── 5. Reset portal password ────────────────────────────────

async function openResetPortalPasswordModal() {
  const ipad = window._detailIpad;
  _openModal('Portalpasswort zurücksetzen', `
    <p style="font-size:0.9rem;color:var(--text-secondary)">
      Ein neues Passwort für den Portalzugang von
      <strong>${escapeHtml(assignedName(ipad))}</strong> generieren?<br>
      <span style="color:var(--text-muted);font-size:0.82rem">
        Das alte Passwort wird sofort ungültig.
      </span>
    </p>
  `, 'Neues Passwort generieren', submitResetPortalPassword);
}

async function submitResetPortalPassword() {
  _setBusy(true, 'Neues Passwort generieren');

  const ipad = window._detailIpad;

  const { data: fnData, error: fnError } = await supabase.functions.invoke(
    'create-ipad-account',
    { body: { serial_number: ipad.serial_number } }
  );

  if (fnError || !fnData?.password) {
    _setBusy(false, 'Neues Passwort generieren');
    _modalError('Fehler beim Zurücksetzen des Passworts. Bitte in Supabase Auth nachsehen.');
    return;
  }

  _showPasswordCard(ipad, fnData.password, assignedName(ipad), closeAdminModal);
}

// ─── 8. Admin Verlustmeldung ──────────────────────────────────

function openAdminVerlustModal() {
  _openModal('Verlustmeldung', `
    <div class="admin-form-group">
      <label>Datum des Verlusts</label>
      <input type="date" id="md-v-date">
    </div>
    <div class="admin-form-group">
      <label>Wie ist es passiert?</label>
      <textarea id="md-v-circ" rows="4"></textarea>
    </div>
    <div class="admin-form-group">
      <label>Letzter bekannter Verbleib</label>
      <input type="text" id="md-v-ort">
    </div>
    <div class="admin-form-group">
      <label>Verlust bemerkt am</label>
      <input type="date" id="md-v-bemerkt">
    </div>
    <div class="admin-form-group">
      <label>Aktenzeichen (optional)</label>
      <input type="text" id="md-v-police">
    </div>
    <div class="admin-form-group">
      <label>Notizen (optional)</label>
      <textarea id="md-v-notitzen" rows="2"></textarea>
    </div>
  `, 'Meldung speichern', submitAdminVerlust);
}

async function submitAdminVerlust() {
  const date = document.getElementById('md-v-date')?.value;
  const circ = document.getElementById('md-v-circ')?.value.trim();
  if (!date || !circ) { _modalError('Bitte Datum und Umstände ausfüllen.'); return; }
  _setBusy(true, 'Meldung speichern');

  const ipad      = window._detailIpad;
  const now       = new Date().toISOString();
  const adminName = _adminName();

  const people = await _reportPeopleOrMessage(ipad);
  if (!people) return;

  const { error } = await supabase.from('verlustmeldung').insert({
    ...people,
    ipad_id:              ipad.id,
    date_of_loss:         date,
    circumstances:        circ,
    ort_verlust:          document.getElementById('md-v-ort')?.value.trim()     || null,
    datum_bemerkt:        document.getElementById('md-v-bemerkt')?.value        || null,
    police_report_number: document.getElementById('md-v-police')?.value.trim() || null,
    notitzen:             document.getElementById('md-v-notitzen')?.value.trim()|| null,
    filed_by:             adminName,
    filed_at:             now,
    pdf_url:              null,
  });
  if (error) { _setBusy(false, 'Meldung speichern'); _modalError('Fehler: ' + error.message); return; }

  // The history must only say "Verloren" if the status was really changed.
  const steps = [await saveIpadStatus('status_lost', ipad.id, 'lost')];
  const statusSaved = steps[0].ok;

  steps.push(await addHistory({
    ipad_id: ipad.id, event_type: 'verlustmeldung', status: statusSaved ? 'lost' : ipad.status,
    assigned_to: assignedName(ipad), changed_by: adminName, changed_at: now,
    notes: `Verlust gemeldet (Admin): ${date}`,
  }));
  if (statusSaved) {
    steps.push(await addHistory({
      ipad_id: ipad.id, event_type: 'status_change', status: 'lost',
      changed_by: adminName, changed_at: now,
      notes: 'Status automatisch auf "Verloren" gesetzt durch Verlustmeldung',
    }));
  }

  closeAdminModal();
  await renderIpadDetail();
  reportFailedSteps(steps);
}

// ─── Password card helper ─────────────────────────────────────────
// Shows credentials in the modal + populates the print card.

// The function the "Verstanden" button runs. Kept in a variable (not written into the
// button's HTML as source text) so it keeps working when the callback uses other functions.
let _passwordCardOnClose = null;

function _finishPasswordCard() {
  const callback = _passwordCardOnClose;
  _passwordCardOnClose = null;
  if (callback) callback();
}

// Prints the card only with the school on it.
async function printAccessCard() {
  try {
    await loadSchool();
    await showSchool();
    await document.querySelector('.print-logo').decode().catch(() => {});   // the picture has to be there
  } catch (e) { alert(e.message); return; }
  window.print();
}

function _showPasswordCard(ipad, password, pupilName, onClose) {
  _passwordCardOnClose = onClose;
  const base    = window.location.origin + window.location.pathname.replace(/[^/]*$/, '');
  const loginUrl = buildQrLoginUrl(base, ipad.serial_number, password);   // credentials after the # (qr-login-url.js)

  document.getElementById('admin-modal-title').textContent = 'Zugangsdaten Schülerportal';
  document.getElementById('admin-modal-body').innerHTML = `
    <p style="font-size:0.875rem;color:var(--text-secondary);margin-bottom:1rem">
      Zugangsdaten für <strong>${escapeHtml(pupilName)}</strong>:
    </p>
    <div style="background:#F6F9FC;border:1.5px solid var(--border);border-radius:8px;padding:0.9rem;margin-bottom:0.6rem">
      <div style="font-size:0.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:0.3rem">Benutzername (Seriennummer)</div>
      <div style="font-family:monospace;font-size:1rem;font-weight:700;color:var(--text-primary)">${escapeHtml(ipad.serial_number)}</div>
    </div>
    <div style="background:#F0FDF4;border:1.5px solid #BBF7D0;border-radius:8px;padding:0.9rem;margin-bottom:0.75rem">
      <div style="font-size:0.7rem;font-weight:700;color:#16a34a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:0.3rem">Passwort</div>
      <div style="font-family:monospace;font-size:1.4rem;font-weight:700;color:#15803d;letter-spacing:1px">${escapeHtml(password)}</div>
    </div>
    <div style="text-align:center;margin-bottom:0.5rem">
      <div id="modal-qr-code" style="display:inline-block"></div>
      <p style="font-size:0.75rem;color:var(--text-muted);margin-top:0.4rem">QR-Code zum direkten Einloggen</p>
    </div>
    <p style="font-size:0.75rem;color:var(--text-muted)">Das Passwort wird nicht gespeichert.</p>
  `;
  document.getElementById('admin-modal-error').hidden = true;
  document.querySelector('.admin-modal-footer').innerHTML = `
    <button class="btn-secondary" onclick="printAccessCard()">🖨 Drucken</button>
    <button class="btn-primary"   onclick="_finishPasswordCard()">Verstanden</button>
  `;

  // Generate QR code inside modal
  setTimeout(() => {
    if (window.QRCode) {
      new QRCode(document.getElementById('modal-qr-code'), {
        text: loginUrl, width: 140, height: 140, correctLevel: QRCode.CorrectLevel.M,
      });
    }
  }, 50);

  // Populate print card
  document.getElementById('print-pupil-name').textContent = pupilName;
  document.getElementById('print-serial').textContent     = ipad.serial_number;
  document.getElementById('print-password').textContent   = password;
  document.getElementById('print-url').textContent        = `${base}login.html`;   // address only: username and password are printed below, no need to repeat them in the link

  const printQrEl = document.getElementById('print-qr-code');
  printQrEl.innerHTML = '';
  setTimeout(() => {
    if (window.QRCode) {
      new QRCode(printQrEl, {
        text: loginUrl, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M,
      });
    }
  }, 50);
}
