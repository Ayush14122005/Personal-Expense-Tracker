const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');

/**
 * Neutralize spreadsheet formula injection (CSV/Excel cells starting with =, +, -, @, tab, CR)
 */
function sanitizeSpreadsheetCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value) {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function generateCsvBuffer(columns = [], rows = []) {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(',')
  );
  // Prepend UTF-8 BOM for clean Excel opening
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
  return Buffer.from(csvContent, 'utf-8');
}

async function generateExcelBuffer({
  title = 'Financial Report',
  subtitle = '',
  columns = [],
  rows = [],
}) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Personal Expense Tracker';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Report');

  sheet.addRow([sanitizeSpreadsheetCell(title)]);
  sheet.getRow(1).font = { bold: true, size: 14 };
  if (subtitle) {
    sheet.addRow([sanitizeSpreadsheetCell(subtitle)]);
    sheet.getRow(2).font = { italic: true, size: 10, color: { argb: 'FF64748B' } };
  }
  sheet.addRow([]);

  const headerRow = sheet.addRow(columns.map((c) => c.header));
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1D4ED8' },
    };
  });

  columns.forEach((col, idx) => {
    sheet.getColumn(idx + 1).width = col.width || 18;
  });

  for (const row of rows) {
    sheet.addRow(
      columns.map((c) => {
        const val = row[c.key];
        return typeof val === 'number' ? val : sanitizeSpreadsheetCell(val);
      })
    );
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function generatePdfBuffer({
  title = 'Financial Report',
  subtitle = '',
  summaryLines = [],
  columns = [],
  rows = [],
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).font('Helvetica-Bold').text(title);
    if (subtitle) {
      doc.moveDown(0.3).fontSize(10).font('Helvetica').fillColor('#475569').text(subtitle);
    }
    doc.fillColor('#0f172a').moveDown(0.8);

    if (summaryLines.length > 0) {
      doc.fontSize(11).font('Helvetica-Bold').text('Summary');
      doc.moveDown(0.2).fontSize(10).font('Helvetica');
      for (const line of summaryLines) {
        doc.text(`• ${line}`);
      }
      doc.moveDown(0.8);
    }

    // Table header
    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const colWidth = columns.length > 0 ? pageWidth / columns.length : pageWidth;

    const drawHeader = () => {
      const y = doc.y;
      doc.font('Helvetica-Bold').fontSize(9);
      columns.forEach((c, idx) => {
        doc.text(String(c.header), doc.page.margins.left + idx * colWidth, y, {
          width: colWidth - 4,
          ellipsis: true,
        });
      });
      doc.moveDown(0.4);
      doc
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y)
        .strokeColor('#cbd5e1')
        .stroke();
      doc.moveDown(0.4);
    };

    if (columns.length > 0) {
      drawHeader();
      doc.font('Helvetica').fontSize(8.5);
      for (const row of rows) {
        if (doc.y > doc.page.height - 70) {
          doc.addPage();
          drawHeader();
          doc.font('Helvetica').fontSize(8.5);
        }
        const rowY = doc.y;
        columns.forEach((c, idx) => {
          const val = row[c.key] !== undefined && row[c.key] !== null ? String(row[c.key]) : '';
          doc.text(val, doc.page.margins.left + idx * colWidth, rowY, {
            width: colWidth - 4,
            ellipsis: true,
          });
        });
        doc.moveDown(0.35);
      }
    }

    doc.end();
  });
}

module.exports = {
  sanitizeSpreadsheetCell,
  escapeCsvCell,
  generateCsvBuffer,
  generateExcelBuffer,
  generatePdfBuffer,
};
