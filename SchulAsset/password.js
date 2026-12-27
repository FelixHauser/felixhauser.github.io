// Page "Passwort ändern" — teachers and admins change their own password.
//
// Two ways to get here: the link in the admin area / on the lookup page, or automatically after
// signing in with a generated password (then the page can only be left by changing it or signing out).
// iPad portal logins do not belong here: their password is printed on the QR card.

let _pwUser = null;   // the signed-in user
let _pwRole = null;   // 'admin' | 'teacher'
let _pwFactorId = null;   // admins: the app whose code confirms the new password

const _pwEl = id => document.getElementById(id);

// ---- Page start ----

async function initPassword() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return; }

  const { data: roleRow, error } = await supabase
    .from('user_roles').select('role').eq('user_id', session.user.id).single();

  if (error || !roleRow) {
    _pwEl('pw-loading').textContent = 'Die Seite konnte nicht geladen werden. Bitte prüfen Sie die Internetverbindung und laden Sie die Seite neu.';
    return;
  }
  if (roleRow.role !== 'admin' && roleRow.role !== 'teacher') {
    window.location.href = pageForRole(roleRow.role);
    return;
  }

  // Admins: a new password is confirmed with the code from the app. Asked from the server, because
  // the stored session may be old. With the password alone only a new admin without app stays here.
  if (roleRow.role === 'admin') {
    const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
    if (factorError) {
      _pwEl('pw-loading').textContent = 'Die Seite konnte nicht geladen werden. Bitte prüfen Sie die Internetverbindung und laden Sie die Seite neu.';
      return;
    }
    _pwFactorId = currentFactorId(factors);
    if (sessionLevel(session) !== 'aal2' && (_pwFactorId || !mustChangePassword(session.user, 'admin'))) {
      window.location.href = 'second-step.html';
      return;
    }
    _pwEl('pw-code-group').hidden = !_pwFactorId;
  }

  _pwUser = session.user;
  _pwRole = roleRow.role;

  const forced = mustChangePassword(_pwUser, _pwRole);
  _pwEl('pw-user').textContent = _pwUser.email;
  _pwEl('pw-email').value      = _pwUser.email;
  _pwEl('pw-forced').hidden    = !forced;
  _pwEl('pw-cancel').hidden    = forced;
  _pwEl('pw-logout').hidden    = !forced;
  _pwEl('pw-loading').hidden   = true;
  _pwEl('pw-form').hidden      = false;
  _pwEl('pw-current').focus();
}

// ---- Rules and messages ----

// Returns the problem with the three entries as text, or null if they are fine.
function passwordProblem(current, next, repeat) {
  if (!current)                          return 'Bitte geben Sie Ihr bisheriges Passwort ein.';
  if (next.length < MIN_PASSWORD_LENGTH) return `Das neue Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`;
  if (next !== repeat)                   return 'Die beiden Eingaben des neuen Passworts sind verschieden.';
  if (next === current)                  return 'Das neue Passwort muss sich vom bisherigen unterscheiden.';
  return null;
}

// German text for an error of Supabase Auth.
function passwordErrorText(error) {
  if (error.status === 429)  return 'Zu viele Versuche. Bitte warten Sie einige Minuten.';
  switch (error.code) {
    case 'invalid_credentials': return 'Das bisherige Passwort ist falsch.';
    case 'same_password':       return 'Das neue Passwort muss sich vom bisherigen unterscheiden.';
    case 'weak_password':       return 'Dieses Passwort ist zu unsicher. Bitte wählen Sie ein anderes.';
    case 'user_banned':         return 'Ihr Zugang ist gesperrt. Bitte wenden Sie sich an einen Admin.';
    case 'insufficient_aal':    return 'Bitte melden Sie sich ab und mit dem Code aus Ihrer App neu an.';
    case 'session_not_found':
    case 'session_expired':     return 'Ihre Anmeldung ist abgelaufen. Bitte melden Sie sich neu an.';
  }
  if (error.name === 'AuthRetryableFetchError') return 'Keine Verbindung. Bitte prüfen Sie die Internetverbindung und versuchen Sie es noch einmal.';
  return 'Das Passwort konnte nicht geändert werden. Bitte versuchen Sie es noch einmal.';
}

function _pwError(text) {
  _pwEl('pw-error').textContent = text ?? '';
  _pwEl('pw-error').hidden      = !text;
}

function _pwBusy(busy) {
  _pwEl('pw-submit').disabled    = busy;
  _pwEl('pw-submit').textContent = busy ? 'Wird gespeichert…' : 'Passwort speichern';
}

// ---- Save ----

function _pwFailed(error, text) {
  console.error('Password change failed:', error);
  _pwBusy(false);
  _pwError(text);
}

async function submitPassword(event) {
  event.preventDefault();
  const current = _pwEl('pw-current').value;
  const next    = _pwEl('pw-new').value;

  const problem = passwordProblem(current, next, _pwEl('pw-repeat').value);
  const code    = cleanCode(_pwEl('pw-code').value);
  _pwError(problem ?? (_pwFactorId && !code ? 'Bitte geben Sie die 6 Ziffern aus Ihrer App ein.' : null));
  if (problem || (_pwFactorId && !code)) return;

  _pwBusy(true);

  // 1. Is it really this person?
  let { error } = await checkPassword(_pwUser.email, current);

  if (error) { _pwFailed(error, passwordErrorText(error)); return; }

  // 2. Admins: the code from the app.
  if (_pwFactorId) {
    ({ error } = await supabase.auth.mfa.challengeAndVerify({ factorId: _pwFactorId, code }));
    if (error) { _pwFailed(error, secondStepErrorText(error)); return; }
  }

  // 3. Save the new password (also removes the "must change" mark).
  ({ error } = await saveOwnPassword(next));
  if (error) { _pwFailed(error, passwordErrorText(error)); return; }

  // 4. End the sessions on other devices. The password is already changed, so a failure
  //    here is only mentioned.
  const { error: othersError } = await supabase.auth.signOut({ scope: 'others' });
  if (othersError) console.error('Ending other sessions failed:', othersError);

  _pwEl('pw-form').reset();
  _pwEl('pw-form').hidden   = true;
  _pwEl('pw-others').hidden = !othersError;
  _pwEl('pw-done').hidden   = false;
}

// ---- Buttons ----

function togglePasswords(show) {
  ['pw-current', 'pw-new', 'pw-repeat'].forEach(id => { _pwEl(id).type = show ? 'text' : 'password'; });
}

function leavePasswordPage() {
  window.location.href = pageForRole(_pwRole);
}

function cancelPassword() {
  leavePasswordPage();
}

async function logoutFromPassword() {
  await supabase.auth.signOut();
  window.location.href = 'login.html';
}
