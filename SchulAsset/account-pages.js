// Shared by login.html, password.html, admin.html and lookup.html:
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

// The page to open after signing in: a generated password has to be changed first.
function pageAfterLogin(user, role) {
  return mustChangePassword(user, role) ? 'password.html' : pageForRole(role);
}

// Saves a new password for the signed-in person and removes the mark in the same request,
// so the two can never get out of step.
function saveOwnPassword(password) {
  return supabase.auth.updateUser({ password, data: { must_change_password: false } });
}
