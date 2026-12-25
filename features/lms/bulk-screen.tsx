'use client';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, Upload, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { THEAD, th } from '@/features/inventory/common';
import { fmtInt } from '@/lib/mock/gen';
import { bulkUpload, type BulkKind, type BulkResult } from '@/services/lms';
import { toast } from '@/stores/toast-store';
import { useScope } from './common';

interface Col { key: string; label: string; required?: boolean; aliases?: string[] }
interface Spec { kind: BulkKind; title: string; note: string; cols: Col[]; sample: string[][] }

const SPECS: Spec[] = [
  {
    kind: 'chapters', title: 'Chapters', note: 'Adds chapters to the semester and subject you choose.',
    cols: [{ key: 'name', label: 'Chapter name', required: true, aliases: ['chapter', 'chapter_name', 'name'] }, { key: 'description', label: 'Description', aliases: ['desc', 'chapter_desc', 'description'] },
      { key: 'show_hide', label: 'Show', aliases: ['show', 'visible', 'show_hide'] }, { key: 'availability', label: 'Available', aliases: ['available', 'availability'] }],
    sample: [['Introduction to Drawing', 'Basics of the subject', 'Yes', 'Yes'], ['Geometrical Constructions', '', 'Yes', 'Yes']],
  },
  {
    kind: 'topics', title: 'Topics', note: 'Adds topics to chapters of the semester and subject you choose. Fill Parent topic to add a sub-topic.',
    cols: [{ key: 'chapter', label: 'Chapter', required: true, aliases: ['chapter', 'chapter_name'] }, { key: 'topic', label: 'Parent topic', aliases: ['parent_topic', 'parent'] },
      { key: 'name', label: 'Topic name', required: true, aliases: ['name', 'topic', 'topic_name', 'sub_topic', 'sub_topic_name'] }, { key: 'description', label: 'Description', aliases: ['desc', 'description'] }, { key: 'show_hide', label: 'Show', aliases: ['show', 'visible', 'show_hide'] }],
    sample: [['Introduction to Drawing', '', 'Drawing instruments', '', 'Yes'], ['Introduction to Drawing', 'Drawing instruments', 'Using a compass', '', 'Yes']],
  },
  {
    kind: 'contents', title: 'Content links', note: 'Adds link content (videos, web pages) to chapters, topics or sub-topics. Files cannot be uploaded in bulk.',
    cols: [{ key: 'chapter', label: 'Chapter', required: true, aliases: ['chapter', 'chapter_name'] }, { key: 'topic', label: 'Topic', aliases: ['topic', 'topic_name'] }, { key: 'sub_topic', label: 'Sub-topic', aliases: ['sub_topic', 'subtopic', 'sub_topic_name'] },
      { key: 'title', label: 'Title', required: true, aliases: ['title', 'content_title', 'name'] }, { key: 'category', label: 'Category', aliases: ['category', 'content_category'] }, { key: 'link', label: 'Link', required: true, aliases: ['link', 'url'] },
      { key: 'description', label: 'Description', aliases: ['desc', 'description'] }, { key: 'show_hide', label: 'Show', aliases: ['show', 'visible', 'show_hide'] }],
    sample: [['Introduction to Drawing', 'Drawing instruments', '', 'Using a compass', 'Video', 'https://example.com/compass', 'Short demo', 'Yes']],
  },
];

/** Split a pasted sheet or CSV into cells. The delimiter (tab, semicolon or comma) is taken from the first line; quoted cells may hold delimiters and line breaks. */
function parseSheet(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const delim = first.includes('\t') ? '\t' : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && cell === '') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

const norm = (h: string) => h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s-]+/g, '_');
const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function mapRows(spec: Spec, sheet: string[][]): { rows: Record<string, string>[]; error: string | null } {
  if (sheet.length < 2) return { rows: [], error: 'The sheet needs a header row and at least one data row.' };
  const head = sheet[0].map(norm);
  const index: Record<string, number> = {};
  for (const c of spec.cols) {
    // exact key first, so "topic" means the parent column in the topics sheet and the topic name column elsewhere
    const at = head.indexOf(c.key) >= 0 ? head.indexOf(c.key) : head.findIndex((h) => (c.aliases ?? []).includes(h) && !Object.values(index).includes(head.indexOf(h)));
    if (at >= 0) index[c.key] = at;
  }
  const missing = spec.cols.filter((c) => c.required && index[c.key] === undefined).map((c) => c.label);
  if (missing.length) return { rows: [], error: `Missing column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}.` };
  const rows = sheet.slice(1).map((r) => Object.fromEntries(spec.cols.map((c) => [c.key, (index[c.key] === undefined ? '' : (r[index[c.key]] ?? '')).trim()])));
  return { rows, error: rows.length > 500 ? 'Upload at most 500 rows at a time.' : null };
}

