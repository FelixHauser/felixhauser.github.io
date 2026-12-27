// The own school after signing in: names, address, Schulträger and logo from the table `schools`
// (OpenSpec change `school-identity-in-database`). Admins edit them on the page "Schule" (views/school.js).
//
// The pages with the sign-in card do not use this file: they show schulasset_logo.png, because
// before signing in nobody knows which school a person belongs to.

const LANDING_LOGO   = 'schulasset_logo.png';
const SCHOOL_COLUMNS = 'school_number, name, short_name, address, authority, logo';   // not the long legal texts

let _school = null;   // running or finished request

// The own school. Asked once per page; a failed request is forgotten, so the next call tries again.
function loadSchool() {
  _school ??= (async () => {
    const { data, error } = await supabase.from('schools').select(SCHOOL_COLUMNS).maybeSingle();
    if (error || !data) {
      console.error('School could not be loaded:', error);
      throw new Error('Die Angaben zur Schule konnten nicht geladen werden. Bitte erneut versuchen.');
    }
    return data;
  })().catch(e => { _school = null; throw e; });
  return _school;
}

// After a change on the page "Schule".
function setSchool(row) {
  _school = Promise.resolve(row);
  return showSchool();
}

// The name for the Leihvertrag and the damage report. A new school may have only its long name.
const schoolShortName = school => school.short_name || school.name;

// The town of the school: the text after the postal code in its address, e.g. "Marl". Empty if there is none.
const schoolTown = school => (school.address || '').match(/\b\d{5}[ \t]+([^\n,]+)/)?.[1].trim() || '';

// Fills in the school on the page:
//   <img data-school-logo hidden>   its logo, or the one of the landing page (hidden until known)
//   [data-school-name]              its long name
//   [data-school-short-name]        its short name, or the long one
//   [data-school-address]           its address in one line
//   <a data-school-link>            gets the school number, so that the legal pages show its texts
// Never throws: without an answer the page works, only without the school's own data.
async function showSchool() {
  let school = {};
  try { school = await loadSchool(); } catch { /* already in the console */ }

  document.querySelectorAll('img[data-school-logo]').forEach(img => {
    img.src    = school.logo || LANDING_LOGO;
    img.alt    = school.name || '';
    img.hidden = false;
  });
  document.querySelectorAll('[data-school-name]').forEach(el => { el.textContent = school.name || ''; });
  document.querySelectorAll('[data-school-short-name]').forEach(el => { el.textContent = schoolShortName(school) || ''; });
  document.querySelectorAll('[data-school-address]').forEach(el => {
    el.textContent = (school.address || '').split('\n').join(' · ');
  });
  if (school.school_number) {
    document.querySelectorAll('a[data-school-link]').forEach(a => {
      a.href = `${a.getAttribute('href').split('?')[0]}?schule=${school.school_number}`;
    });
  }
}
