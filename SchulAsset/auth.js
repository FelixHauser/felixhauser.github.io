// Auth logic — login, logout, role detection, and page routing.

// Called when the login form is submitted.
async function handleLogin(event) {
  event.preventDefault();

  const usernameRaw = document.getElementById('username').value.trim();
  const password    = document.getElementById('password').value;
  const errorDiv    = document.getElementById('error-msg');
  const loginBtn    = document.getElementById('login-btn');

  // Hide any previous error and show loading state.
  hideError();
  setLoading(true);

  // Build the email Supabase Auth expects.
  // Admins type their real email; students type their serial number.
  // The @ check lets us distinguish the two without a separate toggle.
  const email = usernameRaw.includes('@')
    ? usernameRaw
    : `${usernameRaw.toUpperCase()}@schulasset.local`;

  // Attempt sign-in.
  const { data: authData, error: authError } =
    await supabase.auth.signInWithPassword({ email, password });

  if (authError) {
    showError(signInErrorText(authError));
    setLoading(false);
    return;
  }

  // Look up the user's role so we know which interface to show.
  const { data: roleRow, error: roleError } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', authData.user.id)
    .single();

  if (roleError || !roleRow) {
    showError(t('login.errorNoRole'));
    await supabase.auth.signOut();
    setLoading(false);
    return;
  }

  if (roleRow.role === 'admin') rememberAdminSession(authData.user.id);

  // Route to the correct interface (or first to password.html / second-step.html).
  window.location.href = pageAfterLogin(authData.session, roleRow.role);
}

// --- Forgot / reset password ---

// On page load: if the URL contains a recovery token (user clicked the reset email link),
// skip the login form and show the new-password form instead.
window.addEventListener('load', () => {
  // QR code auto-login: login.html#sn=SERIAL&pw=PASSWORD (new cards) or
  // login.html?sn=SERIAL&pw=PASSWORD (cards printed earlier). See qr-login-url.js.
  const qr = parseQrLogin(window.location.search, window.location.hash);
  if (qr) {
    // Remove the credentials from the address bar right away, so they do not stay
    // visible or in the browser history. replaceState: no reload, no history entry.
    history.replaceState(null, '', window.location.pathname);
    document.getElementById('login-form').hidden     = true;
    document.getElementById('autologin-msg').hidden  = false;
    _autoLogin(qr.sn, qr.pw);
    return;
  }

  // Reset link from the e-mail: Supabase adds either a session or an error after the #.
  const link = new URLSearchParams(window.location.hash.slice(1));
  if (link.get('type') === 'recovery' || link.has('error_code')) {
    history.replaceState(null, '', window.location.pathname);   // no tokens in the address bar
    _openResetLink(link);
    return;
  }

  _forwardSignedInAdmin();
});

// An admin who is still signed in does not need the form (OpenSpec change `stay-signed-in`).
// Families and Lehrkräfte get it as before: a family may want to sign in for a second child.
async function _forwardSignedInAdmin() {
  const { session, role } = await currentLogin();
  if (session && role === 'admin') window.location.replace(pageAfterLogin(session, role));
}

// The app whose code is needed to save a new password after a reset link, or null.
let _resetFactorId = null;

// Signs the person in with the session from the reset link, then shows the new-password form.
// Done by hand because supabase-client.js switches off detectSessionInUrl. Without this step
// saving failed with "Auth session missing" (or would have changed the password of whoever
// was still signed in in this browser).
async function _openResetLink(link) {
  const { error } = link.has('error_code')
    ? { error: link.get('error_code') }
    : await supabase.auth.setSession({
        access_token:  link.get('access_token')  ?? '',
        refresh_token: link.get('refresh_token') ?? '',
      });

  if (error) {
    console.error('Reset link failed:', error);
    showError(t('login.errorResetLink'));
    return;
  }

  // Admins with a second sign-in step: Supabase only saves a new password together with the code.
  const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
  if (factorError) {
    console.error('Reset link failed:', factorError);
    showError(t('login.errorResetLink'));
    return;
  }
  _resetFactorId = currentFactorId(factors);
  document.getElementById('reset-code-group').hidden = !_resetFactorId;
  showNewPasswordForm();
}

