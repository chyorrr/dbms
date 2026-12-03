// HTML backend with the same API as lib.js, used to print the reports to PDF with headless Edge
// (FORMAT=html node req.js). Produces print-ready A4 HTML next to the .docx files.
const fs = require('fs')
const path = require('path')

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function inline(text) {
  return esc(text)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s.,;:)]|$)/g, '$1<i>$2</i>')
}
const AlignmentType = { LEFT: 'left', CENTER: 'center', JUSTIFIED: 'justify' }
const P = (text, opts = {}) => {
  const st = []
  if (opts.align) st.push(`text-align:${opts.align}`)
  if (opts.run?.size) st.push(`font-size:${opts.run.size / 2}pt`)
  if (opts.run?.italics) st.push('font-style:italic')
  if (opts.para?.indent) st.push('padding-left:2.2em;text-indent:-2.2em')
  return text ? `<p style="${st.join(';')}">${inline(text)}</p>` : '<div style="height:6pt"></div>'
}
const H1 = t => `<h1>${esc(t)}</h1>`
const H2 = t => `<h2>${esc(t)}</h2>`
const bullet = t => `<ul><li>${inline(t)}</li></ul>`
const counters = {}
const numbered = (t, ref = 'numbers') => { counters[ref] = (counters[ref] || 0) + 1; return `<ol start="${counters[ref]}"><li>${inline(t)}</li></ol>` }
const caption = t => `<p class="cap">${esc(t)}</p>`
const pageBreak = () => '<div class="pb"></div>'
function table(headers, rows, widths, _total, opts = {}) {
  const sum = widths.reduce((a, b) => a + b, 0)
  const fs_ = opts.size ? `font-size:${opts.size / 2}pt` : ''
  const cols = widths.map(w => `<col style="width:${((w / sum) * 100).toFixed(1)}%">`).join('')
  const cell = (c, tag) => `<${tag}>${String(c).split('\n').map(inline).join('<br>')}</${tag}>`
  return `<table style="${fs_};${_total && _total < 7000 ? 'width:' + Math.round(_total / 1440 * 96) + 'px' : ''}"><colgroup>${cols}</colgroup><thead><tr>${headers.map(h => cell(h, 'th')).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => cell(c, 'td')).join('')}</tr>`).join('')}</tbody></table>`
}
function image(file, widthIn) {
  const b64 = fs.readFileSync(file).toString('base64')
  return `<p class="img"><img src="data:image/png;base64,${b64}" style="width:${widthIn}in"></p>`
}
function titleBlock(docTitle, subtitle) {
  return [`<div class="title">${esc(docTitle)}</div>`, `<div class="sub">DBMS Mini Project</div>`, `<div class="sub2">${esc(subtitle)}</div>`]
}
const TEAM = [['Johniton Mascarenhas', '24B-CO-028'], ['Naik Harsh', '24B-CO-038'], ['Shreya Upadhayay', '24B-CO-060']]
const teamTable = () => table(['Team Member', 'Roll Number'], TEAM, [3, 2], 6000)

function makeDoc({ title, sections }) {
  const css = `
  @page { size: A4; margin: 0.75in 0.75in 0.85in; @bottom-center { content: "socAil · ${title} · Page " counter(page); font: 8pt Arial; color: #6B6560; } }
  @page land { size: A4 landscape; margin: 0.6in 0.75in 0.75in; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; color: #1C1A17; line-height: 1.38; margin: 0; }
  .land { page: land; }
  section + section { break-before: page; }
  h1 { font-size: 14pt; margin: 16pt 0 7pt; break-after: avoid; }
  h2 { font-size: 11.5pt; margin: 11pt 0 5pt; break-after: avoid; }
  p { margin: 0 0 6pt; text-align: justify; }
  ul, ol { margin: 0 0 3.5pt; padding-left: 2.1em; }
  li { margin: 0; }
  table { border-collapse: collapse; width: 100%; margin: 4pt 0 10pt; font-size: 9.5pt; line-height: 1.28; }
  th, td { border: 0.5pt solid #8A857D; padding: 3pt 5pt; vertical-align: top; text-align: left; }
  th { background: #EEF4C4; }
  tr { break-inside: avoid; }
  thead { display: table-header-group; }
  code { font-family: Consolas, monospace; font-size: 92%; }
  .cap { text-align: center; font-style: italic; font-size: 9.5pt; margin: 3pt 0 10pt; }
  .img { text-align: center; margin: 6pt 0 2pt; break-inside: avoid; }
  .title { text-align: center; font-weight: bold; font-size: 17pt; margin-top: 4pt; }
  .sub { text-align: center; font-size: 12pt; margin: 3pt 0; }
  .sub2 { text-align: center; font-style: italic; font-size: 11pt; margin-bottom: 14pt; }
  .pb { break-after: page; }`
  const body = sections.map(s => `<section class="${s.landscape ? 'land' : ''}">${s.children.join('\n')}</section>`).join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>${body}</body></html>`
}
async function save(html, file) {
  const out = file.replace(/\.docx$/, '.html')
  fs.writeFileSync(out, html)
  console.log('wrote', out)
}
module.exports = { P, H1, H2, bullet, numbered, caption, pageBreak, table, image, titleBlock, teamTable, makeDoc, save, PORTRAIT_W: 9746, LANDSCAPE_W: 14678, AlignmentType }
