// Pending view — admin action inbox.
// Five tabs:
//   1. Schadenmeldungen  — unresolved damage reports
//   2. Verlustmeldungen  — unresolved loss reports
//   3. Übergabe          — terms accepted but no Übergabeprotokoll created yet
//   4. Rückgabe          — Rückgabeprotokoll signed but iPad still assigned
//   5. Fehlendes Zubehör — parts that were not returned with an iPad, also of former pupils

const DAMAGE_LABELS = { screen: 'Display', water: 'Wasserschaden', other: 'Sonstiges' };

let _schadenRows   = [];
let _verlustRows   = [];
let _uebergabeRows = [];
let _rueckgabeRows = [];
let _zubehoerRows  = [];

async function renderMeldungen() {
  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="view-header">
      <h2>Pending</h2>
    </div>
    <div id="meldungen-body"><p class="loading-msg">Wird geladen…</p></div>
  `;

  const [
    { data: schaden,  error: se },
    { data: verlust,  error: ve },
    uebergabe,
    { data: rueckgabe, error: re },
    { data: zubehoer,  error: ze },
  ] = await Promise.all([
    // All lists are paged (a single query would stop at 1000 rows); 'id' makes the order unique.
    fetchAllRows(() => supabase
      .from('schadenmeldung')
      .select('*, ipad:ipad_id (serial_number)')
      .is('resolved_at', null)
      .order('filed_at', { ascending: false })
      .order('id')),
    fetchAllRows(() => supabase
      .from('verlustmeldung')
      .select('*, ipad:ipad_id (serial_number)')
      .is('resolved_at', null)
      .order('filed_at', { ascending: false })
      .order('id')),
    _fetchUebergabePending(),
    fetchAllRows(() => supabase
      .from('rueckgabeprotokoll')
      .select(`id, accepted_at, ipad_id, ipad:ipad_id (id, serial_number, assigned_pupil_id, pupils:assigned_pupil_id (first_name, last_name))`)
      .not('accepted_at', 'is', null)
      .order('accepted_at', { ascending: false })
      .order('id')),
    fetchAllRows(() => supabase
      .from('rueckgabeprotokoll')
      .select('id, ipad_id, pupil_id, serial_number, pupil_name, missing_items, accepted_at, ipad:ipad_id (status), pupil:pupil_id (id, address)')
      .not('accepted_at', 'is', null)
      .not('missing_items', 'is', null)
      .is('missing_resolved_at', null)
      .order('accepted_at', { ascending: false })
      .order('id')),
  ]);

  if (se || ve || re || ze) {
    document.getElementById('meldungen-body').innerHTML =
      `<p class="error-inline">Daten konnten nicht geladen werden.</p>`;
    return;
  }

  _schadenRows   = schaden  || [];
  _verlustRows   = verlust  || [];
  _uebergabeRows = uebergabe || [];
  // Only show Rückgabe rows where the iPad is still assigned (admin hasn't cleared it yet).
  _rueckgabeRows = (rueckgabe || []).filter(r => r.ipad?.assigned_pupil_id);

  _zubehoerRows  = (zubehoer || []).filter(r => r.missing_items.length > 0);

  _renderPendingTab('schaden');
}

// Returns iPads that have accepted terms but no Übergabeprotokoll created since the current assignment.
async function _fetchUebergabePending() {
  // All three tables are loaded in pages and combined below. No .in(ids) filter on purpose:
  // hundreds of ids would make the request URL too long.
  const [{ data: ipads, error }, { data: terms }, { data: ueberg }] = await Promise.all([
    fetchAllRows(() => supabase
      .from('ipads')
      .select('id, serial_number, assigned_date, assigned_pupil_id, pupils:assigned_pupil_id (first_name, last_name)')
      .not('assigned_pupil_id', 'is', null)
      .order('id')),
    fetchAllRows(() => supabase
      .from('terms_acceptance')
      .select('ipad_id, accepted_at')
      .is('invalidated_at', null)
      .order('id')),
    fetchAllRows(() => supabase
      .from('uebergabeprotokoll')
      .select('ipad_id, created_at')
      .order('id')),
  ]);

  if (error || !ipads || ipads.length === 0) return [];

  const termsSet = new Set((terms || []).map(t => t.ipad_id));

  const uebergMap = {};
  for (const u of (ueberg || [])) {
    if (!uebergMap[u.ipad_id]) uebergMap[u.ipad_id] = [];
    uebergMap[u.ipad_id].push(u.created_at);
  }

  return ipads.filter(ipad => {
    if (!termsSet.has(ipad.id)) return false;
    const dates = uebergMap[ipad.id] || [];
    return !dates.some(d => !ipad.assigned_date || new Date(d) >= new Date(ipad.assigned_date));
  });
}

function _renderPendingTab(tab) {
  const tabs = [
    { key: 'schaden',   label: 'Schadenmeldungen', count: _schadenRows.length },
    { key: 'verlust',   label: 'Verlustmeldungen',  count: _verlustRows.length },
    { key: 'uebergabe', label: 'Übergabe',           count: _uebergabeRows.length },
    { key: 'rueckgabe', label: 'Rückgabe',           count: _rueckgabeRows.length },
    { key: 'zubehoer',  label: 'Fehlendes Zubehör',  count: _zubehoerRows.length },
  ];

  const tabsHtml = `
    <div class="meldungen-tabs">
      ${tabs.map(t => `
        <button class="tab-btn ${tab === t.key ? 'active' : ''}"
          onclick="_renderPendingTab('${t.key}')">
          ${t.label}
          <span class="tab-count">${t.count}</span>
        </button>
      `).join('')}
    </div>
  `;

  const body = document.getElementById('meldungen-body');

  if (tab === 'schaden') {
    if (_schadenRows.length === 0) {
      body.innerHTML = tabsHtml + '<p class="empty-msg">Keine offenen Schadenmeldungen.</p>';
      return;
    }
    const rows = _schadenRows.map((r, i) => `
      <tr>
        <td><button class="btn-link" onclick="showIpadDetail('${r.ipad_id}')">${escapeHtml(r.ipad?.serial_number || '—')}</button></td>
        <td>${escapeHtml(r.filed_by || '—')}</td>
        <td>${escapeHtml(DAMAGE_LABELS[r.damage_type] || r.damage_type)}</td>
        <td>${_fmtDate(r.filed_at)}</td>
        <td><button class="btn-history-download" onclick="downloadMeldung('schaden', ${i})">↓ Herunterladen</button></td>
        <td><button class="btn-resolve" onclick="resolveMeldung('schaden', '${r.id}', ${i})">Erledigt</button></td>
      </tr>
    `).join('');
    body.innerHTML = tabsHtml + `
      <div class="table-wrap">
        <table class="data-table" style="cursor:default">
          <thead><tr>
            <th>Seriennummer</th><th>Gemeldet von</th><th>Art des Schadens</th><th>Datum</th><th></th><th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

  } else if (tab === 'verlust') {
    if (_verlustRows.length === 0) {
      body.innerHTML = tabsHtml + '<p class="empty-msg">Keine offenen Verlustmeldungen.</p>';
      return;
    }
    const rows = _verlustRows.map((r, i) => `
      <tr>
        <td><button class="btn-link" onclick="showIpadDetail('${r.ipad_id}')">${escapeHtml(r.ipad?.serial_number || '—')}</button></td>
        <td>${escapeHtml(r.filed_by || '—')}</td>
        <td>${_fmtDate(r.date_of_loss)}</td>
        <td>${_fmtDate(r.filed_at)}</td>
        <td><button class="btn-history-download" onclick="downloadMeldung('verlust', ${i})">↓ Herunterladen</button></td>
        <td><button class="btn-resolve" onclick="resolveMeldung('verlust', '${r.id}', ${i})">Erledigt</button></td>
      </tr>
    `).join('');
    body.innerHTML = tabsHtml + `
      <div class="table-wrap">
        <table class="data-table" style="cursor:default">
          <thead><tr>
            <th>Seriennummer</th><th>Gemeldet von</th><th>Datum des Verlusts</th><th>Gemeldet am</th><th></th><th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

  } else if (tab === 'uebergabe') {
    if (_uebergabeRows.length === 0) {
      body.innerHTML = tabsHtml + '<p class="empty-msg">Keine ausstehenden Übergabeprotokolle.</p>';
      return;
    }
    const rows = _uebergabeRows.map(r => `
      <tr>
        <td><button class="btn-link" onclick="showIpadDetail('${r.id}')">${escapeHtml(r.serial_number || '—')}</button></td>
        <td>${escapeHtml(r.pupils ? r.pupils.first_name + ' ' + r.pupils.last_name : '—')}</td>
        <td>Übergabeprotokoll erstellen</td>
        <td><button class="btn-goto" onclick="showIpadDetail('${r.id}')">→ Zum iPad</button></td>
      </tr>
    `).join('');
    body.innerHTML = tabsHtml + `
      <div class="table-wrap">
        <table class="data-table" style="cursor:default">
          <thead><tr>
            <th>Seriennummer</th><th>Schüler/in</th><th>Aktion</th><th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

  } else if (tab === 'rueckgabe') {
    if (_rueckgabeRows.length === 0) {
      body.innerHTML = tabsHtml + '<p class="empty-msg">Keine ausstehenden Rückgaben.</p>';
      return;
    }
    const rows = _rueckgabeRows.map(r => `
      <tr>
        <td><button class="btn-link" onclick="showIpadDetail('${r.ipad?.id}')">${escapeHtml(r.ipad?.serial_number || '—')}</button></td>
        <td>${escapeHtml(r.ipad?.pupils ? r.ipad.pupils.first_name + ' ' + r.ipad.pupils.last_name : '—')}</td>
        <td>${_fmtDate(r.accepted_at)}</td>
        <td>Zuweisung aufheben</td>
        <td><button class="btn-goto" onclick="showIpadDetail('${r.ipad?.id}')">→ Zum iPad</button></td>
      </tr>
    `).join('');
    body.innerHTML = tabsHtml + `
      <div class="table-wrap">
        <table class="data-table" style="cursor:default">
          <thead><tr>
            <th>Seriennummer</th><th>Schüler/in</th><th>Unterschrieben am</th><th>Aktion</th><th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;

  } else if (tab === 'zubehoer') {
    if (_zubehoerRows.length === 0) {
      body.innerHTML = tabsHtml + '<p class="empty-msg">Kein fehlendes Zubehör.</p>';
      return;
    }
    const rows = _zubehoerRows.map(r => `
      <tr>
        <td>${r.pupil
          ? `<button class="btn-link" onclick="showPupilDetail('${r.pupil.id}')">${escapeHtml(r.pupil_name || '—')}</button>`
          : escapeHtml(r.pupil_name || '—')}</td>
        <td>${escapeHtml(r.pupil?.address || '—')}</td>
        <td><button class="btn-link" onclick="showIpadDetail('${r.ipad_id}')">${escapeHtml(r.serial_number || '—')}</button></td>
        <td>${escapeHtml(accessoryLabels(r.missing_items).join(', '))}</td>
        <td>${_fmtDate(r.accepted_at)}</td>
        <td><button class="btn-resolve" onclick="resolveAccessories('${r.id}')">Nachgereicht</button></td>
      </tr>
    `).join('');
    body.innerHTML = tabsHtml + `
      <p><button class="btn-history-download" onclick="exportMissingAccessories()">↓ Liste als CSV</button></p>
      <div class="table-wrap">
        <table class="data-table" style="cursor:default">
          <thead><tr>
            <th>Schüler/in</th><th>Adresse</th><th>iPad</th><th>Fehlt</th><th>Rückgabe am</th><th></th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }
}

