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
