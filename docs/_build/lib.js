// Shared helpers for the socAil report documents (docx-js).
// FORMAT=html switches to the HTML backend (used to print the PDFs with Edge).
if (process.env.FORMAT === 'html') { module.exports = require('./lib_html'); return }
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, ImageRun, LevelFormat, BorderStyle, PageOrientation, Footer, Header, PageNumber, PageBreak,
} = require('docx')

const FONT = 'Arial'
const INK = '1C1A17'
const A4 = { width: 11906, height: 16838 }
const MARGIN = 1080 // 0.75 in
const PORTRAIT_W = A4.width - 2 * MARGIN // 9746
const LANDSCAPE_W = A4.height - 2 * MARGIN // 14678

// "plain **bold** _italic_ `code`" → TextRuns
function runs(text, base = {}) {
  const out = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_)/g
  let last = 0, m
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }))
    const t = m[0]
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...base }))
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: (base.size || 21) - 1, ...base, }))
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...base }))
    last = m.index + t.length
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }))
  return out
}

const P = (text, opts = {}) => new Paragraph({ children: runs(text, opts.run || {}), spacing: { after: 120, line: 288 }, alignment: opts.align || AlignmentType.JUSTIFIED, ...opts.para })
const H1 = text => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] })
const H2 = text => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] })
const bullet = (text, level = 0) => new Paragraph({ numbering: { reference: 'bullets', level }, children: runs(text), spacing: { after: 70, line: 276 }, alignment: AlignmentType.LEFT })
const numbered = (text, ref = 'numbers') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(text), spacing: { after: 80, line: 276 } })
const caption = text => new Paragraph({ children: [new TextRun({ text, italics: true, size: 19 })], alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 } })
const pageBreak = () => new Paragraph({ children: [new PageBreak()] })

const border = { style: BorderStyle.SINGLE, size: 4, color: '8A857D' }
const borders = { top: border, bottom: border, left: border, right: border }

// widths: relative numbers → scaled to total
function table(headers, rows, widths, total = PORTRAIT_W, opts = {}) {
  const sum = widths.reduce((a, b) => a + b, 0)
  const cols = widths.map(w => Math.floor((w / sum) * total))
  cols[cols.length - 1] = total - cols.slice(0, -1).reduce((a, b) => a + b, 0)
  const size = opts.size || 19
  const cell = (content, i, head) => new TableCell({
    borders,
    width: { size: cols[i], type: WidthType.DXA },
    shading: head ? { fill: 'EEF4C4', type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: String(content).split('\n').map(line => new Paragraph({ children: runs(line, { size, bold: head || undefined }), spacing: { after: 20, line: 252 } })),
  })
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: cols,
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: headers.map((h, i) => cell(h, i, true)) }),
      ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) })),
    ],
  })
}

function image(file, widthIn) {
  const buf = fs.readFileSync(file)
  // PNG size from IHDR
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
  const wpx = widthIn * 96
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    children: [new ImageRun({ type: 'png', data: buf, transformation: { width: wpx, height: (wpx * h) / w }, altText: { title: path.basename(file), description: path.basename(file), name: path.basename(file) } })],
  })
}

function titleBlock(docTitle, subtitle, team) {
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: docTitle, bold: true, size: 34 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: 'DBMS Mini Project', size: 24 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: subtitle, size: 22, italics: true })] }),
    ...(team ? [team] : []),
  ]
}

const TEAM = [['Johniton Mascarenhas', '24B-CO-028'], ['Naik Harsh', '24B-CO-038'], ['Shreya Upadhayay', '24B-CO-060']]
const teamTable = () => table(['Team Member', 'Roll Number'], TEAM, [3, 2], 6000)

function makeDoc({ title, sections }) {
  const footer = new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: `socAil · ${title} · Page `, size: 16, color: '6B6560' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '6B6560' })],
    })],
  })
  return new Document({
    creator: 'J. Mascarenhas, N. Harsh, S. Upadhayay',
    title,
    styles: {
      default: { document: { run: { font: FONT, size: 21, color: INK } } },
      paragraphStyles: [
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: INK }, paragraph: { spacing: { before: 300, after: 140 }, keepNext: true, keepLines: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: INK }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, keepLines: true, outlineLevel: 1 } },
      ],
    },
    numbering: {
      config: [
        { reference: 'bullets', levels: [0, 1].map(level => ({ level, format: LevelFormat.BULLET, text: level ? '–' : '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540 + level * 360, hanging: 270 } } } })) },
        ...['numbers', 'numbers2', 'numbers3'].map(reference => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] })),
      ],
    },
    sections: sections.map(s => ({
      properties: {
        page: {
          size: s.landscape ? { width: A4.width, height: A4.height, orientation: PageOrientation.LANDSCAPE } : { width: A4.width, height: A4.height },
          margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
        },
      },
      footers: { default: footer },
      children: s.children,
    })),
  })
}

async function save(doc, file) {
  fs.writeFileSync(file, await Packer.toBuffer(doc))
  console.log('wrote', file)
}

module.exports = { P, H1, H2, bullet, numbered, caption, pageBreak, table, image, titleBlock, teamTable, makeDoc, save, PORTRAIT_W, LANDSCAPE_W, AlignmentType }
