// Turns the text of a Leihvertrag version (or a legal text of the school) into HTML for the screen.
//
// Supported, one block per paragraph (blocks are separated by an empty line):
//   # Title        ## Section        - list item        (1) numbered point        plain text
//   {schueler} {adresse} {schule} {seriennummer} {erziehungsberechtigte}   are filled in
// Everything else is shown as it is written. All text is escaped, also the filled-in values.

// headings: the HTML tags for the two kinds of headings (the legal pages use other ones).

function contractTextToHtml(markdown, values = {}, headings = { title: 'h3', section: 'h4' }) {
  const inline = text => escapeHtml(text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all));

  return markdown.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/).map(block => {
    const text = block.trim();
    if (text.startsWith('## ')) return `<${headings.section}>${inline(text.slice(3))}</${headings.section}>`;
    if (text.startsWith('# '))  return `<${headings.title}>${inline(text.slice(2))}</${headings.title}>`;
    if (text.startsWith('- ')) {
      return `<ul>${text.split(/\n(?=- )/).map(item => `<li>${inline(item.slice(2))}</li>`).join('')}</ul>`;
    }
    const point = text.match(/^(\(\d+\)) ([\s\S]*)$/);
    if (point) return `<p class="terms-point"><span>${point[1]}</span> <span>${inline(point[2])}</span></p>`;
    return `<p>${inline(text)}</p>`;
  }).join('\n');
}

if (typeof module !== 'undefined') module.exports = { contractTextToHtml };
