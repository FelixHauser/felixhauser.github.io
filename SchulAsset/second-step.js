// Page "Zwei-Schritt-Anmeldung" — the second sign-in step of admins (OpenSpec change `admin-second-step`).
//
// Three situations, chosen by the page itself:
//   set up   no app yet: QR code and first code (until then the admin area does not open)
//   enter    app set up, only the password was entered so far: ask for the code
//   manage   fully signed in: set up another app; the old one is removed after the new one works
//
// Supabase makes the QR code and checks the codes. This page is only the way in: the database
// itself refuses an admin's login without the code (my_school() in supabase/admin-second-step.sql).

let _ssSession  = null;
let _ssFactorId = null;   // the app whose code is asked for
let _ssOld      = [];     // apps to remove once the new one is confirmed

const _ssEl = id => document.getElementById(id);

// ---- Page start ----

async function initSecondStep() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return; }
  _ssSession = session;

  const { data: roleRow, error: roleError } = await supabase
    .from('user_roles').select('role').eq('user_id', session.user.id).single();
  if (roleRow && roleRow.role !== 'admin') { window.location.href = pageForRole(roleRow.role); return; }

  // Asked from the server, not from the stored session: another admin may have reset it meanwhile.
  const { data: factors, error } = await supabase.auth.mfa.listFactors();
  if (roleError || !roleRow || error) {
    _ssEl('ss-loading').textContent = 'Die Seite konnte nicht geladen werden. Bitte prüfen Sie die Internetverbindung und laden Sie die Seite neu.';
    return;
  }

  _ssEl('ss-user').textContent = session.user.email;

  if (factors.totp.length === 0) {
    // A generated password is changed first; password.html leads back here.
    if (mustChangePassword(session.user, 'admin')) { window.location.href = 'password.html'; return; }
    await startSetup();
  } else if (sessionLevel(session) === 'aal2') {
    _ssShow('ss-manage');
  } else {
    _ssFactorId = currentFactorId(factors);
    _ssShow('ss-form');
    _ssEl('ss-code').focus();
  }
}

// Shows exactly the given parts of the page.
function _ssShow(...ids) {
  ['ss-loading', 'ss-manage', 'ss-setup', 'ss-form'].forEach(id => { _ssEl(id).hidden = !ids.includes(id); });
}

// ---- Set up ----

async function startSetup() {
  _ssShow('ss-loading');
  _ssEl('ss-loading').textContent = 'Wird geladen…';

  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  let error = listError;
  if (!error) {
    _ssOld = factors.totp.map(f => f.id);
    // Left over from a set-up that was not finished.
    for (const f of factors.all.filter(f => f.status !== 'verified')) {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    let data;
    ({ data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp', issuer: 'SchulAsset', friendlyName: 'App ' + new Date().toISOString(),
    }));
    if (data) {
      _ssFactorId = data.id;
      _ssEl('ss-qr').src             = data.totp.qr_code;
      _ssEl('ss-secret').textContent = data.totp.secret.replace(/(.{4})(?=.)/g, '$1 ');   // groups of four
    }
  }
  if (error) {
    console.error('Setting up the second step failed:', error);
    _ssEl('ss-loading').textContent = secondStepErrorText(error);
    return;
  }

  const replacing = _ssOld.length > 0;
  _ssEl('ss-enter').textContent = 'Geben Sie den Code ein, den die App jetzt für SchulAsset zeigt.';
  _ssEl('ss-lost').hidden   = true;
  _ssEl('ss-cancel').hidden = !replacing;
  _ssEl('ss-logout').hidden = replacing;
  _ssShow('ss-setup', 'ss-form');
}

// Leaves the previous app untouched.
async function cancelSetup() {
  await supabase.auth.mfa.unenroll({ factorId: _ssFactorId });
  leaveSecondStep();
}

// ---- Confirm the code ----

async function submitCode(event) {
  event.preventDefault();
  const code = cleanCode(_ssEl('ss-code').value);
  _ssError(code ? null : 'Bitte geben Sie die 6 Ziffern aus der App ein.');
  if (!code) return;

  _ssBusy(true);
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: _ssFactorId, code });
  if (error) {
    console.error('Second step failed:', error);
    _ssBusy(false);
    _ssError(secondStepErrorText(error));
    _ssEl('ss-code').select();
    return;
  }

  // The new app works: remove the previous one.
  for (const factorId of _ssOld) {
    const { error: oldError } = await supabase.auth.mfa.unenroll({ factorId });
    if (oldError) {
      console.error('Removing the previous app failed:', oldError);
      alert('Die neue App ist eingerichtet. Die bisherige konnte nicht entfernt werden: Bitte richten Sie die App später noch einmal ein, wenn das alte Gerät nicht mehr in Ihrer Hand ist.');
    }
  }
  leaveSecondStep();
}

function _ssError(text) {
  _ssEl('ss-error').textContent = text ?? '';
  _ssEl('ss-error').hidden      = !text;
}

function _ssBusy(busy) {
  _ssEl('ss-submit').disabled    = busy;
  _ssEl('ss-submit').textContent = busy ? 'Wird geprüft…' : 'Bestätigen';
}

// ---- Leaving the page ----

async function leaveSecondStep() {
  const { data: { session } } = await supabase.auth.getSession();
  window.location.href = session ? pageAfterLogin(session, 'admin') : 'login.html';
}

async function logoutFromSecondStep() {
  await supabase.auth.signOut();
  window.location.href = 'login.html';
}
