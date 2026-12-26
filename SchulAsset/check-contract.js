#!/usr/bin/env node
// check-contract.js — protects the published versions of the Leihvertrag.
//
//     node check-contract.js      (bump-version.sh runs it before every upload)
//
// Families have signed exactly the files of a version, so they must never change. The fingerprints
// (SHA-256) of all published files are kept in leihvertrag/checksums.json. New versions are added
// there; a changed or missing file is an error.
// Only if NOBODY has signed a version yet, its entry in checksums.json may be deleted by hand,
// to correct a mistake in it.

const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { createHash } = require('crypto');

// The form fields that doc-generator.js fills ("seriual_number" is the real name in the PDF).
const PDF_FIELDS = ['last_name', 'first_name', 'address', 'school_name', 'erz_last_name',
  'erz_first_name', 'erz_address', 'seriual_number', 'accepted_at'];
const FILES = ['vertrag.md', 'vertrag.pdf'];

// Names of all form fields in a PDF (also inside compressed parts of the file).
function pdfFieldNames(buffer) {
  const raw = buffer.toString('latin1');
  let all = raw;
  for (const m of raw.matchAll(/(?<!end)stream\r?\n/g)) {
    const start = m.index + m[0].length;
    try { all += zlib.inflateSync(buffer.subarray(start, raw.indexOf('endstream', start))).toString('latin1'); }
    catch { /* not a compressed text part (e.g. an image) */ }
  }
  return new Set([...all.matchAll(/\/T\s*\(([^)]*)\)/g)].map(m => m[1]));
}

// Returns { errors, added, checksums }. `checksums` is the content for checksums.json.
function checkContracts(root, { CONTRACT_VERSIONS, CURRENT_CONTRACT }, known) {
  const errors = [], added = [], checksums = structuredClone(known);
  const ids = CONTRACT_VERSIONS.map(v => v.id);

  if (!ids.includes(CURRENT_CONTRACT)) errors.push(`CURRENT_CONTRACT "${CURRENT_CONTRACT}" is not in CONTRACT_VERSIONS.`);
  for (const v of CONTRACT_VERSIONS) {
    if (!['x', 'y', 'width', 'height'].every(k => v.signature?.[k] > 0)) errors.push(`Version ${v.id} has no complete signature position.`);
    if (!['x', 'y', 'width'].every(k => v.guardianName?.[k] > 0)) errors.push(`Version ${v.id} has no complete position for the parent's name (guardianName).`);
  }
  if (new Set(ids).size !== ids.length) errors.push('A version id appears twice in CONTRACT_VERSIONS.');
  for (const id of Object.keys(known)) {
    if (!ids.includes(id)) errors.push(`Version ${id} was published but is missing in CONTRACT_VERSIONS.`);
  }

  for (const id of ids) {
    const problems = [], sums = {};
    for (const file of FILES) {
      const full = path.join(root, 'leihvertrag', id, file);
      if (!fs.existsSync(full)) { problems.push(`${id}/${file} is missing.`); continue; }
      const content = fs.readFileSync(full);
      sums[file] = createHash('sha256').update(content).digest('hex');
      if (known[id] && known[id][file] !== sums[file]) {
        problems.push(`${id}/${file} was changed after it was published. Undo the change and publish a new version instead.`);
      }
      if (file === 'vertrag.md' && !content.toString('utf8').includes(id)) {
        problems.push(`${id}/${file} does not contain the version id "${id}".`);
      }
      if (file === 'vertrag.pdf') {
        const fields = pdfFieldNames(content);
        const missing = PDF_FIELDS.filter(f => !fields.has(f));
        if (missing.length) problems.push(`${id}/${file} lacks the form fields: ${missing.join(', ')}.`);
      }
    }
    errors.push(...problems);
    if (!known[id] && !problems.length) { checksums[id] = sums; added.push(id); }
  }
  return { errors, added, checksums };
}

if (require.main === module) {
  const sumsFile = path.join(__dirname, 'leihvertrag', 'checksums.json');
  const known = fs.existsSync(sumsFile) ? JSON.parse(fs.readFileSync(sumsFile, 'utf8')) : {};
  const { errors, added, checksums } = checkContracts(__dirname, require('./leihvertrag/versions.js'), known);
  if (errors.length) {
    console.error('Leihvertrag: ERROR\n' + errors.map(e => '  - ' + e).join('\n'));
    process.exit(1);
  }
  if (added.length) fs.writeFileSync(sumsFile, JSON.stringify(checksums, null, 2) + '\n');
  console.log(`Leihvertrag: OK${added.length ? ` (new, now protected: ${added.join(', ')})` : ''}`);
}

module.exports = { checkContracts, pdfFieldNames };
