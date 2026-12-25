'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, ArrowRight, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { Page, StepRibbon } from './shared';

const STEPS = [{ id: 'upload', label: 'Upload' }, { id: 'match', label: 'Match fields' }, { id: 'defaults', label: 'Set defaults' }, { id: 'issues', label: 'Row issues' }, { id: 'import', label: 'Import' }];
const DATASETS = ['Students', 'Faculty and staff', 'Guardians', 'Fee heads', 'Opening fee dues'];
const TARGETS = ['Enrollment number', 'Full name', 'Date of birth', 'Gender', 'Program', 'Division', 'Mobile number', 'Email', 'Guardian name', 'Category', 'Skip this column'];
const SOURCE_COLS: { col: string; sample: string; guess: string; required: boolean }[] = [
  { col: 'Roll No', sample: 'EIT261042', guess: 'Enrollment number', required: true },
  { col: 'Student Name', sample: 'Aarav Sharma', guess: 'Full name', required: true },
  { col: 'DOB', sample: '14-03-2008', guess: 'Date of birth', required: true },
  { col: 'Sex', sample: 'M', guess: 'Gender', required: false },
  { col: 'Course', sample: 'B.Tech CSE', guess: 'Program', required: true },
  { col: 'Section', sample: 'A', guess: 'Division', required: false },
  { col: 'Parent Mobile', sample: '9876543210', guess: 'Mobile number', required: true },
  { col: 'Remarks', sample: 'Hostel needed', guess: '', required: false },
];
interface Issue { id: string; row: number; column: string; value: string; issue: string; severity: string; fix: string }
const ISSUES: Issue[] = [
  { id: 'i1', row: 14, column: 'DOB', value: '31-02-2008', issue: 'Not a valid date', severity: 'Error', fix: 'Correct the date in the file' },
  { id: 'i2', row: 22, column: 'Parent Mobile', value: '98765', issue: 'Mobile number must have 10 digits', severity: 'Error', fix: 'Correct the number in the file' },
  { id: 'i3', row: 31, column: 'Roll No', value: 'EIT261042', issue: 'Duplicate of row 2', severity: 'Error', fix: 'Remove one of the two rows' },
  { id: 'i4', row: 47, column: 'Sex', value: 'Male', issue: 'Will be read as M', severity: 'Needs attention', fix: 'No action needed' },
  { id: 'i5', row: 52, column: 'Section', value: '', issue: 'Empty: default division will be used', severity: 'Needs attention', fix: 'Set a default on the previous step' },
  { id: 'i6', row: 63, column: 'Course', value: 'BTech CSE', issue: 'Close match to B.Tech CSE', severity: 'Needs attention', fix: 'Accept the suggested match' },
];