async function _autoLogin(sn, pw) {
  const email = `${sn.toUpperCase()}@schulasset.local`;
  const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password: pw });

  if (error || !authData?.user) {
    document.getElementById('login-form').hidden = false;
    showError(signInErrorText(error));
    return;
  }

  const { data: roleRow } = await supabase
    .from('user_roles').select('role').eq('user_id', authData.user.id).single();

  if (!roleRow) {
    await supabase.auth.signOut();
    document.getElementById('login-form').hidden = false;
    showError(t('login.errorNoRole'));
    return;
  }

  window.location.href = pageForRole(roleRow.role);
}

function showForgotForm() {
  document.getElementById('login-form').hidden    = true;
  document.getElementById('forgot-section').hidden = false;
  document.getElementById('new-password-section').hidden = true;
  document.getElementById('reset-msg').hidden = true;
}

function showLoginForm() {
  document.getElementById('login-form').hidden    = false;
  document.getElementById('forgot-section').hidden = true;
  document.getElementById('new-password-section').hidden = true;
}

function showNewPasswordForm() {
  document.getElementById('login-form').hidden    = true;
  document.getElementById('forgot-section').hidden = true;
  document.getElementById('new-password-section').hidden = false;
}

async function handleForgotPassword() {
  const email   = document.getElementById('reset-email').value.trim();
  const msgEl   = document.getElementById('reset-msg');
  msgEl.hidden  = true;

  if (!email) {
    msgEl.textContent = t('login.errorEmailRequired');
    msgEl.hidden = false;
    return;
  }

  const redirectTo = window.location.href.split('#')[0];
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  if (error) {
    msgEl.textContent = t('login.errorPrefix') + ' ' + error.message;
    msgEl.className   = 'error-msg';
    msgEl.hidden      = false;
    return;
  }

  msgEl.textContent = t('login.resetLinkSent');
  msgEl.className   = 'success-msg';
  msgEl.hidden      = false;
}

async function handleNewPassword() {
  const password = document.getElementById('new-password').value;
  const msgEl    = document.getElementById('new-pw-msg');
  msgEl.hidden   = true;

  if (password.length < MIN_PASSWORD_LENGTH) {
    msgEl.textContent = t('login.errorPasswordTooShort');
    msgEl.hidden = false;
    return;
  }

  if (_resetFactorId) {
    const code = cleanCode(document.getElementById('reset-code').value);
    const { error: codeError } = code
      ? await supabase.auth.mfa.challengeAndVerify({ factorId: _resetFactorId, code })
      : { error: { code: 'mfa_verification_failed' } };
    if (codeError) {
      console.error('Second step failed:', codeError);
      msgEl.textContent = isWrongCode(codeError)
        ? t('login.errorCode')
        : t('login.errorPrefix') + ' ' + codeError.message;
      msgEl.hidden = false;
      return;
    }
    // Confirmed for this session: not asked again if saving fails, for example for a weak password.
    _resetFactorId = null;
    document.getElementById('reset-code-group').hidden = true;
  }

  const { data, error } = await saveOwnPassword(password);

  if (error) {
    msgEl.textContent = t('login.errorPrefix') + ' ' + error.message;
    msgEl.hidden = false;
    return;
  }

  msgEl.textContent = t('login.passwordSaved');
  msgEl.hidden = false;

  // Admins go back to the admin area, teachers to the lookup page.
  const { data: roleRow } = await supabase
    .from('user_roles').select('role').eq('user_id', data.user.id).single();
  const { data: { session } } = await supabase.auth.getSession();
  if (roleRow?.role === 'admin') rememberAdminSession(session.user.id);
  const target = pageAfterLogin(session, roleRow?.role);
  setTimeout(() => { window.location.href = target; }, 1500);
}

// --- Helper functions ---

// pageForRole() and pageAfterLogin() live in account-pages.js.

// Why did the sign-in fail? Checked by status and name, because Supabase may change its texts.
// A locked account gets the general text, too: strangers must not learn which accounts exist.
function signInErrorText(error) {
  if (error?.status === 429) return t('login.errorTooManySignIns');                     // limit per internet connection
  if (error?.name === 'AuthRetryableFetchError') return t('login.errorNoConnection');   // offline or no answer
  return t('login.errorInvalidCredentials');
}

function showError(message) {
  const el = document.getElementById('error-msg');
  el.textContent = message;
  el.hidden = false;
}

function hideError() {
  const el = document.getElementById('error-msg');
  el.hidden = true;
}

function setLoading(isLoading) {
  const btn  = document.getElementById('login-btn');
  const span = btn.querySelector('span');
  btn.disabled = isLoading;
  span.textContent = isLoading ? t('login.loggingIn') : t('login.loginButton');
}
