// Shared by login.html, password.html, second-step.html, admin.html and lookup.html:
// which page a signed-in person belongs on, and the rules for passwords people choose themselves.

// Minimum length of a password chosen by a teacher or admin. The texts in translations.js
// (login.errorPasswordTooShort) and password.html name the same number.
// Not set in Supabase: that setting would also apply to the generated iPad portal passwords.
const MIN_PASSWORD_LENGTH = 10;

// The page each role belongs on after login.
function pageForRole(role) {
  if (role === 'admin')   return 'admin.html';
  if (role === 'teacher') return 'lookup.html';
  return 'portal.html';
}

// True if a teacher or admin still uses a password that was generated for them.
// The mark is set by the Edge Functions create-staff-account and manage-staff-account and
// removed together with saving a new password (saveOwnPassword below).
function mustChangePassword(user, role) {
  return (role === 'admin' || role === 'teacher')
    && user?.user_metadata?.must_change_password === true;
}

// How far a session is signed in: 'aal1' = password only, 'aal2' = password and code from the app.
// Read from the session's token. Only for choosing the page: the database checks it itself.
function sessionLevel(session) {
  try {
    const payload = session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).aal ?? 'aal1';
  } catch {
    return 'aal1';
  }
}

// The page that has to come before the normal one, or null.
//   Admins need the second sign-in step (OpenSpec change `admin-second-step`): enter the code, or
//   set it up. A new admin first replaces the generated password, then sets up the second step.
function requiredStep(session, role) {
  const mustChange = mustChangePassword(session.user, role);
  if (role === 'admin' && sessionLevel(session) !== 'aal2') {
    const hasApp = (session.user.factors ?? []).some(f => f.status === 'verified');
    return mustChange && !hasApp ? 'password.html' : 'second-step.html';
  }
  return mustChange ? 'password.html' : null;
}

// The page to open after signing in.
function pageAfterLogin(session, role) {
  return requiredStep(session, role) ?? pageForRole(role);
}

// The app whose code counts, from the answer of supabase.auth.mfa.listFactors(); null without one.
// Several only exist if removing an old app failed: the newest is the one in use.
function currentFactorId(factors) {
  const newest = [...factors.totp].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return newest?.id ?? null;
}

// Is it an error because of the code itself (mistyped or expired)?
function isWrongCode(error) {
  return ['mfa_verification_failed', 'mfa_verification_rejected', 'mfa_challenge_expired'].includes(error.code);
}

// The 6 digits of a typed or pasted code, or null.
function cleanCode(text) {
  const code = text.replace(/\s/g, '');
  return /^\d{6}$/.test(code) ? code : null;
}

// German text for an error of the second sign-in step.
function secondStepErrorText(error) {
  if (error.status === 429) return 'Zu viele Versuche. Bitte warten Sie einige Minuten.';
  if (isWrongCode(error)) return 'Der Code ist falsch oder abgelaufen. Bitte geben Sie den aktuellen Code ein. Klappt es mehrmals nicht, prüfen Sie, ob Datum und Uhrzeit Ihres Geräts automatisch eingestellt werden.';
  switch (error.code) {
    case 'mfa_factor_not_found':  return 'Diese App ist nicht mehr eingerichtet. Bitte laden Sie die Seite neu.';
    case 'user_banned':           return 'Ihr Zugang ist gesperrt. Bitte wenden Sie sich an einen Admin.';
    case 'session_not_found':
    case 'session_expired':       return 'Ihre Anmeldung ist abgelaufen. Bitte melden Sie sich neu an.';
  }
  if (error.name === 'AuthRetryableFetchError') return 'Keine Verbindung. Bitte prüfen Sie die Internetverbindung und versuchen Sie es noch einmal.';
  return 'Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.';
}

// Saves a new password for the signed-in person and removes the mark in the same request,
// so the two can never get out of step.
function saveOwnPassword(password) {
  return supabase.auth.updateUser({ password, data: { must_change_password: false } });
}