export function IngestionScreen({ label }: CustomProps) {
  const [i, setI] = React.useState(0);
  const [dataset, setDataset] = React.useState('Students');
  const [files, setFiles] = React.useState<File[]>([]);
  const [useSample, setUseSample] = React.useState(false);
  const [map, setMap] = React.useState<Record<string, string>>(() => Object.fromEntries(SOURCE_COLS.map((s) => [s.col, s.guess || 'Skip this column'])));
  const [defaults, setDefaults] = React.useState({ year: '2026-27', status: 'Active', division: 'A' });
  const [progress, setProgress] = React.useState<number | null>(null);
  const ready = files.length > 0 || useSample;
  const fileName = files[0]?.name ?? 'students_2026.xlsx';
  const missing = SOURCE_COLS.filter((s) => s.required && map[s.col] === 'Skip this column').length;
  const errors = ISSUES.filter((x) => x.severity === 'Error').length;

  const run = () => {
    setProgress(0); let p = 0;
    const t = setInterval(() => { p += 20; setProgress(p); if (p >= 100) { clearInterval(t); toast.success('Import finished', 'Sample screen: no records were created'); } }, 350);
  };
  const issueCols = React.useMemo<ColumnDef<Issue, any>[]>(() => [
    { accessorKey: 'row', header: 'Row', cell: ({ getValue }) => <span className="tabular">{getValue<number>()}</span> },
    { accessorKey: 'column', header: 'Column' },
    { accessorKey: 'value', header: 'Value', cell: ({ getValue }) => <span className="tabular">{getValue<string>() || 'Empty'}</span> },
    { accessorKey: 'issue', header: 'Issue' },
    { accessorKey: 'severity', header: 'Severity', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>() === 'Error' ? 'Error' : 'Needs attention'} /> },
    { accessorKey: 'fix', header: 'Suggested fix' },
  ], []);

  return (
    <Page title={label} description="Bring existing records into the ERP from a spreadsheet, check them, then import.">
      <Card className="mb-4 p-2"><StepRibbon steps={STEPS} current={i} onSelect={setI} done={(k) => k < i} /></Card>

      {i === 0 && (
        <Card className="mx-auto max-w-3xl space-y-4 p-6">
          <div><h2 className="text-section text-navy">Upload your file</h2><p className="text-sm text-text-secondary">Excel or CSV, up to 5 MB, with column names in the first row.</p></div>
          <Field label="What are you importing?">{(a) => <Select {...a} value={dataset} onValueChange={setDataset} options={DATASETS.map((d) => ({ value: d, label: d }))} />}</Field>
          <Field label="File">{(a) => <FileUpload id={a.id} files={files} onFilesChange={(f) => { setFiles(f); setUseSample(false); }} accept=".xlsx,.csv" onError={(m) => toast.error('File rejected', m)} />}</Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => toast.info('Template downloaded', 'Sample screen: no file was created')}><Download />Download template</Button>
            <Button variant="ghost" size="sm" onClick={() => { setUseSample(true); setFiles([]); }}><FileSpreadsheet />Use sample file</Button>
            {useSample && <span className="text-support text-success-fg">students_2026.xlsx selected: 64 rows</span>}
          </div>
        </Card>)}

      {i === 1 && (
        <Card className="p-5">
          <div className="mb-3"><h2 className="text-section text-navy">Match fields</h2><p className="text-sm text-text-secondary">Each column in {fileName} goes to a field in the ERP. Required fields must be matched.</p></div>
          {missing > 0 && <Alert variant="warning" className="mb-3">{missing} required column(s) are skipped. Match them to continue.</Alert>}
          <div className="overflow-x-auto"><table className="w-full min-w-[38.75rem] text-sm">
            <caption className="sr-only">Column mapping</caption>
            <thead><tr className="border-b border-border text-left text-support text-text-secondary"><th scope="col" className="py-2 pr-3 font-medium">Column in your file</th><th scope="col" className="px-3 py-2 font-medium">Sample value</th><th scope="col" className="px-3 py-2 font-medium">Goes to</th><th scope="col" className="py-2 pl-3 font-medium">Required</th></tr></thead>
            <tbody>{SOURCE_COLS.map((s) => (
              <tr key={s.col} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 pr-3 text-left font-medium">{s.col}</th>
                <td className="px-3 py-2 tabular text-text-secondary">{s.sample}</td>
                <td className="px-3 py-2"><div className="w-56"><Select aria-label={`Field for ${s.col}`} value={map[s.col]} onValueChange={(v) => setMap((m) => ({ ...m, [s.col]: v }))} options={TARGETS.map((t) => ({ value: t, label: t }))} /></div></td>
                <td className="py-2 pl-3">{s.required ? <StatusBadge status="Yes" /> : <span className="text-subtle">Optional</span>}</td>
              </tr>))}</tbody>
          </table></div>
        </Card>)}

      {i === 2 && (
        <Card className="mx-auto max-w-3xl p-6">
          <div className="mb-4"><h2 className="text-section text-navy">Set defaults</h2><p className="text-sm text-text-secondary">Used where a row leaves a field empty.</p></div>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Academic year">{(a) => <Select {...a} value={defaults.year} onValueChange={(v) => setDefaults((d) => ({ ...d, year: v }))} options={['2026-27', '2025-26'].map((v) => ({ value: v, label: v }))} />}</Field>
            <Field label="Status">{(a) => <Select {...a} value={defaults.status} onValueChange={(v) => setDefaults((d) => ({ ...d, status: v }))} options={['Active', 'Inactive'].map((v) => ({ value: v, label: v }))} />}</Field>
            <Field label="Division">{(a) => <Select {...a} value={defaults.division} onValueChange={(v) => setDefaults((d) => ({ ...d, division: v }))} options={['A', 'B', 'C'].map((v) => ({ value: v, label: v }))} />}</Field>
          </div>
        </Card>)}

      {i === 3 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Rows read" value="64" /><MetricCard label="Ready to import" value={String(64 - ISSUES.length)} /><MetricCard label="Need attention" value={String(ISSUES.length - errors)} /><MetricCard label="Errors" value={String(errors)} hint="Skipped unless fixed" />
          </div>
          <EnterpriseDataTable<Issue> columns={issueCols} data={ISSUES} getRowId={(r) => r.id} exportName="import-row-issues" searchPlaceholder="Search issues..."
            filters={[{ id: 'severity', label: 'Severity', type: 'select', options: [{ value: 'Error', label: 'Error' }, { value: 'Needs attention', label: 'Needs attention' }] }]} />
        </div>)}

      {i === 4 && (
        <Card className="mx-auto max-w-3xl space-y-4 p-6">
          <div><h2 className="text-section text-navy">Ready to import</h2><p className="text-sm text-text-secondary">{58} rows will be added to {dataset.toLowerCase()}. {errors} rows with errors will be skipped.</p></div>
          {progress !== null && <div className="flex items-center gap-3"><Progress value={progress} label="Import progress" tone={progress === 100 ? 'success' : 'primary'} /><span className="tabular text-sm">{progress}%</span></div>}
          <Button onClick={run} disabled={progress !== null && progress < 100}><Upload />Start import</Button>
        </Card>)}

      <div className="mx-auto mt-4 flex max-w-3xl items-center justify-between">
        <Button variant="outline" onClick={() => setI((n) => n - 1)} disabled={i === 0}><ArrowLeft />Back</Button>
        {i < STEPS.length - 1 && <Button onClick={() => setI((n) => n + 1)} disabled={(i === 0 && !ready) || (i === 1 && missing > 0)}>Next<ArrowRight /></Button>}
      </div>
    </Page>
  );
}
