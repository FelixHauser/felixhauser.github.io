// Student portal — auth guard, iPad view, terms, damage/loss reports, protocols.

let _ipad            = null;
let _pupilName       = '';
let _termsRow        = null;
let _uebergabe       = null;
let _rueckgabe       = null;
let _lastSchadenData = null;
let _lastVerlustData = null;
let _sigPads         = {};
let _pendingAccept   = null;
let _shownContract   = null;    // contract version whose text is on the screen; null = nothing to sign
let _showSavedNotice = false;   // a follow-up step failed: show the notice on the main screen

const STATUS_COLORS = {
  available:           '#34c759',
  terms_pending:       '#ff9f0a',
  handover_pending:    '#ff9f0a',
  in_use:              '#007aff',
  prepared_for_repair: '#ff9500',
  shipped_for_repair:  '#ff9500',
  back_from_repair:    '#ff9500',
  to_be_erased:        '#ffcc00',
  lost:                '#ff3b30',
  stolen:              '#ff3b30',
  decommissioned:      '#8e8e93',
};

// ── Signature pad ─────────────────────────────────────────────────

function _openSigPad(canvasId, padKey) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  if (_sigPads[padKey]) { _sigPads[padKey].off(); _sigPads[padKey] = null; }
  const ratio = Math.max(window.devicePixelRatio || 1, 1);
  canvas.width  = canvas.offsetWidth  * ratio;
  canvas.height = canvas.offsetHeight * ratio;
  canvas.getContext('2d').scale(ratio, ratio);
  _sigPads[padKey] = new SignaturePad(canvas, {
    backgroundColor: 'rgb(255,255,255)',
    penColor: '#1a202c',
    minWidth: 0.8,
    maxWidth: 2.5,
  });
}

function clearSig(padKey) {
  _sigPads[padKey]?.clear();
}

function _getSigDataUrl(padKey) {
  const pad = _sigPads[padKey];
  if (!pad || pad.isEmpty()) return null;
  return pad.toDataURL('image/png');
}

// ── Init ──────────────────────────────────────────────────────────

