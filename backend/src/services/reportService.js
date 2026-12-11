const PDFDocument = require('pdfkit');

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function generateCsv(columns, rows) {
  const header = columns.map((c) => escapeCsvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => escapeCsvCell(row[c.key])).join(','));
  return [header, ...lines].join('\r\n');
}

function generatePdfBuffer({ title, subtitle, columns, rows }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text(title, { align: 'left' });
    if (subtitle) {
      doc.moveDown(0.3).fontSize(10).fillColor('#555555').text(subtitle);
    }
    doc.fillColor('#000000').moveDown(0.8);

    // Column headers
    const colWidth = Math.floor(515 / Math.max(1, columns.length));
    let y = doc.y;
    doc.fontSize(9).font('Helvetica-Bold');
    columns.forEach((col, idx) => {
      doc.text(col.label, 40 + idx * colWidth, y, { width: colWidth - 6, ellipsis: true });
    });

    y = doc.y + 4;
    doc.moveTo(40, y).lineTo(555, y).stroke();
    y += 6;

    doc.font('Helvetica').fontSize(8.5);
    for (const row of rows) {
      if (y > 760) {
        doc.addPage();
        y = 40;
      }
      columns.forEach((col, idx) => {
        const val = row[col.key] !== undefined && row[col.key] !== null ? String(row[col.key]) : '';
        doc.text(val, 40 + idx * colWidth, y, { width: colWidth - 6, ellipsis: true });
      });
      y += 18;
    }

    doc.end();
  });
}

module.exports = { generateCsv, generatePdfBuffer };
