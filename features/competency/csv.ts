import type { CompetencyImportRow } from '@/services/competency';

/** CSV import / export of the Competency Library: the same columns and header names as the G2G screen. */
const HEADERS: Record<string, keyof CompetencyImportRow> = {
  name: 'name', 'competency name': 'name', competency: 'name', title: 'name', code: 'code', 'competency code': 'code',
  description: 'description', category: 'competency_type', competency_type: 'competency_type', type: 'competency_type',
};

function parse(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, field]); row = []; field = '';
    } else field += c;
  }
  rows.push([...row, field]);
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export function parseCompetencyCsv(text: string): { rows: CompetencyImportRow[]; error: string | null } {
  const table = parse(text.replace(/^\uFEFF/, ''));
  if (table.length < 2) return { rows: [], error: 'The file needs a header row and at least one competency.' };
  const keys = table[0].map((h) => HEADERS[h.trim().toLowerCase()]);
  if (!keys.includes('name')) return { rows: [], error: 'No "Name" column found. Download the template to see the expected columns.' };
  return {
    error: null,
    rows: table.slice(1).map((cells) => {
      const row: CompetencyImportRow = { name: '' };
      keys.forEach((key, i) => { const v = (cells[i] ?? '').trim(); if (key && v && !row[key]) row[key] = v; });
      return row;
    }),
  };
}

export function downloadCsv(name: string, header: string[], rows: (string | null | undefined)[][]) {
  // A leading = + - @ would be run as a formula by a spreadsheet.
  const cell = (v: string | null | undefined) => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const body = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${body}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
