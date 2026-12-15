'use client';
import * as React from 'react';
import { Save } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { cellError, MarkGrid, type GridCol, type GridValues } from './mark-grid';
import { makeStudents, PROGRAM_OPTIONS } from './shared';

/** Learning outcome indicators for one subject (legacy: lo_master, lo_indicator, learning_outcome_student_marks). */
const SUBJECTS: Record<string, GridCol[]> = {
  'Operating Systems': [{ key: 'lo1', label: 'LO1 Process scheduling', max: 5 }, { key: 'lo2', label: 'LO2 Synchronisation', max: 5 }, { key: 'lo3', label: 'LO3 Memory management', max: 5 }, { key: 'lo4', label: 'LO4 File systems', max: 5 }],
  'Database Systems': [{ key: 'lo1', label: 'LO1 ER modelling', max: 5 }, { key: 'lo2', label: 'LO2 SQL queries', max: 5 }, { key: 'lo3', label: 'LO3 Normalisation', max: 5 }, { key: 'lo4', label: 'LO4 Transactions', max: 5 }],
  'Machine Learning': [{ key: 'lo1', label: 'LO1 Regression', max: 5 }, { key: 'lo2', label: 'LO2 Classification', max: 5 }, { key: 'lo3', label: 'LO3 Model evaluation', max: 5 }, { key: 'lo4', label: 'LO4 Clustering', max: 5 }],
};
const EXAMS = ['Unit test 1', 'Mid-semester examination', 'End-semester examination'];
const levelOf = (pct: number) => (pct >= 80 ? 'Exceeds' : pct >= 60 ? 'Meets' : pct >= 40 ? 'Developing' : 'Beginning');

function Grid({ subject, seed }: { subject: string; seed: string }) {
  const cols = SUBJECTS[subject];
  const students = React.useMemo(() => makeStudents(seed, 20), [seed]);
  const init = React.useMemo<GridValues>(() => { const r = rngFor(`lo|${seed}`); const o: GridValues = {}; students.forEach((s) => { const b = r.int(2, 5); o[s.id] = Object.fromEntries(cols.map((c) => [c.key, r.chance(0.92) ? String(Math.max(0, Math.min(c.max, b + r.int(-2, 1)))) : ''])); }); return o; }, [students, cols, seed]);
  const [values, setValues] = React.useState<GridValues>(init);
  const errors = students.reduce((a, s) => a + cols.filter((c) => cellError(values[s.id]?.[c.key], c.max)).length, 0);
  const avg = (key: string) => { const xs = students.map((s) => values[s.id]?.[key]).filter((v) => v !== undefined && v !== '').map(Number); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length) : 0; };
  const maxAll = cols.reduce((a, c) => a + c.max, 0);
  return (
    <div className="space-y-4">
      {errors > 0 && <Alert variant="danger" title={`${errors} entries out of range`}>Indicator scores must be between 0 and 5.</Alert>}
      <Card>
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
          <p className="text-sm text-text-secondary">Score each indicator out of 5. Overall level is computed from the total.</p>
          <Button size="sm" onClick={() => (errors ? toast.error('Fix the highlighted scores first') : toast.success('Outcome scores saved', `${students.length} students, ${cols.length} indicators (sample)`))}><Save />Save scores</Button>
        </div>
        <MarkGrid students={students} cols={cols} values={values} idPrefix="lo" allowAbsent={false}
          onChange={(id, k, v) => setValues((s) => ({ ...s, [id]: { ...s[id], [k]: v } }))}
          extraHeaders={['Total', 'Level']}
          extra={(s, v) => {
            const filled = cols.every((c) => v[c.key] !== undefined && v[c.key] !== '' && !cellError(v[c.key], c.max));
            if (!filled) return ['-', <StatusBadge key="l" status="Pending" />];
            const t = cols.reduce((a, c) => a + Number(v[c.key]), 0); const lvl = levelOf((t / maxAll) * 100);
            return [<span key="t" className="font-semibold">{t} / {maxAll}</span>, <span key="l" className="text-sm font-medium">{lvl}</span>];
          }} />
        <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-border bg-background px-4 py-3 text-support text-text-secondary">
          <span className="font-medium text-navy">Class average</span>
          {cols.map((c) => <span key={c.key}>{c.label.split(' ')[0]} <span className="tabular font-semibold text-foreground">{avg(c.key).toFixed(1)}</span> / {c.max}</span>)}
        </div>
      </Card>
    </div>
  );
}

export function OutcomeEntry({ label }: CustomProps) {
  const [program, setProgram] = React.useState<string>(PROGRAM_OPTIONS[0]);
  const [subject, setSubject] = React.useState('Operating Systems');
  const [exam, setExam] = React.useState(EXAMS[1]);
  const seed = `${program}|${subject}|${exam}`;
  return (
    <>
      <PageHeader title={label} description="Record how well each student met every learning outcome indicator." />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={PROGRAM_OPTIONS.map((v) => ({ value: v, label: v }))} />}</Field>
          <Field label="Subject">{(a) => <Select {...a} value={subject} onValueChange={setSubject} options={Object.keys(SUBJECTS).map((v) => ({ value: v, label: v }))} />}</Field>
          <Field label="Exam type">{(a) => <Select {...a} value={exam} onValueChange={setExam} options={EXAMS.map((v) => ({ value: v, label: v }))} />}</Field>
        </div>
      </Card>
      <Grid key={seed} subject={subject} seed={seed} />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
