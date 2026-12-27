// doc-generator.js
//
// Leihvertrag + Schadenmeldung: pdf-lib fills named form fields in a PDF template
// and downloads as .pdf.
//
// Verlustmeldung, Übergabeprotokoll, Rückgabeprotokoll: generated in-browser with jsPDF.
//
// All generate… functions are asynchronous and throw if the document could not be made.

// ── Shared helpers ────────────────────────────────────────────────

function _d(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function _dt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return _d(iso) + ' · ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
}


// ── Font ──────────────────────────────────────────────────────────
// The fonts built into PDF only know Western European letters (no ş, ğ, ı, Ł …). All documents
// therefore use Liberation Sans from our own fonts/ folder, which looks like Arial. It is loaded
// with the first document and kept until the page is closed. Without the font NO document is
// made: a wrong name in a signed document is worse than an error message.

const FONTKIT_URL = 'https://unpkg.com/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js';   // lets pdf-lib use own fonts
const _pdfLoads = {};   // running or finished downloads by address

// Runs `load` once per address; a failed download is forgotten, so the next click tries again.
function _loadOnce(url, load) {
  _pdfLoads[url] ??= load(url).catch(e => {
    delete _pdfLoads[url];
    console.error('[doc-generator] could not load', url, e);
    throw Object.assign(new Error('Die Schrift für das PDF konnte nicht geladen werden. Bitte erneut versuchen.'), { code: 'font' });
  });
  return _pdfLoads[url];
}

// style: 'Regular' or 'Bold'. Returns the font file as an ArrayBuffer.
function _loadFont(style) {
  return _loadOnce(`fonts/LiberationSans-${style}.ttf`, async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.arrayBuffer();
  });
}

function _loadFontkit() {
  return _loadOnce(FONTKIT_URL, url => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src     = url;
    script.onload  = () => resolve(window.fontkit);
    script.onerror = () => { script.remove(); reject(new Error('script not loaded')); };
    document.head.appendChild(script);
  }));
}

// Prepares a text for a PDF. hasLetter(codePoint) tells whether the font contains a letter.
//   - split letters are joined (u + ¨ → ü, as in names from Mac files)
//   - letters the font lacks (emoji, Arabic …) become an empty box
function _pdfText(text, hasLetter) {
  return [...text.normalize('NFC')
    .replace(/\r\n?/g, '\n').replace(/\t/g, ' ')
    .replace(/[\u200B-\u200F\uFE0E\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '')]   // invisible parts of emoji
    .map(c => c === '\n' || hasLetter(c.codePointAt(0)) ? c : '□').join('');
}

// The same for all texts of a record; pictures (signature_url) stay as they are.
function _pdfData(data, hasLetter) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) =>
    [key, typeof value === 'string' && key !== 'signature_url' ? _pdfText(value, hasLetter) : value]));
}

// Opens a PDF template for pdf-lib together with the font. source = address of a file, or its bytes.
async function _openTemplate(source) {
  const load = async () => {
    if (typeof source !== 'string') return source;
    const response = await fetch(source);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.arrayBuffer();
  };
  const [bytes, fontkit, fontFile] = await Promise.all([load(), _loadFontkit(), _loadFont('Regular')]);

  const pdfDoc = await window.PDFLib.PDFDocument.load(bytes);
  pdfDoc.registerFontkit(fontkit);
  const font    = await pdfDoc.embedFont(fontFile, { subset: true });   // only the used letters go into the file
  const letters = new Set(font.getCharacterSet());
  return { pdfDoc, form: pdfDoc.getForm(), font, hasLetter: code => letters.has(code) };
}