async function initPortal() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', session.user.id)
    .single();

  if (!roleRow || roleRow.role !== 'student') {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
    return;
  }

  showSchool();   // logo and legal links; the page does not wait for it

  // Supabase lowercases emails, so uppercase to match serial numbers in DB.
  const sn = session.user.email.split('@')[0].toUpperCase();

  const { data: ipad, error: ipadError } = await supabase
    .from('ipads')
    .select(`
      id, serial_number, ipad_type, storage_capacity, status, assigned_date,
      pupils:assigned_pupil_id (first_name, last_name, address)
    `)
    .eq('serial_number', sn)
    .single();

  if (ipadError || !ipad) {
    document.getElementById('portal-content').innerHTML =
      `<p class="empty-msg">${t('portal.errorNoIpad')}</p>`;
    return;
  }

  _ipad      = ipad;
  _pupilName = (ipad.pupils?.first_name && ipad.pupils?.last_name)
    ? `${ipad.pupils.first_name} ${ipad.pupils.last_name}`
    : sn;

  // Fetch terms acceptance (includes guardian fields and signature).
  const { data: termsRow } = await supabase
    .from('terms_acceptance')
    .select('accepted_at, terms_version, school_name, pupil_first_name, pupil_last_name, pupil_address, erz_first_name, erz_last_name, erz_address, signature_url')
    .eq('ipad_id', ipad.id)
    .is('invalidated_at', null)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  _termsRow = termsRow;

  // Fetch latest Übergabeprotokoll and Rückgabeprotokoll (may be null).
  // Only show protocols created during the current assignment.
  // This prevents old records from previous owners appearing on the portal.
  const assignedSince = ipad.assigned_date || new Date().toISOString();

  const [{ data: uebergabe }, { data: rueckgabe }] = await Promise.all([
    supabase
      .from('uebergabeprotokoll')
      .select('*')
      .eq('ipad_id', ipad.id)
      .gte('created_at', assignedSince)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('rueckgabeprotokoll')
      .select('*')
      .eq('ipad_id', ipad.id)
      .gte('created_at', assignedSince)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  _uebergabe = uebergabe;
  _rueckgabe = rueckgabe;

  renderPortal(termsRow);
}

// ── Render ────────────────────────────────────────────────────────

const CONDITION_LABELS = {
  neuwertig:    { de: 'Neuwertig',                         en: 'As new',                     tr: 'Sıfır gibi' },
  ohne_maengel: { de: 'Ohne Mängel',                       en: 'No defects',                  tr: 'Kusursuz' },
  mit_maengeln: { de: 'Mit folgenden Mängeln',             en: 'With the following defects',  tr: 'Kusurlarla' },
  defekt:       { de: 'Defekt',                            en: 'Defective',                   tr: 'Arızalı' },
};

function _conditionLabel(value) {
  return CONDITION_LABELS[value]?.[currentLang] || CONDITION_LABELS[value]?.de || value;
}

// Renders the key fields of a protocol so the pupil can review before signing.
function _protocolDetails(record, type) {
  const rows = [];

  rows.push(`
    <div class="info-row" style="font-size:0.82rem">
      <span class="info-key">${t('portal.protocol.issuedBy')}</span>
      <span class="info-value">${escapeHtml(record.kurzel || '—')}</span>
    </div>
    <div class="info-row" style="font-size:0.82rem">
      <span class="info-key">${t('portal.protocol.condition')}</span>
      <span class="info-value">${escapeHtml(_conditionLabel(record.condition))}</span>
    </div>
  `);

  if (record.maengel) {
    rows.push(`
      <div class="info-row" style="font-size:0.82rem">
        <span class="info-key">${t('portal.protocol.defects')}</span>
        <span class="info-value">${escapeHtml(record.maengel)}</span>
      </div>
    `);
  }

  if (record.defekt_beschreibung) {
    rows.push(`
      <div class="info-row" style="font-size:0.82rem">
        <span class="info-key">${t('portal.protocol.defectDesc')}</span>
        <span class="info-value">${escapeHtml(record.defekt_beschreibung)}</span>
      </div>
    `);
  }

  // Which parts came back: the family signs this, so missing parts must be visible.
  if (type === 'rueckgabe' && Array.isArray(record.missing_items)) {
    const names = {
      huelle:     t('portal.protocol.partCase'),
      netzgeraet: t('portal.protocol.partAdapter'),
      netzkabel:  t('portal.protocol.partCable'),
    };
    const list = missing => Object.keys(names)
      .filter(code => record.missing_items.includes(code) === missing).map(code => names[code]);
    const row = (label, value) => `
      <div class="info-row" style="font-size:0.82rem">
        <span class="info-key">${label}</span>
        <span class="info-value">${value}</span>
      </div>
    `;
    rows.push(row(t('portal.protocol.returned'), ['iPad', ...list(false)].join(', ')));
    if (list(true).length) rows.push(row(t('portal.protocol.missing'), `<strong style="color:var(--red-text)">${list(true).join(', ')}</strong>`));
  }

  if (record.notes) {
    rows.push(`
      <div class="info-row" style="font-size:0.82rem">
        <span class="info-key">${t('portal.protocol.accessories')}</span>
        <span class="info-value">${escapeHtml(record.notes)}</span>
      </div>
    `);
  }

  return `<div class="info-card" style="margin:0.75rem 0">${rows.join('')}</div>`;
}

function renderPortal(termsRow) {
  const ipad = _ipad;

  const infoBody = document.getElementById('ipad-info-body');
  if (infoBody) {
    infoBody.innerHTML = `
      <div class="v2-info-row">
        <span class="v2-info-key">${t('portal.serialNumber')}</span>
        <span class="v2-info-val">${ipad.serial_number}</span>
      </div>
      <div class="v2-info-row">
        <span class="v2-info-key">${t('portal.storage')}</span>
        <span class="v2-info-val normal">${ipad.storage_capacity ?? '—'}</span>
      </div>
      <div class="v2-info-row">
        <span class="v2-info-key">${t('portal.type')}</span>
        <span class="v2-info-val normal">${ipad.ipad_type === 'staff' ? t('portal.typeStaff') : t('portal.typeStudent')}</span>
      </div>
      <div class="v2-info-row">
        <span class="v2-info-key">${t('portal.assignedSince')}</span>
        <span class="v2-info-val normal">${formatDate(ipad.assigned_date)}</span>
      </div>
    `;
  }

  const steps = _buildSteps(termsRow);
  const inUse = ipad.status === 'in_use';

  document.getElementById('portal-content').innerHTML = `
    <div class="v2-page">
      <div class="v2-topbar">
        <p class="v2-greeting">${tf('portal.greeting', { name: _pupilName.split(' ')[0] })}</p>
        <button class="v2-info-btn" onclick="document.getElementById('ipad-info-modal').hidden=false">
          ℹ︎ ${t('portal.main.details')}
        </button>
      </div>
      ${_showSavedNotice ? _savedNoticeHtml() : ''}
      <div class="v2-timeline">
        ${steps.map(_renderStep).join('')}
      </div>
      ${inUse ? `
        <div class="v2-emergency">
          <p class="v2-emergency-label">${t('portal.main.problem')}</p>
          <div class="v2-emergency-buttons">
            <button class="v2-btn-damage" onclick="openModal('schaden-modal')">⚠️ ${t('portal.reportDamage')}</button>
            <button class="v2-btn-loss"   onclick="openModal('verlust-modal')">❗ ${t('portal.reportLoss')}</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  applyTranslations();
}

// Shown when a report or signature is saved but a later step (e.g. the history row) failed.
// Families cannot repair this, so the text only asks them to tell the school.
function _savedNoticeHtml() {
  return `<div class="notice-msg" role="status">${t('portal.savedIncomplete')}</div>`;
}

function _buildSteps(termsRow) {
  const steps = [];

  // Step 1: Leihvertrag
  if (termsRow) {
    steps.push({ state: 'done', number: '✓', title: t('portal.steps.leihvertrag.title'), subtitle: tf('portal.steps.leihvertrag.acceptedOn', { date: formatDate(termsRow.accepted_at) }), download: { label: '↓ ' + t('portal.steps.leihvertrag.download'), onclick: 'downloadLeihvertrag()' } });
  } else {
    steps.push({ state: 'active', number: '1', title: t('portal.steps.leihvertrag.activeTitle'), subtitle: t('portal.steps.leihvertrag.activeSub'), action: { label: t('portal.steps.leihvertrag.open'), onclick: "openModal('terms-modal')" } });
  }

  // Step 2: Übergabeprotokoll
  if (!termsRow) {
    steps.push({ state: 'locked', number: '2', title: t('portal.steps.uebergabe.title') });
  } else if (!_uebergabe) {
    steps.push({ state: 'waiting', number: '⏳', title: t('portal.steps.uebergabe.title'), subtitle: t('portal.steps.uebergabe.waiting') });
  } else if (_uebergabe.accepted_at) {
    steps.push({ state: 'done', number: '✓', title: t('portal.steps.uebergabe.title'), subtitle: tf('portal.steps.uebergabe.confirmedOn', { date: formatDate(_uebergabe.accepted_at) }), download: { label: '↓ ' + t('portal.steps.uebergabe.download'), onclick: 'downloadUebergabe()' } });
  } else {
    steps.push({ state: 'active', number: '2', title: t('portal.steps.uebergabe.activeTitle'), subtitle: t('portal.steps.uebergabe.activeSub'), details: _protocolDetails(_uebergabe, 'uebergabe'), action: { label: t('portal.steps.uebergabe.confirm'), onclick: `openAcceptModal('uebergabe', '${_uebergabe.id}')` } });
  }

  // Step 3: In Verwendung
  const isActive = _ipad.status === 'in_use';
  steps.push({ state: isActive ? 'done' : 'locked', number: isActive ? '✓' : '3', title: t('portal.steps.inUse.title'), subtitle: isActive ? t('portal.steps.inUse.active') : '' });

  // Step 4: Rückgabeprotokoll
  if (!_rueckgabe) {
    steps.push({ state: 'locked', number: '4', title: t('portal.steps.rueckgabe.lockedTitle') });
  } else if (_rueckgabe.accepted_at) {
    steps.push({ state: 'done', number: '✓', title: t('portal.steps.rueckgabe.doneTitle'), subtitle: tf('portal.steps.rueckgabe.confirmedOn', { date: formatDate(_rueckgabe.accepted_at) }), download: { label: '↓ ' + t('portal.steps.rueckgabe.download'), onclick: 'downloadRueckgabe()' } });
  } else {
    steps.push({ state: 'active', number: '4', title: t('portal.steps.rueckgabe.activeTitle'), subtitle: t('portal.steps.rueckgabe.activeSub'), details: _protocolDetails(_rueckgabe, 'rueckgabe'), action: { label: t('portal.steps.rueckgabe.confirm'), onclick: `openAcceptModal('rueckgabe', '${_rueckgabe.id}')` } });
  }

  return steps;
}

function _renderStep(step) {
  const actionHtml   = step.action   ? `<button class="v2-btn-primary" onclick="${step.action.onclick}">${step.action.label}</button>`         : '';
  const downloadHtml = step.download ? `<button class="v2-btn-secondary" onclick="${step.download.onclick}">${step.download.label}</button>`   : '';
  const subHtml      = step.subtitle ? `<p class="v2-step-sub">${step.subtitle}</p>`                                                           : '';
  const detailsHtml  = step.details  ? `<div class="v2-protocol-details">${step.details}</div>`                                               : '';
  return `
    <div class="v2-step ${step.state}">
      <div class="v2-step-left">
        <div class="v2-circle ${step.state}">${step.number}</div>
        <div class="v2-line"></div>
      </div>
      <div class="v2-step-body">
        <div class="v2-step-card">
          <p class="v2-step-title">${step.title}</p>
          ${subHtml}${detailsHtml}${actionHtml}${downloadHtml}
        </div>
      </div>
    </div>`;
}

// ── Terms / Leihvertrag ───────────────────────────────────────────

// Loads the text of the current version into the dialog. Signing is only possible once it is shown.
async function loadContract() {
  const textEl   = document.getElementById('terms-text');
  const errorEl  = document.getElementById('terms-load-error');
  const btn      = document.getElementById('terms-accept-btn');

  let contract;
  _shownContract  = null;
  btn.disabled    = true;
  btn.textContent = t('portal.termsAcceptBtn');
  errorEl.hidden  = true;
  document.getElementById('terms-meta').hidden = true;
  textEl.hidden      = false;
  textEl.textContent = t('portal.loading');

  try {
    contract = await loadCurrentContract();
    const school = await loadSchool();
    const pupil  = _ipad.pupils || {};
    textEl.innerHTML = contractTextToHtml(contract.body_text, {
      schueler:     [pupil.last_name, pupil.first_name].filter(Boolean).join(', ') || '—',
      adresse:      pupil.address || '—',
      schule:       schoolShortName(school),
      seriennummer: _ipad.serial_number,
      erziehungsberechtigte: '(Ihre Angaben unter dem Vertrag)',   // the contract is German only
    });
    textEl.scrollTop = 0;
  } catch (e) {
    console.error('Contract text could not be loaded:', e);
    textEl.hidden       = true;
    errorEl.textContent = t('portal.leihvertrag.loadFailed');
    errorEl.hidden      = false;
    return;
  }

  document.getElementById('terms-version').textContent = `Version ${contract.id}`;
  document.getElementById('terms-meta').hidden         = false;
  _shownContract = contract;
  btn.disabled   = false;

  // The button for the blank PDF appears as soon as the file is there. Signing works without it.
  const linkEl = document.getElementById('terms-pdf-link');
  linkEl.hidden = true;
  try {
    linkEl.href   = await contractPdfUrl(contract.id);
    linkEl.hidden = false;
  } catch (e) {
    console.error('Contract PDF could not be loaded:', e);
  }
}

async function acceptTerms() {
  if (!_shownContract) return;   // never sign a text that was not shown
  const sigDataUrl = _getSigDataUrl('terms');
  const sigErrorEl = document.getElementById('terms-sig-error');
  if (!sigDataUrl) {
    sigErrorEl.textContent = t('portal.sig.required');
    sigErrorEl.hidden = false;
    return;
  }
  sigErrorEl.hidden = true;

  const btn = document.getElementById('terms-accept-btn');
  btn.disabled    = true;
  btn.textContent = t('portal.sig.saving');

  const erzFirst = document.getElementById('erz-first-name').value.trim();
  const erzLast  = document.getElementById('erz-last-name').value.trim();
  const erzAddr  = document.getElementById('erz-address').value.trim();

  const now = new Date().toISOString();

  // What was signed, by whom: the version on the screen and the pupil's data as they are now.
  // The signed PDF is made from exactly these values, also years later.
  const signed = {
    accepted_at:      now,
    terms_version:    _shownContract.id,
    pupil_first_name: _ipad.pupils?.first_name || null,
    pupil_last_name:  _ipad.pupils?.last_name  || null,
    pupil_address:    _ipad.pupils?.address    || null,
    erz_first_name:   erzFirst || null,
    erz_last_name:    erzLast  || null,
    erz_address:      erzAddr  || null,
    signature_url:    sigDataUrl,
  };

  const { error: termsError } = await supabase
    .from('terms_acceptance')
    .insert({ ipad_id: _ipad.id, ...signed });

  if (termsError) {
    btn.disabled    = false;
    btn.textContent = t('portal.termsAcceptBtn');
    sigErrorEl.textContent = t('portal.errorGeneric');
    sigErrorEl.hidden = false;
    return;
  }

  const historyStep = await addHistory({
    ipad_id:     _ipad.id,
    event_type:  'terms_accepted',
    status:      _ipad.status,
    assigned_to: _pupilName,
    changed_by:  _pupilName,
    changed_at:  now,
    notes:       `Leihvertrag ${signed.terms_version} akzeptiert (Schülerportal)`,
  });

  _termsRow = signed;

  if (!historyStep.ok) _showSavedNotice = true;
  closeModal('terms-modal');
  renderPortal(_termsRow);
}

async function downloadLeihvertrag() {
  if (!_ipad) return;
  // The portal only knows the contract of the current assignment, so the pupil is the right one.
  await _download(() => generateLeihvertrag(_termsRow, _ipad.serial_number, _ipad.pupils));
}

// Makes a document and shows a message in the selected language if that fails.
async function _download(makeDocument) {
  try {
    await makeDocument();
  } catch (e) {
    console.error('Download error:', e);
    alert(e.code === 'unknown_contract' ? t('portal.leihvertrag.noTemplate')
      : e.code === 'font' || e.code === 'contract_load' ? t('portal.errorGeneric')
      : t('portal.downloadFailed') + '\n' + (e.message || e));
  }
}

// ── Reports: whom they concern ────────────────────────────────────
// Stored with every damage and loss report, so that its PDF names the same people
// also after the iPad was passed on.

function _reportPeople() {
  return {
    person_first_name: _ipad.pupils?.first_name  || null,
    person_last_name:  _ipad.pupils?.last_name   || null,
    erz_first_name:    _termsRow?.erz_first_name || null,
    erz_last_name:     _termsRow?.erz_last_name  || null,
    erz_address:       _termsRow?.erz_address    || null,
  };
}

// ── Schadenmeldung ────────────────────────────────────────────────

async function submitSchaden(event) {
  event.preventDefault();

  const typeEl    = document.querySelector('input[name="damage-type"]:checked');
  const desc      = document.getElementById('schaden-desc').value.trim();
  const datumEin  = document.getElementById('schaden-datum-eingetreten').value;
  const datumEnt  = document.getElementById('schaden-datum-entdeckt').value;
  const perp      = document.getElementById('schaden-perpetrator').value.trim();
  const errorEl   = document.getElementById('schaden-error');
  const btn       = document.getElementById('schaden-submit-btn');

  errorEl.hidden = true;

  if (!typeEl) {
    errorEl.textContent = t('portal.errorGeneric');
    errorEl.hidden = false;
    return;
  }

  btn.disabled    = true;
  btn.textContent = t('portal.schaden.submitting');

  const now = new Date().toISOString();

  const report = {
    ipad_id:          _ipad.id,
    damage_type:      typeEl.value,
    description:      desc,
    filed_by:         _pupilName,
    filed_at:         now,
    datum_eingetreten: datumEin || null,
    datum_entdeckt:    datumEnt || null,
    perpetrator:       perp    || null,
    pdf_url:          null,
    ..._reportPeople(),
  };

  const { error } = await supabase.from('schadenmeldung').insert(report);

  if (error) {
    btn.disabled    = false;
    btn.textContent = t('portal.schaden.submit');
    errorEl.textContent = t('portal.errorGeneric');
    errorEl.hidden  = false;
    return;
  }

  const historyStep = await addHistory({
    ipad_id:     _ipad.id,
    event_type:  'schadenmeldung',
    status:      _ipad.status,
    assigned_to: _pupilName,
    changed_by:  _pupilName,
    changed_at:  now,
    notes:       `Schaden gemeldet: ${typeEl.value} — ${desc}`,
  });

  _lastSchadenData = reportPdfData(report, _ipad.serial_number);

  document.getElementById('schaden-form').hidden = true;
  const successEl = document.getElementById('schaden-success');
  successEl.innerHTML = `
    <div>${t('portal.schaden.success')}</div>
    ${historyStep.ok ? '' : _savedNoticeHtml()}
    <button class="btn-secondary" style="margin-top:0.6rem;width:100%" onclick="downloadLastSchaden()">
      ↓ ${t('portal.schaden.downloadBtn')}
    </button>
  `;
  successEl.hidden = false;
}

async function downloadLastSchaden() {
  if (_lastSchadenData) await _download(() => generateSchadenmeldung(_lastSchadenData));
}

// ── Verlustmeldung ────────────────────────────────────────────────

async function submitVerlust(event) {
  event.preventDefault();

  const date        = document.getElementById('verlust-date').value;
  const circ        = document.getElementById('verlust-circ').value.trim();
  const police      = document.getElementById('verlust-police').value.trim();
  const ort         = document.getElementById('verlust-ort').value.trim();
  const datumBem    = document.getElementById('verlust-datum-bemerkt').value;
  const notitzen    = document.getElementById('verlust-notitzen').value.trim();
  const errorEl     = document.getElementById('verlust-error');
  const btn         = document.getElementById('verlust-submit-btn');

  errorEl.hidden = true;
  btn.disabled    = true;
  btn.textContent = t('portal.verlust.submitting');

  const now = new Date().toISOString();

  const report = {
    ipad_id:              _ipad.id,
    date_of_loss:         date,
    circumstances:        circ,
    police_report_number: police   || null,
    ort_verlust:          ort      || null,
    datum_bemerkt:        datumBem || null,
    notitzen:             notitzen || null,
    filed_by:             _pupilName,
    filed_at:             now,
    pdf_url:              null,
    ..._reportPeople(),
  };

  const { error } = await supabase.from('verlustmeldung').insert(report);

  if (error) {
    btn.disabled    = false;
    btn.textContent = t('portal.verlust.submit');
    errorEl.textContent = t('portal.errorGeneric');
    errorEl.hidden  = false;
    return;
  }

  const steps = [await addHistory({
    ipad_id:     _ipad.id,
    event_type:  'verlustmeldung',
    status:      _ipad.status,
    assigned_to: _pupilName,
    changed_by:  _pupilName,
    changed_at:  now,
    notes:       `Verlust gemeldet: ${date}${police ? ` · AZ: ${police}` : ''}`,
  })];

  _lastVerlustData = reportPdfData(report, _ipad.serial_number);

  // Update iPad status to 'lost'. The history row for the status change and the new
  // status on screen only follow if the status was really changed.
  const statusStep = await saveIpadStatus('status_lost', _ipad.id, 'lost');
  steps.push(statusStep);
  if (statusStep.ok) {
    steps.push(await addHistory({
      ipad_id:     _ipad.id,
      event_type:  'status_change',
      status:      'lost',
      assigned_to: _pupilName,
      changed_by:  _pupilName,
      changed_at:  now,
      notes:       'Status automatisch auf "Verloren" gesetzt durch Verlustmeldung',
    }));
    _ipad.status = 'lost';
  }
  renderPortal(_termsRow);

  document.getElementById('verlust-form').hidden = true;
  const successEl = document.getElementById('verlust-success');
  successEl.innerHTML = `
    <div>${t('portal.verlust.success')}</div>
    ${steps.every(s => s.ok) ? '' : _savedNoticeHtml()}
    <button class="btn-secondary" style="margin-top:0.6rem;width:100%" onclick="downloadLastVerlust()">
      ↓ ${t('portal.verlust.downloadBtn')}
    </button>
  `;
  successEl.hidden = false;
}

async function downloadLastVerlust() {
  if (_lastVerlustData) await _download(() => generateVerlustmeldung(_lastVerlustData));
}

// ── Übergabeprotokoll / Rückgabeprotokoll ────────────────────────

function openAcceptModal(type, id) {
  _pendingAccept = { type, id };
  // Written out per type (no computed keys) so check-translations.js can see they are used.
  document.getElementById('accept-sig-title').textContent =
    type === 'uebergabe' ? t('portal.sig.uebergabeTitle') : t('portal.sig.rueckgabeTitle');
  document.getElementById('accept-sig-desc').textContent  =
    type === 'uebergabe' ? t('portal.sig.uebergabeDesc')  : t('portal.sig.rueckgabeDesc');
  document.getElementById('accept-sig-error').hidden      = true;
  const btn = document.getElementById('accept-sig-btn');
  btn.disabled    = false;
  btn.textContent = t('portal.sig.confirm');
  document.getElementById('accept-sig-modal').hidden = false;
  setTimeout(() => _openSigPad('accept-sig-canvas', 'accept'), 50);
}

async function confirmAcceptProtocol() {
  const sigDataUrl = _getSigDataUrl('accept');
  const errorEl   = document.getElementById('accept-sig-error');
  if (!sigDataUrl) {
    errorEl.textContent = t('portal.sig.required');
    errorEl.hidden = false;
    return;
  }
  errorEl.hidden = true;

  const { type, id } = _pendingAccept;
  const btn = document.getElementById('accept-sig-btn');
  btn.disabled    = true;
  btn.textContent = t('portal.sig.saving');

  const table = type === 'uebergabe' ? 'uebergabeprotokoll' : 'rueckgabeprotokoll';
  const now   = new Date().toISOString();

  const { error } = await supabase
    .from(table)
    .update({ accepted_at: now, accepted_by: _pupilName, signature_url: sigDataUrl })
    .eq('id', id);

  if (error) {
    btn.disabled    = false;
    btn.textContent = t('portal.sig.confirm');
    errorEl.textContent = t('portal.errorGeneric');
    errorEl.hidden = false;
    return;
  }

  closeModal('accept-sig-modal');

  let historyStep;
  if (type === 'uebergabe') {
    _uebergabe = { ..._uebergabe, accepted_at: now, accepted_by: _pupilName, signature_url: sigDataUrl };
    // DB trigger updates iPad status to in_use; mirror it locally for display.
    _ipad = { ..._ipad, status: 'in_use' };
    historyStep = await addHistory({
      ipad_id:     _ipad.id,
      event_type:  'status_change',
      status:      'in_use',
      assigned_to: _pupilName,
      changed_by:  _pupilName,
      changed_at:  now,
      notes:       'Übergabeprotokoll bestätigt',
    });
  } else {
    _rueckgabe = { ..._rueckgabe, accepted_at: now, accepted_by: _pupilName, signature_url: sigDataUrl };
    historyStep = await addHistory({
      ipad_id:     _ipad.id,
      event_type:  'returned',
      status:      _ipad.status,
      assigned_to: _pupilName,
      changed_by:  _pupilName,
      changed_at:  now,
      notes:       'Rückgabeprotokoll bestätigt',
    });
  }
  if (!historyStep.ok) _showSavedNotice = true;

  renderPortal(_termsRow);
}

async function downloadUebergabe() {
  if (_uebergabe) await _download(() => generateUebergabeprotokoll(_uebergabe));
}

async function downloadRueckgabe() {
  if (_rueckgabe) await _download(() => generateRueckgabeprotokoll(_rueckgabe));
}

// ── Helpers ───────────────────────────────────────────────────────

// Called by setLang() (translations.js) after the language was switched:
// redraws the main screen, whose texts are built in JavaScript.
// Does nothing until the iPad has been loaded.
window.onLangChange = () => {
  if (_ipad) renderPortal(_termsRow);
};

function openModal(id) {
  const modal = document.getElementById(id);
  const form  = modal.querySelector('form');
  if (form) {
    form.reset();
    form.hidden = false;
  }
  // Also reset any lingering success state
  modal.querySelectorAll('.success-msg').forEach(el => {
    el.hidden   = true;
    el.innerHTML = '';
  });
  modal.querySelectorAll('.error-msg').forEach(el => { el.hidden = true; });
  const submitBtn = modal.querySelector('[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled    = false;
    submitBtn.textContent = t(submitBtn.dataset.i18n);
  }
  // Reset guardian fields if terms modal
  ['erz-first-name', 'erz-last-name', 'erz-address'].forEach(id => {
    const el = modal.querySelector(`#${id}`);
    if (el) el.value = '';
  });
  modal.hidden = false;
  applyTranslations();
  if (id === 'terms-modal') {
    loadContract();
    setTimeout(() => _openSigPad('terms-sig-canvas', 'terms'), 50);
  }
}

function closeModal(id) {
  document.getElementById(id).hidden = true;
}

async function portalLogout() {
  await supabase.auth.signOut();
  window.location.href = 'login.html';
}

// Date format follows the selected language (de-DE, en-GB, tr-TR).
const DATE_LOCALES = { de: 'de-DE', en: 'en-GB', tr: 'tr-TR' };

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(DATE_LOCALES[currentLang] || 'de-DE', {
    day:   '2-digit',
    month: '2-digit',
    year:  'numeric',
  });
}
