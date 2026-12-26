// The versions of the Leihvertrag. Used by the portal, the admin area, the lookup page
// and check-contract.js.
//
// Every version has its own folder with two files that say the same:
//   leihvertrag/<id>/vertrag.md    the text families read on the screen before signing
//   leihvertrag/<id>/vertrag.pdf   the fillable PDF that is downloaded after signing
//
// HOW TO PUBLISH A NEW VERSION
//   1. Create a new folder with both files. NEVER change the files of an existing version:
//      families have signed exactly that text.
//   2. Add an entry at the end of CONTRACT_VERSIONS (with the two positions explained there)
//      and set CURRENT_CONTRACT to its id.
//   3. Read the text on the screen against the PDF once.
//   4. Run ./bump-version.sh (it checks the files and protects the new version), then push.
// Families who already signed keep their version. A new assignment is signed under the current one.

const CONTRACT_VERSIONS = [
  // id = folder name and the version stored with each signature; usedSince = first day in SchulAsset
  // signature = where the signatures go on the LAST page of the PDF: the free space above the line
  //             "Unterschrift Schüler/in und Erziehungsberechtigte", in points (1/72 inch) from the
  //             bottom left corner of the page. The image is fitted into it without distortion.
  // guardianName = where the parent's name goes on the LAST page: next to that same line's label.
  //                x and y = start of the text, width = free space (a longer name is printed smaller).
  {
    id: '2.1_2025', usedSince: '2026-12-26',
    signature:    { x: 170, y: 237, width: 370, height: 62 },
    guardianName: { x: 285, y: 226, width: 255 },
  },
];

const CURRENT_CONTRACT = '2.1_2025';

// The version with this id and the addresses of its files, or null if there is no such version.
function findContract(id) {
  const version = CONTRACT_VERSIONS.find(v => v.id === id);
  return version
    ? { ...version, textUrl: `leihvertrag/${id}/vertrag.md`, pdfUrl: `leihvertrag/${id}/vertrag.pdf` }
    : null;
}

if (typeof module !== 'undefined') module.exports = { CONTRACT_VERSIONS, CURRENT_CONTRACT, findContract };