// ── Leihvertrag ───────────────────────────────────────────────────
// Template: the PDF of the version that was SIGNED, from the database (contracts.js).
// Form field names (views/contract.js checks them before a version can be saved):
//   last_name, first_name, address, school_name,
//   erz_last_name, erz_first_name, erz_address,
//   seriual_number (typo in the first PDF; serial_number works too), accepted_at,
//   signature and guardian_name (optional, they only mark a place and are removed)
//
// terms        = the terms_acceptance row (version, names, guardian, signature)
// currentPupil = the pupil of the iPad, ONLY if the contract belongs to the current assignment,
//                otherwise null. Used for older rows without a stored name.
// Errors carry a code: 'unknown_contract' (no such version), 'contract_load' or 'no_name'.
async function generateLeihvertrag(terms, serialNumber, currentPupil) {
  const contract = await loadContractFile(terms.terms_version);

  const pupil = terms.pupil_last_name
    ? { first_name: terms.pupil_first_name, last_name: terms.pupil_last_name, address: terms.pupil_address }
    : currentPupil;
  if (!pupil) {
    throw Object.assign(new Error('Bei diesem Vertrag ist kein Name gespeichert, und das iPad gehört inzwischen jemand anderem.'), { code: 'no_name' });
  }

  _downloadPdf(await makeLeihvertragPdf(contract, terms, serialNumber, pupil), `Leihvertrag_${serialNumber}.pdf`);
}

// Fills the PDF of a contract version and returns its bytes. Also used for the preview of a draft.
// contract = { pdf, signature, guardianName }, see loadContractFile() in contracts.js.
async function makeLeihvertragPdf(contract, terms, serialNumber, pupil) {
  const { pdfDoc, form, font, hasLetter } = await _openTemplate(contract.pdf);
  const lastPage = pdfDoc.getPages().at(-1);
  const text     = value => _pdfText(value || '', hasLetter);

  // These two only mark a place; the place itself is stored with the version.
  for (const name of ['signature', 'guardian_name']) _removeField(form, name);

  // The template repeats the parent's name just above "Unterschrift Schulleitung", where it looks
  // like the school's signature. It is left out there and written at the family's line below.
  _removeFieldFromPage(form, 'erz_first_name', lastPage);
  _removeFieldFromPage(form, 'erz_last_name',  lastPage);

  form.getTextField('last_name').setText(text(pupil.last_name));
  form.getTextField('first_name').setText(text(pupil.first_name));
  form.getTextField('address').setText(text(pupil.address));
  // The name at the time of signing, saved with the signature. The preview of a draft has none.
  form.getTextField('school_name').setText(text(terms.school_name || schoolShortName(await loadSchool())));
  form.getTextField('erz_last_name').setText(text(terms.erz_last_name));
  form.getTextField('erz_first_name').setText(text(terms.erz_first_name));
  form.getTextField('erz_address').setText(text(terms.erz_address));
  form.getTextField(form.getFieldMaybe('serial_number') ? 'serial_number' : 'seriual_number').setText(text(serialNumber));
  form.getTextField('accepted_at').setText(_d(terms.accepted_at));
  // text_12ihoi = "Dieses Dokument wurde digital erstellt..." — keep pre-filled text, do not overwrite

  form.updateFieldAppearances(font);
  form.flatten();

  const guardian = text([terms.erz_first_name, terms.erz_last_name].filter(Boolean).join(' '));
  if (guardian) {
    const label = `(${guardian})`, place = contract.guardianName;
    const size  = Math.min(9, 9 * place.width / font.widthOfTextAtSize(label, 9));   // smaller if too long
    lastPage.drawText(label, { x: place.x, y: place.y, size, font });
  }

  if (terms.signature_url) {
    try {
      const base64   = terms.signature_url.split(',')[1];
      const pngBytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const sigImage = await pdfDoc.embedPng(pngBytes);
      const box  = contract.signature;
      const size = sigImage.scaleToFit(box.width, box.height);
      lastPage.drawImage(sigImage, { x: box.x, y: box.y, ...size });
    } catch (e) {
      console.warn('[doc-generator] signature embed failed:', e);
    }
  }

  return pdfDoc.save();
}