// All missing parts of one return were handed in later. The signed protocol itself
// (missing_items) stays as it is; only the entry is closed.
async function resolveAccessories(id) {
  const r = _zubehoerRows.find(x => x.id === id);
  if (!r) return;
  const parts = accessoryLabels(r.missing_items).join(', ');
  if (!confirm(`${r.pupil_name}: Wurde alles nachgereicht?\n\n${parts}`)) return;

  const now = new Date().toISOString();
  const { data, error } = await supabase.from('rueckgabeprotokoll')
    .update({ missing_resolved_at: now, missing_resolved_by: _adminName() })
    .eq('id', id)
    .is('missing_resolved_at', null)
    .select('id');
  if (error) { alert('Fehler: ' + error.message); return; }

  _zubehoerRows = _zubehoerRows.filter(x => x.id !== id);
  _renderPendingTab('zubehoer');
  if (!data.length) return;   // somebody else closed it already, with its history entry

  reportFailedSteps([await addHistory({
    ipad_id: r.ipad_id, event_type: 'returned', status: r.ipad?.status ?? null,
    pupil_id: r.pupil_id, assigned_to: r.pupil_name, changed_by: _adminName(), changed_at: now,
    notes: `Zubehör nachgereicht: ${parts} (${r.pupil_name})`,
  })]);
}

