// The versions of the Leihvertrag, read from the database (table contract_versions).
// Used by the portal, the admin area and the lookup page. New versions are made on the admin
// page "Leihvertrag" (views/contract.js); a published version can never change.
//
// Errors carry a code: 'unknown_contract' (there is no such version) or
// 'contract_load' (it could not be loaded, trying again may help).

const _contractFiles = {};   // version id → running or finished download (published versions only)

function _contractError(code, message, cause) {
  if (cause) console.error('Leihvertrag:', cause);
  return Object.assign(new Error(message), { code });
}

// The version families sign now: { id, body_text, published_at }.
async function loadCurrentContract() {
  const { data, error } = await supabase
    .from('contract_versions')
    .select('id, body_text, published_at')
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw _contractError('contract_load', 'Der Leihvertrag konnte nicht geladen werden. Bitte erneut versuchen.', error);
  if (!data) throw _contractError('unknown_contract', 'Es ist noch kein Leihvertrag veröffentlicht.');
  return data;
}

// The PDF of a published version with the places for signature and parent's name:
// { id, pdf (Uint8Array), signature: { x, y, width, height }, guardianName: { x, y, width } }.
// Loaded once per version; a failed download is forgotten, so the next click tries again.
function loadContractFile(id) {
  _contractFiles[id] ??= (async () => {
    const { data, error } = await supabase
      .from('contract_versions')
      .select('id, pdf_base64, signature_pos, guardian_pos')
      .eq('id', id)
      .not('published_at', 'is', null)
      .maybeSingle();
    if (error) throw _contractError('contract_load', 'Der Leihvertrag konnte nicht geladen werden. Bitte erneut versuchen.', error);
    if (!data) throw _contractError('unknown_contract', `Für die Vertragsversion ${id} gibt es keine Vorlage.`);
    return { id, pdf: base64ToBytes(data.pdf_base64), signature: data.signature_pos, guardianName: data.guardian_pos };
  })().catch(e => { delete _contractFiles[id]; throw e; });
  return _contractFiles[id];
}

// An address that opens the blank PDF in a new tab. Fetch it BEFORE the click: a tab that only
// opens after a download is blocked by some browsers (iPad).
async function contractPdfUrl(id) {
  const file = await loadContractFile(id);
  file.url ??= URL.createObjectURL(new Blob([file.pdf], { type: 'application/pdf' }));
  return file.url;
}

function base64ToBytes(base64) {
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}