function _downloadPdf(bytes, fileName) {
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

// Removes a form field completely (all its places on all pages), if it exists.
function _removeField(form, name) {
  const field = form.getFieldMaybe(name);
  if (!field) return;
  const places = field.acroField.getWidgets().map(widget => widget.dict);
  for (const page of form.doc.getPages()) {
    const onPage = page.node.Annots();
    for (let i = (onPage?.size() ?? 0) - 1; i >= 0; i--) {
      if (places.includes(onPage.lookup(i))) onPage.remove(i);
    }
  }
  form.acroForm.removeField(field.acroField);
}

// A form field can appear at several places of a PDF. This removes it from one page only.
function _removeFieldFromPage(form, name, page) {
  const places = form.getTextField(name).acroField.Kids();   // undefined if there is only one place
  const onPage = page.node.Annots();
  for (let i = (places?.size() ?? 0) - 1; i >= 0; i--) {
    const index = onPage?.indexOf(places.get(i)) ?? -1;
    if (index < 0) continue;
    onPage.remove(index);
    places.remove(i);
  }
}


// ── Reports: from the stored row to the PDF ──────────────────────
// Turns a row of `schadenmeldung` or `verlustmeldung` into the data for its PDF. The names come
// only from the row (stored when the report was filed), never from whoever has the iPad now.
// Rows without a stored person say so instead of naming somebody.

function reportPdfData(row, serialNumber) {
  const hasPerson = !!(row.person_first_name || row.person_last_name);
  return {
    ...row,
    serial_number:  serialNumber,
    first_name:     row.person_first_name,
    last_name:      hasPerson ? row.person_last_name : '(nicht gespeichert)',
    erz_first_name: hasPerson ? row.erz_first_name : null,
    erz_last_name:  hasPerson ? row.erz_last_name  : null,
    erz_address:    hasPerson ? row.erz_address    : null,
  };
}


// ── Schadenmeldung ────────────────────────────────────────────────
// Template: document_templates/Schadensmeldung_fillable.pdf (pdf-lib)
// Form field names:
//   serial_number, text_1agbk (Geräteart), date, description,
//   datum_eingetreten, datum_entdeckt,
//   "last_name, first_name", perpetrator,
//   "first_name_erz, last_name_erz; address_erz"

async function generateSchadenmeldung(data) {
  _downloadPdf(await makeSchadenmeldungPdf(data), `Schadenmeldung_${data.serial_number}.pdf`);
}

// Returns the bytes of the PDF; also used for the backup (views/old-data.js).
async function makeSchadenmeldungPdf(data) {
  const { pdfDoc, form, font, hasLetter } = await _openTemplate('document_templates/Schadensmeldung_fillable.pdf');
  data = _pdfData(data, hasLetter);

  // The school, its Schulträger and its town are not form fields: written onto the page.
  const own  = await loadSchool();
  const page = pdfDoc.getPages()[0];
  const sizeFor = (text, width) => Math.min(11, 11 * width / font.widthOfTextAtSize(text, 11));   // smaller if too long
  // right = where the text ends
  const drawRight = (text, right, y, size) => page.drawText(text, { x: right - font.widthOfTextAtSize(text, size), y, font, size });

  const school = _pdfText(schoolShortName(own), hasLetter);        // grey box behind "Schule:"
  page.drawText(school, { x: 116.3, y: 686.6, font, size: sizeFor(school, 243) });

  const authority = _pdfText(own.authority || '', hasLetter);      // above "Schule:", a long name above the box
  if (authority) {
    const size = sizeFor(authority, 80);
    if (size >= 8) drawRight(authority, 106, 699.4, size);
    else           page.drawText(authority, { x: 51.6, y: 719.5, font, size: sizeFor(authority, 500) });
  }

  const town = _pdfText(schoolTown(own), hasLetter);               // before the date
  if (town) drawRight(`${town},`, 475.8, 686.6, sizeFor(`${town},`, 105));

  const guardian = [
    [data.erz_first_name, data.erz_last_name].filter(Boolean).join(' '),
    data.erz_address || '',
  ].filter(Boolean).join('\n');

  form.getTextField('serial_number').setText(data.serial_number || '');
  form.getTextField('text_1agbk').setText('iPad');
  form.getTextField('date').setText(_d(data.filed_at));
  form.getTextField('description').setText(data.description || '');
  form.getTextField('datum_eingetreten').setText(_d(data.datum_eingetreten));
  form.getTextField('datum_entdeckt').setText(_d(data.datum_entdeckt));
  form.getTextField('last_name, first_name').setText(
    [data.last_name, data.first_name].filter(Boolean).join(', ')
  );
  form.getTextField('perpetrator').setText(data.perpetrator || '');
  form.getTextField('first_name_erz, last_name_erz; address_erz').setText(guardian);

  form.updateFieldAppearances(font);
  form.flatten();
  return pdfDoc.save();
}


// ── Verlustmeldung (jsPDF — in-site generated) ────────────────────

async function generateVerlustmeldung(data) {
  const doc = await _createPdf();
  _drawVerlustmeldung(doc, data);
  doc.save(`Verlustmeldung_${data.serial_number}.pdf`);
}

// Draws the report on the current page.
function _drawVerlustmeldung(doc, data) {
  data = _pdfData(data, doc.hasLetter);
  let y = _drawHeader(doc, 'Verlustmeldung');

  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text([doc.school.town, _d(data.filed_at)].filter(Boolean).join(', '), 190, 38, { align: 'right' });

  y = _section(doc, 'Gerät', y);
  y = _field(doc, 'Geräteart', 'iPad', 20, y);
  y = _field(doc, 'Seriennummer', data.serial_number, 20, y);

  y += 2;
  y = _section(doc, 'Nutzer / Nutzerin', y);
  y = _field(doc, 'Name, Vorname', [data.last_name, data.first_name].filter(Boolean).join(', '), 20, y);

  y += 2;
  y = _section(doc, 'Verlust', y);
  y = _field(doc, 'Datum des Verlusts',                _d(data.date_of_loss),   20, y);
  y = _field(doc, 'Ort des letzten bekannten Verbleibs', data.ort_verlust || '—', 20, y);
  y = _field(doc, 'Verlust bemerkt am',                _d(data.datum_bemerkt),  20, y);
  y = _field(doc, 'Aktenzeichen',                      data.police_report_number || '—', 20, y);

  doc.setFont('LiberationSans', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text('BESCHREIBUNG DER UMSTÄNDE', 20, y);
  y += 5;
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const circLines = doc.splitTextToSize(data.circumstances || '—', 170);
  doc.text(circLines, 20, y);
  y += circLines.length * 4.5 + 6;

  if (data.notitzen) {
    doc.setFont('LiberationSans', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text('NOTIZEN', 20, y);
    y += 5;
    doc.setFont('LiberationSans', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 30, 30);
    const notLines = doc.splitTextToSize(data.notitzen, 170);
    doc.text(notLines, 20, y);
    y += notLines.length * 4.5 + 6;
  }

  y += 2;
  y = _section(doc, 'Erziehungsberechtigte/r', y);
  const erzName = (data.erz_last_name || data.erz_first_name)
    ? `${data.erz_last_name || ''}, ${data.erz_first_name || ''}`.replace(/^,\s*/, '')
    : '—';
  y = _field(doc, 'Name, Vorname', erzName, 20, y);
  y = _field(doc, 'Anschrift', data.erz_address || '—', 20, y);

  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text('Bitte diese Verlustmeldung unverzüglich an die Schule weiterleiten.', 20, y + 2);
  doc.text('Falls das Gerät wieder aufgefunden wird, ist die Schule umgehend zu informieren.', 20, y + 6.5);

  _footer(doc, data.filed_at);
}


// ── Übergabeprotokoll / Rückgabeprotokoll (jsPDF) ────────────────

// New page with our font; doc.hasLetter(codePoint) tells whether the font contains a letter.
async function _createPdf() {
  const [regular, bold, school] = await Promise.all([_loadFont('Regular'), _loadFont('Bold'), loadSchool()]);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  for (const [file, style] of [[regular, 'normal'], [bold, 'bold']]) {
    let binary = '';   // jsPDF wants the file as text; in parts, because it is too long for one call
    const bytes = new Uint8Array(file);
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    doc.addFileToVFS(`LiberationSans-${style}.ttf`, btoa(binary));
    doc.addFont(`LiberationSans-${style}.ttf`, 'LiberationSans', style);
  }

  doc.setFont('LiberationSans', 'normal');
  const letters = doc.getFont().metadata;
  doc.hasLetter = code => letters.characterToGlyph(code) > 0;
  doc.school    = _pdfData({ name: school.name.toLocaleUpperCase('de-DE'),
    address: (school.address || '').split('\n').join(' · '), town: schoolTown(school) }, doc.hasLetter);   // for _drawHeader()
  return doc;
}

// One line that never leaves the page: a long text gets a smaller font.
function _fitText(doc, text, x, y, width) {
  if (!text) return;
  const size = doc.getFontSize();
  doc.setFontSize(Math.min(size, size * width / doc.getTextWidth(text)));
  doc.text(text, x, y);
  doc.setFontSize(size);
}

function _drawHeader(doc, title) {
  doc.setFont('LiberationSans', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(40, 40, 40);
  _fitText(doc, doc.school.name, 20, 20, 170);
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  _fitText(doc, doc.school.address, 20, 25, 170);
  doc.setFont('LiberationSans', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(30, 30, 30);
  doc.text(title, 20, 38);
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.4);
  doc.line(20, 42, 190, 42);
  return 52;
}

function _section(doc, title, y) {
  doc.setFont('LiberationSans', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  doc.text(title.toUpperCase(), 20, y);
  doc.setDrawColor(210, 210, 210);
  doc.setLineWidth(0.3);
  doc.line(20, y + 2, 190, y + 2);
  return y + 9;
}

function _field(doc, label, value, x, y) {
  doc.setFont('LiberationSans', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text(label.toUpperCase(), x, y);
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const lines = doc.splitTextToSize(String(value || '—'), 170);
  doc.text(lines, x, y + 5);
  return y + 5 + lines.length * 4.5 + 4;
}

function _check(doc, x, y, checked, label) {
  doc.setDrawColor(60, 60, 60);
  doc.setLineWidth(0.4);
  doc.rect(x, y - 3.5, 4, 4);
  if (checked) {
    doc.setFillColor(30, 120, 30);
    doc.rect(x + 0.8, y - 2.7, 2.4, 2.4, 'F');
  }
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const lines = doc.splitTextToSize(label, 155);
  doc.text(lines, x + 7, y);
  return y + lines.length * 5 + 2;
}

function _footer(doc, acceptedAt) {
  const y = 275;
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(150, 150, 150);
  doc.text('Dieses Dokument wurde digital erstellt und elektronisch akzeptiert.', 20, y);
  if (acceptedAt) doc.text('Datum: ' + _dt(acceptedAt), 20, y + 4.5);
}

async function generateUebergabeprotokoll(data) {
  const doc = await _createPdf();
  _drawUebergabeprotokoll(doc, data);
  doc.save(`Übergabeprotokoll_${data.serial_number}.pdf`);
}

// Draws the protocol on the current page.
function _drawUebergabeprotokoll(doc, data) {
  data = _pdfData(data, doc.hasLetter);
  let y = _drawHeader(doc, 'Übergabeprotokoll');

  y = _section(doc, 'Ausgabe', y);
  y = _field(doc, 'Ausgabe durch (Kürzel)', data.kurzel, 20, y);
  y += 2;
  y = _section(doc, 'Schüler / Schülerin', y);
  y = _field(doc, 'Name, Vorname', data.pupil_name, 20, y);
  y = _field(doc, 'Seriennummer', data.serial_number, 20, y);
  y += 2;
  y = _section(doc, 'Ausstattung', y);
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const equipLines = doc.splitTextToSize(
    'Hiermit bestätige ich den Erhalt: Apple iPad einschließlich Schutzhülle, Tastatur, Netzgerät, Netzkabel', 170
  );
  doc.text(equipLines, 20, y);
  y += equipLines.length * 4.5 + 6;
  y = _check(doc, 20, y, !!data.notes, 'Weiteres Zubehör: ' + (data.notes || '—'));
  y += 3;
  y = _section(doc, 'Zustand', y);
  y = _check(doc, 20, y, data.condition === 'neuwertig',    'Neuwertig');
  y = _check(doc, 20, y, data.condition === 'ohne_maengel', 'Ohne Mängel');
  y = _check(doc, 20, y, data.condition === 'mit_maengeln', 'Mit folgenden Mängeln:');
  if (data.condition === 'mit_maengeln' && data.maengel) {
    const ml = doc.splitTextToSize(data.maengel, 160);
    doc.setFont('LiberationSans', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text(ml, 27, y);
    y += ml.length * 4.5 + 3;
  }
  y += 4;
  y = _section(doc, 'Unterschrift', y);
  if (data.signature_url) {
    try { doc.addImage(data.signature_url, 'PNG', 20, y, 100, 33); }
    catch (e) { console.warn('[doc-generator] signature embed failed:', e); }
  }
  _footer(doc, data.accepted_at || data.created_at);
}

// Accessories lent with every iPad (Leihvertrag). A Rückgabeprotokoll stores the codes of the
// parts that were NOT returned in `missing_items`; [] = all returned, null = not recorded
// (protocols before 2026-12-27).
const ACCESSORIES = [
  { code: 'huelle',     label: 'Schutzhülle mit Tastatur' },
  { code: 'netzgeraet', label: 'Netzgerät' },
  { code: 'netzkabel',  label: 'Netzkabel' },
];

// German names of the missing parts, or of the returned ones (missing = false).
function accessoryLabels(missingItems, missing = true) {
  return ACCESSORIES.filter(a => missingItems.includes(a.code) === missing).map(a => a.label);
}

async function generateRueckgabeprotokoll(data) {
  const doc = await _createPdf();
  _drawRueckgabeprotokoll(doc, data);
  doc.save(`Rückgabeprotokoll_${data.serial_number}.pdf`);
}

// Several protocols in one file, one page each, to print for a whole class.
async function generateRueckgabeprotokolle(protocols, filename) {
  const doc = await _createPdf();
  protocols.forEach((data, i) => {
    if (i > 0) doc.addPage();
    _drawRueckgabeprotokoll(doc, data);
  });
  doc.save(filename);
}

// Draws one protocol on the current page; also used for the backup (views/old-data.js).
function _drawRueckgabeprotokoll(doc, data) {
  data = _pdfData(data, doc.hasLetter);
  let y = _drawHeader(doc, 'Rückgabeprotokoll');

  y = _section(doc, 'Annahme', y);
  y = _field(doc, 'Annahme durch (Kürzel)', data.kurzel, 20, y);
  y += 2;
  y = _section(doc, 'Schüler / Schülerin', y);
  y = _field(doc, 'Name, Vorname', data.pupil_name, 20, y);
  y = _field(doc, 'Seriennummer', data.serial_number, 20, y);
  y += 2;
  y = _section(doc, 'Ausstattung', y);
  doc.setFont('LiberationSans', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30, 30, 30);
  const accessoriesKnown = Array.isArray(data.missing_items);
  const retLines = doc.splitTextToSize(accessoriesKnown
    ? 'Hiermit bestätige ich die Rückgabe: ' + ['Apple iPad', ...accessoryLabels(data.missing_items, false)].join(', ')
    : 'Hiermit bestätige ich die Rückgabe: Apple iPad einschließlich Schutzhülle, Tastatur, Netzgerät, Netzkabel', 170
  );
  doc.text(retLines, 20, y);
  y += retLines.length * 4.5 + 6;
  if (accessoriesKnown && data.missing_items.length) {
    doc.setFont('LiberationSans', 'bold');
    doc.setTextColor(170, 30, 30);
    doc.text('NICHT zurückgegeben: ' + accessoryLabels(data.missing_items).join(', '), 20, y);
    y += 8;
  }
  y = _check(doc, 20, y, !!data.notes, 'Weiteres Zubehör: ' + (data.notes || '—'));
  y += 3;
  y = _section(doc, 'Zustand', y);
  y = _check(doc, 20, y, data.condition === 'ohne_maengel', 'Ohne Mängel');
  y = _check(doc, 20, y, data.condition === 'mit_maengeln', 'Funktionstüchtig, aber mit folgenden Mängeln:');
  y = _check(doc, 20, y, data.condition === 'defekt',       'Defekt (umgehende Meldung an das Amt für Schule und Sport)');
  if (data.condition !== 'ohne_maengel' && data.maengel) {
    const ml = doc.splitTextToSize(data.maengel, 160);
    doc.setFont('LiberationSans', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    doc.text(ml, 27, y);
    y += ml.length * 4.5 + 3;
  }
  if (data.condition === 'defekt' && data.defekt_beschreibung) {
    doc.setFont('LiberationSans', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text('BESCHREIBUNG DES DEFEKTS', 20, y);
    y += 5;
    doc.setFont('LiberationSans', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const dl = doc.splitTextToSize(data.defekt_beschreibung, 170);
    doc.text(dl, 20, y);
    y += dl.length * 4.5 + 3;
  }
  y += 4;
  y = _section(doc, 'Unterschrift', y);
  if (data.signature_url) {
    try { doc.addImage(data.signature_url, 'PNG', 20, y, 100, 33); }
    catch (e) { console.warn('[doc-generator] signature embed failed:', e); }
  }
  _footer(doc, data.accepted_at || data.created_at);
}
