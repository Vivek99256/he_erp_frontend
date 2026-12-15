'use client';
import * as React from 'react';
import { Printer, Save, Send } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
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
import { DIV_OPTIONS, EXAM_OPTIONS, gradeFor, makeStudents, PROGRAM_OPTIONS, SEM5_COURSES, SEM_OPTIONS } from './shared';

const COLS: GridCol[] = [{ key: 'ia', label: 'Internal', max: 20 }, { key: 'mid', label: 'Mid-sem', max: 20 }, { key: 'ese', label: 'End-sem', max: 60 }];
const PASS_PCT = 40;
const opt = (a: readonly string[]) => a.map((v) => ({ value: v, label: v }));

function seedValues(seed: string, ids: string[]) {
  const r = rngFor(`marks|${seed}`);
  const values: GridValues = {}; const absent: Record<string, boolean> = {};
  ids.forEach((id) => {
    if (r.chance(0.04)) { absent[id] = true; values[id] = {}; return; }
    const base = r.int(42, 96) / 100;
    const filled = r.chance(0.85);
    values[id] = {
      ia: String(Math.round(COLS[0].max * Math.min(1, base + r.int(-5, 5) / 100) * 2) / 2),
      mid: String(Math.round(COLS[1].max * Math.min(1, base + r.int(-8, 6) / 100) * 2) / 2),
      ese: filled ? String(Math.round(COLS[2].max * Math.min(1, base + r.int(-10, 6) / 100))) : '',
    };
  });
  return { values, absent };
}

function Grid({ seed }: { seed: string }) {
  const students = React.useMemo(() => makeStudents(seed, 28), [seed]);
  const init = React.useMemo(() => seedValues(seed, students.map((s) => s.id)), [seed, students]);
  const [values, setValues] = React.useState<GridValues>(init.values);
  const [absent, setAbsent] = React.useState<Record<string, boolean>>(init.absent);

  const totalOf = (v: Record<string, string>) => (COLS.every((c) => v[c.key] !== undefined && v[c.key] !== '') ? COLS.reduce((a, c) => a + Number(v[c.key]), 0) : null);
  const stats = React.useMemo(() => {
    let errors = 0, pending = 0, abs = 0, pass = 0, sum = 0, done = 0;
    students.forEach((s) => {
      if (absent[s.id]) { abs++; return; }
      const v = values[s.id] ?? {};
      COLS.forEach((c) => { if (cellError(v[c.key], c.max)) errors++; });
      const t = totalOf(v);
      if (t === null) pending++; else if (!COLS.some((c) => cellError(v[c.key], c.max))) { done++; sum += t; if (t >= PASS_PCT) pass++; }
    });
    return { errors, pending, abs, pass, avg: done ? sum / done : 0, done };
  }, [students, values, absent]);

  const set = (id: string, key: string, v: string) => setValues((s) => ({ ...s, [id]: { ...s[id], [key]: v } }));
  const save = () => (stats.errors ? toast.error('Fix the highlighted marks first', `${stats.errors} cell${stats.errors > 1 ? 's' : ''} exceed the maximum or are invalid`) : toast.success('Marks saved as draft', `${students.length - stats.pending - stats.abs} of ${students.length} students entered`));
  const submit = () => {
    if (stats.errors) return toast.error('Fix the highlighted marks first', 'Marks above the maximum cannot be submitted');
    if (stats.pending) return toast.warning('Marks are incomplete', `${stats.pending} students still have empty cells`);
    toast.success('Marks submitted for approval', 'The result coordinator will review them (sample)');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MetricCard label="Students" value={String(students.length)} />
        <MetricCard label="Entered" value={String(stats.done)} hint={`${stats.pending} pending`} />
        <MetricCard label="Absent" value={String(stats.abs)} />
        <MetricCard label="Class average" value={`${stats.avg.toFixed(1)} / 100`} />
        <MetricCard label="Pass percentage" value={`${stats.done ? Math.round((stats.pass / stats.done) * 100) : 0}%`} hint={`Pass mark ${PASS_PCT} of 100`} />
      </div>
      {stats.errors > 0 && <Alert variant="danger" title={`${stats.errors} cell${stats.errors > 1 ? 's' : ''} need correction`}>Marks must be between 0 and the component maximum. Highlighted cells block saving.</Alert>}
      <Card>
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
          <p className="text-sm text-text-secondary">Press Enter or the arrow keys to move between rows. Totals and grades update as you type.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer />Print sheet</Button>
            <Button variant="outline" size="sm" onClick={save}><Save />Save draft</Button>
            <Button size="sm" onClick={submit}><Send />Submit for approval</Button>
          </div>
        </div>
        <MarkGrid students={students} cols={COLS} values={values} absent={absent} idPrefix={`mk-${seed.length}`}
          onChange={set} onAbsent={(id, v) => setAbsent((s) => ({ ...s, [id]: v }))}
          extraHeaders={['Total (100)', 'Grade', 'Result']}
          extra={(s, v, ab) => {
            if (ab) return ['-', '-', <StatusBadge key="r" status="Absent" />];
            const t = totalOf(v); const bad = COLS.some((c) => cellError(v[c.key], c.max));
            if (t === null || bad) return ['-', '-', <StatusBadge key="r" status={bad ? 'Needs attention' : 'Pending'} />];
            const g = gradeFor(t);
            return [<span key="t" className="font-semibold">{t % 1 ? t.toFixed(1) : t}</span>, `${g.grade} (${g.gp})`, <StatusBadge key="r" status={t >= PASS_PCT ? 'Passed' : 'Failed'} />];
          }} />
      </Card>
    </div>
  );
}

export function MarksEntry({ label }: CustomProps) {
  const [exam, setExam] = React.useState<string>(EXAM_OPTIONS[0]);
  const [program, setProgram] = React.useState<string>(PROGRAM_OPTIONS[0]);
  const [sem, setSem] = React.useState('5');
  const [div, setDiv] = React.useState('A');
  const [course, setCourse] = React.useState(SEM5_COURSES[0].code);
  const courseDef = SEM5_COURSES.find((c) => c.code === course) ?? SEM5_COURSES[0];
  return (
    <>
      <PageHeader title={label} description={`${courseDef.code} ${courseDef.name}, ${courseDef.credits} credits. Internal 20, mid-semester 20, end-semester 60.`} />
      <Card className="no-print mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Exam">{(a) => <Select {...a} value={exam} onValueChange={setExam} options={opt(EXAM_OPTIONS)} />}</Field>
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opt(PROGRAM_OPTIONS)} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={opt(SEM_OPTIONS)} />}</Field>
          <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={setDiv} options={opt(DIV_OPTIONS)} />}</Field>
          <Field label="Course">{(a) => <Select {...a} value={course} onValueChange={setCourse} options={SEM5_COURSES.map((c) => ({ value: c.code, label: `${c.code} ${c.name}` }))} />}</Field>
        </div>
      </Card>
      <Grid key={`${exam}|${program}|${sem}|${div}|${course}`} seed={`${exam}|${program}|${sem}|${div}|${course}`} />
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