function exportMissingAccessories() {
  _downloadCsv(`fehlendes-zubehoer-${todayIso()}.csv`, buildCsv(
    ['name', 'address', 'serial_number', 'missing', 'returned_on'],
    _zubehoerRows.map(r => ({
      name: r.pupil_name, address: r.pupil?.address, serial_number: r.serial_number,
      missing: accessoryLabels(r.missing_items).join(', '), returned_on: _fmtDate(r.accepted_at),
    }))));
}

async function resolveMeldung(type, id, index) {
  const table = type === 'schaden' ? 'schadenmeldung' : 'verlustmeldung';
  const { error } = await supabase
    .from(table)
    .update({ resolved_at: new Date().toISOString() })
    .eq('id', id);

  if (error) {
    alert('Fehler: ' + error.message);
    return;
  }

  if (type === 'schaden') {
    _schadenRows.splice(index, 1);
    _renderPendingTab('schaden');
  } else {
    _verlustRows.splice(index, 1);
    _renderPendingTab('verlust');
  }
}

async function downloadMeldung(type, index) {
  const r = type === 'schaden' ? _schadenRows[index] : _verlustRows[index];
  if (!r) return;

  try {
    if (type === 'schaden') {
      await generateSchadenmeldung(reportPdfData(r, r.ipad?.serial_number));
    } else {
      await generateVerlustmeldung(reportPdfData(r, r.ipad?.serial_number));
    }
  } catch (e) {
    console.error('Download error:', e);
    alert('Download fehlgeschlagen: ' + (e.message || e));
  }
}

function _fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