function BulkPanel({ spec }: { spec: Spec }) {
  const qc = useQueryClient();
  const scope = useScope('subject', 'subject');
  const [text, setText] = React.useState('');
  const [busy, setBusy] = React.useState<'check' | 'save' | null>(null);
  const [result, setResult] = React.useState<BulkResult | null>(null);
  const parsed = React.useMemo(() => (text.trim() ? mapRows(spec, parseSheet(text)) : null), [text, spec]);
  const ready = !!scope.standard && !!scope.subject && !!parsed && !parsed.error && parsed.rows.length > 0;
  React.useEffect(() => { setResult(null); }, [text, scope.standard, scope.subject]);

  const submit = async (dry: boolean) => {
    if (!ready || !parsed || !scope.standard || !scope.subject) return;
    setBusy(dry ? 'check' : 'save');
    try {
      const res = await bulkUpload(spec.kind, { standard_id: scope.standard, subject_id: scope.subject, rows: parsed.rows, dry_run: dry });
      setResult(res);
      if (res.data.saved) {
        toast.success('Uploaded', res.message);
        setText('');
        for (const k of ['lms-chapters', 'lms-topics', 'lms-contents', 'lms-courses']) qc.invalidateQueries({ queryKey: ['live', k] });
      }
    } catch (e) { toast.error('Upload failed', (e as Error).message); } finally { setBusy(null); }
  };
  const template = () => {
    const csv = [spec.cols.map((c) => c.label), ...spec.sample].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${spec.kind}-template.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const onFile = async (f: File | undefined) => { if (f) setText(await f.text()); };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">{spec.note}</p>
      {scope.picker}
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm">Columns: {spec.cols.map((c) => <span key={c.key} className="mr-2 font-medium text-navy">{c.label}{c.required ? '*' : ''}</span>)}</p>
          <Button type="button" variant="outline" size="sm" onClick={template}><Download className="size-3.5" />Download template</Button>
        </div>
        <Field label="Choose a CSV file" helper="Export your Excel sheet as CSV, or paste the rows below straight from Excel.">{(a) => <input {...a} type="file" accept=".csv,.txt,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm" />}</Field>
        <Field label="Or paste the rows">{(a) => <Textarea {...a} rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={spec.cols.map((c) => c.label).join('\t')} className="font-mono text-xs" />}</Field>
      </Card>
      {parsed?.error && <Alert variant="danger">{parsed.error}</Alert>}
      {parsed && !parsed.error && <Alert variant="info">{fmtInt(parsed.rows.length)} row{parsed.rows.length === 1 ? '' : 's'} read. Check them first, then upload. Nothing is saved unless every row is valid.</Alert>}
      {(!scope.standard || !scope.subject) && text.trim() && <Alert variant="warning">Choose a semester and subject to continue.</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={!ready} loading={busy === 'check'} onClick={() => submit(true)}><CheckCircle2 className="size-3.5" />Check rows</Button>
        <Button type="button" disabled={!ready} loading={busy === 'save'} onClick={() => submit(false)}><Upload className="size-3.5" />Upload rows</Button>
      </div>
      {result && (
        <div className="space-y-2">
          <Alert variant={result.data.failed ? 'danger' : 'success'}>{result.message}</Alert>
          {result.data.failed > 0 && (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm tabular" style={{ minWidth: '32rem' }}>
                  <thead className={THEAD}><tr><th className={th}>Row</th><th className={th}>Name</th><th className={th}>Problem</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {result.data.results.filter((r) => !r.ok).map((r) => (
                      <tr key={r.row}>
                        <td className="whitespace-nowrap px-4 py-2.5">{r.row + 1}</td>
                        <td className="px-4 py-2.5">{parsed?.rows[r.row - 1]?.name || parsed?.rows[r.row - 1]?.title || '-'}</td>
                        <td className="px-4 py-2.5"><span className="inline-flex items-center gap-1.5 text-danger-fg"><XCircle className="size-3.5" />{r.message}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

export function BulkUploadScreen() {
  return (
    <Tabs defaultValue="chapters">
      <TabsList>{SPECS.map((s) => <TabsTrigger key={s.kind} value={s.kind}>{s.title}</TabsTrigger>)}</TabsList>
      {SPECS.map((s) => <TabsContent key={s.kind} value={s.kind}><BulkPanel spec={s} /></TabsContent>)}
    </Tabs>
  );
}
