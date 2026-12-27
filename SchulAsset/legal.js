// Datenschutz and Impressum: shows the school's own text instead of the general one in the file
// (OpenSpec change `school-identity-in-database`).
//
//   datenschutz.html?schule=188876   the text of this school (links in the portal)
//   datenschutz.html                 the text of the only school; with several schools the general one
//
// Asks the database directly, without the Supabase library: these pages load nothing from other hosts.
// If there is no answer or no text, the general text of the file stays.

(async function showLegalText() {
  const page    = document.querySelector('.legal-page');
  const content = document.getElementById('legal-content');
  const number  = new URLSearchParams(location.search).get('schule');
  const school  = /^\d{6}$/.test(number ?? '') ? number : null;

  page.classList.add('legal-waiting');   // do not show the general text for a moment first
  try {
    const query = new URLSearchParams({ p_text: page.dataset.text });
    if (school) query.set('p_school', school);
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/school_legal_text?${query}`,
      { headers: { apikey: SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const [text] = await response.json();
    if (text) {
      content.innerHTML = contractTextToHtml(text.body, {}, { title: 'h2', section: 'h2' });
      const name = document.getElementById('legal-school');
      name.textContent = text.school_name;
      name.hidden      = false;
      document.getElementById('placeholder-notice')?.remove();
    }
  } catch (e) {
    console.error('Legal text could not be loaded:', e);
    document.getElementById('legal-offline').hidden = false;
  } finally {
    page.classList.remove('legal-waiting');
  }
})();
