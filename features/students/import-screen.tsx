'use client';
import * as React from 'react';
import { Download, FileUp, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionLabel, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Select } from '@/components/ui/select';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE, fmtDate } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { PROGRAM_LIST, opts } from '@/features/academics/data';

const COLUMNS = ['first_name', 'last_name', 'gender', 'dob', 'mobile', 'email', 'father_name', 'mother_name', 'program', 'semester', 'division', 'category', 'house', 'admission_date', 'enrollment_no', 'gr_no'];
const ERRORS = [
  { row: 7, field: 'mobile', error: 'Mobile number must be 10 digits starting with 6 to 9' }, { row: 15, field: 'enrollment_no', error: 'Enrolment number EIT261042 already exists' },
  { row: 22, field: 'division', error: 'Division D is not set up for B.Tech Computer Science semester 1' }, { row: 31, field: 'dob', error: 'Date of birth is missing' },
  { row: 48, field: 'category', error: 'Category "Open" is not in the category master' }, { row: 64, field: 'email', error: 'Email address is not valid' },
  { row: 77, field: 'admission_date', error: 'Admission date is after today' }, { row: 90, field: 'gender', error: 'Gender must be Female, Male or Other' },
];
const HISTORY = [{ file: 'first-year-intake.xlsx', on: '2026-07-18', rows: 412, ok: 409, by: 'Admissions office' }, { file: 'lateral-entry.csv', on: '2026-08-02', rows: 38, ok: 38, by: 'Admissions office' }, { file: 'house-allocation.csv', on: '2026-08-06', rows: 120, ok: 117, by: 'Student affairs' }];

/** Bulk import: template, upload, validate, then import the valid rows. */
export function ImportScreen({ label }: CustomProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [update, setUpdate] = React.useState(false); const [creds, setCreds] = React.useState(true);
  const [phase, setPhase] = React.useState<'idle' | 'validating' | 'validated' | 'imported'>('idle');
  const total = 120; const bad = ERRORS.length;
  const download = () => { const b = new Blob([`${COLUMNS.join(',')}\n`], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'student-import-template.csv'; a.click(); URL.revokeObjectURL(a.href); };
  const validate = async () => { setPhase('validating'); await new Promise((r) => setTimeout(r, 900)); setPhase('validated'); };
  const doImport = async () => { setPhase('validating'); await new Promise((r) => setTimeout(r, 1000)); setPhase('imported'); toast.success('Import completed', `Sample: ${total - bad} students were not saved to a server`); };

  return (
    <>
      <PageHeader title={label} description="Create or update many students from one spreadsheet." actions={<Button variant="outline" onClick={download}><Download />Download template</Button>} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-2"><Badge>1</Badge><h2 className="text-card-title text-navy">Upload file</h2></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="Admit into program" helper="Used when the sheet has no program column.">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field></div>
            <FileUpload files={files} onFilesChange={(f) => { setFiles(f); setPhase('idle'); }} accept=".csv,.xlsx" maxSizeMB={10} multiple={false} onError={(m) => toast.error('File rejected', m)} />
            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center gap-3"><Switch id="imp-update" checked={update} onCheckedChange={setUpdate} aria-label="Update existing students" /><OptionLabel id="imp-update" helper="Match on enrolment number and overwrite changed fields.">Update existing students</OptionLabel></div>
              <div className="flex items-center gap-3"><Switch id="imp-cred" checked={creds} onCheckedChange={setCreds} aria-label="Send login credentials" /><OptionLabel id="imp-cred" helper="Email portal login details to new students and parents.">Send login credentials</OptionLabel></div>
            </div>
            <div className="flex justify-end"><Button disabled={!files.length || phase === 'imported'} loading={phase === 'validating'} onClick={validate}><ShieldCheck />Validate file</Button></div>
          </Card>

          {(phase === 'validated' || phase === 'imported') && (
            <Card className="space-y-4 p-5">
              <div className="flex items-center gap-2"><Badge>2</Badge><h2 className="text-card-title text-navy">Validation result</h2></div>
              <div className="grid grid-cols-3 gap-3"><MetricCard label="Rows read" value={String(total)} /><MetricCard label="Ready to import" value={String(total - bad)} /><MetricCard label="With errors" value={String(bad)} /></div>
              <Alert variant={phase === 'imported' ? 'success' : 'warning'} title={phase === 'imported' ? 'Import completed' : 'Rows with errors are skipped'}>{phase === 'imported' ? `${total - bad} students were created. Download the error file to fix and re-upload the rest.` : 'Fix the rows below in your sheet and upload again, or import the valid rows now.'}</Alert>
              <div className="overflow-x-auto rounded-control border border-border">
                <table className="w-full min-w-[32.5rem] text-sm"><caption className="sr-only">Rows with validation errors</caption>
                  <thead><tr className="border-b border-border bg-background text-left text-support text-text-secondary"><th scope="col" className="px-3 py-2 font-semibold">Row</th><th scope="col" className="px-3 py-2 font-semibold">Column</th><th scope="col" className="px-3 py-2 font-semibold">Problem</th><th scope="col" className="px-3 py-2 font-semibold">Status</th></tr></thead>
                  <tbody>{ERRORS.map((e) => <tr key={e.row} className="border-b border-border last:border-0"><td className="px-3 py-2 tabular">{e.row}</td><td className="px-3 py-2 font-mono text-support">{e.field}</td><td className="px-3 py-2">{e.error}</td><td className="px-3 py-2"><StatusBadge status="Rejected" /></td></tr>)}</tbody></table>
              </div>
              <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => toast.success('Error file downloaded', 'Sample: no file was generated')}><Download />Download error rows</Button><Button disabled={phase === 'imported'} onClick={doImport}><FileUp />Import {total - bad} valid rows</Button></div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-2 text-card-title text-navy">Template columns</h2>
            <p className="mb-3 text-support text-text-secondary">Keep these headings exactly. Dates are dd-mm-yyyy.</p>
            <div className="flex flex-wrap gap-1.5">{COLUMNS.map((c) => <Badge key={c} variant="neutral" className="font-mono">{c}</Badge>)}</div>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-card-title text-navy">Recent imports</h2>
            <ul className="divide-y divide-border">{HISTORY.map((h) => <li key={h.file} className="py-2.5"><p className="text-sm font-medium">{h.file}</p><p className="text-support text-text-secondary">{fmtDate(h.on)} by {h.by}. {h.ok} of {h.rows} rows imported.</p></li>)}</ul>
          </Card>
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