// ---- Staying signed in (OpenSpec change `stay-signed-in`) ----
//
// Supabase keeps a session in this browser until "Abmelden". For admins that is only wanted on the
// own computer, so there is a switch (Verwaltung → Anmeldung), off by default:
//   on    localStorage has an entry for this login: the session stays.
//   off   the session ends when the browser is closed. Noticed by a cookie without an end date, which
//         the browser deletes when it closes and which all its tabs share. If it is missing, the
//         session is ended before any data is shown.
// Families and Lehrkräfte are not affected: only pages that know "this is an admin" call
// rememberAdminSession().

const STAY_KEY          = 'schulasset-stay-';           // + user id: the switch is on for this login
const ADMIN_SESSION_KEY = 'schulasset-admin-session';   // user id of the admin signed in in this browser
const BROWSER_COOKIE    = 'schulasset-browser-open';

const staysSignedIn = userId => localStorage.getItem(STAY_KEY + userId) === '1';

function setStaySignedIn(userId, stay) {
  if (stay) localStorage.setItem(STAY_KEY + userId, '1');
  else      localStorage.removeItem(STAY_KEY + userId);
}

// To be called as soon as an admin has signed in, and on every page an admin opens.
function rememberAdminSession(userId) {
  localStorage.setItem(ADMIN_SESSION_KEY, userId);
  const folder = location.pathname.replace(/[^/]*$/, '');
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${BROWSER_COOKIE}=1; path=${folder}; SameSite=Strict${secure}`;
}

// Was the browser closed since this admin signed in, and the switch is off?
function _endedWithBrowser(userId) {
  return localStorage.getItem(ADMIN_SESSION_KEY) === userId
    && !staysSignedIn(userId)
    && !document.cookie.split('; ').includes(BROWSER_COOKIE + '=1');
}

// Who is signed in here? Returns { session, role, error }.
//   session null, error null   nobody (or the session has just been ended, see above)
//   role null, error null      the login has no role
//   error                      not known, for example without a connection: do NOT sign out
async function currentLogin() {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (!session) {
    const offline = sessionError?.name === 'AuthRetryableFetchError';
    return { session: null, role: null, error: offline ? sessionError : null };
  }
  if (_endedWithBrowser(session.user.id)) {
    await signOutHere();
    return { session: null, role: null, error: null };
  }

  const { data, error } = await supabase
    .from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle();
  if (error) return { session, role: null, error };
  if (data?.role === 'admin') rememberAdminSession(session.user.id);
  return { session, role: data?.role ?? null, error: null };
}

// Signs out on this device only; other devices of the same login stay signed in.
function signOutHere() {
  localStorage.removeItem(ADMIN_SESSION_KEY);
  return supabase.auth.signOut({ scope: 'local' });
}

// Covers the page when it is not known who is signed in. Trying again just loads the page again.
function showConnectionProblem(error) {
  console.error('Reading the sign-in failed:', error);
  const box = document.createElement('div');
  box.id = 'connection-problem';
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;'
    + 'justify-content:center;gap:1rem;padding:1.5rem;background:#fff;color:#1f2937;text-align:center;line-height:1.5';
  box.innerHTML = `
    <p style="max-width:24rem">Die Seite konnte nicht geladen werden. Bitte prüfen Sie die Internetverbindung.<br>
      Sie bleiben angemeldet.</p>
    <button type="button" onclick="location.reload()" style="padding:0.7rem 1.4rem;border:0;border-radius:8px;
      background:#1E3A5F;color:#fff;font:inherit;font-weight:600;cursor:pointer">Erneut versuchen</button>
    <button type="button" onclick="signOutHere().then(() => { location.href = 'login.html'; })" style="border:0;
      background:none;color:#6b7280;font:inherit;text-decoration:underline;cursor:pointer">Abmelden</button>`;
  document.body.appendChild(box);
}
