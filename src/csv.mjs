// Small dependency-free CSV parser. Handles quoted fields, escaped quotes (""),
// commas and newlines inside quotes, CRLF line endings and a leading BOM.

export function parseCsvRows(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false, i = 0, wasQuoted = false;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  const endField = () => { row.push(field); field = ''; wasQuoted = false; };
  const endRow = () => { endField(); rows.push(row); row = []; };
  for (; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === '' && !wasQuoted) { inQuotes = true; wasQuoted = true; }
    else if (c === ',') endField();
    else if (c === '\n') endRow();
    else if (c === '\r') { if (text[i + 1] === '\n') i++; endRow(); }
    else field += c;
  }
  if (inQuotes) throw new Error('Unterminated quoted field in CSV.');
  if (field !== '' || wasQuoted || row.length) endRow();
  return rows;
}

// Returns an array of objects keyed by the header row. Blank lines are skipped.
export function parseCsv(text) {
  const rows = parseCsvRows(text).filter(r => !(r.length === 1 && r[0] === ''));
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

export function toCsv(rows, columns) {
  const esc = v => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [columns, ...rows].map(r => r.map(esc).join(',')).join('\n') + '\n';
}
