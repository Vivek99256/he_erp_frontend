'use client';
import * as React from 'react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Download, Printer, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { THEAD, th, Loading } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  fetchClasswise, fetchGradeCard, fetchMarksSheet, fetchMerit, fetchProgress, fetchReportLookups, fetchReportStudents,
  type ClasswiseReport, type MeritRow, type ProgressReport,
} from '@/services/exam';
import { toast } from '@/stores/toast-store';
import { ALL, SCOPE_CHOOSE, useExamScope, useHeaderTerm } from './common';

const num = (n: number) => (Number.isInteger(n) ? fmtInt(n) : n.toFixed(2));
const pct = (n: number | null) => (n == null ? '-' : `${Number.isInteger(n) ? n : n.toFixed(1)}%`);

/** Sends rows to the browser as a CSV file. */
function downloadCsv(name: string, rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function useReportLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'exam-report-lookups'], queryFn: fetchReportLookups, enabled: ready });
  return { ...q, lk: q.data };
}

/** Term, section, semester and division pickers shared by the report and office screens. */
export function useClassFilter(withYear = false) {
  const { lk, isLoading, error, refetch } = useReportLookups();
  const [term, setTerm] = useHeaderTerm();
  const { scope, setScope } = useExamScope();
  const termValue = term || (lk?.default_term ? String(lk.default_term) : '');
  const std = scope.standardId;
  const div = scope.divisionId || ALL;
  const termOptions = [...(withYear ? [{ value: 'all', label: 'Whole year' }] : []), ...(lk?.terms ?? []).map((t) => ({ value: String(t.id), label: t.name }))];
  const picker = (
    <>
      <Field label="Term" required>{(a) => <Select {...a} value={termValue || undefined} placeholder="Choose" onValueChange={setTerm} options={termOptions} />}</Field>
      <AcademicScopeSelects value={scope} onChange={setScope} required={{ standard: true }} allLabels={SCOPE_CHOOSE} />
    </>
  );
  return { lk, isLoading, error, refetch, term: termValue, std, div, divParam: scope.divisionId, scope, setScope, picker };
}

export function Result({ loading, error, onRetry, empty, emptyTitle, emptyText, children }: { loading: boolean; error?: Error | null; onRetry: () => void; empty: boolean; emptyTitle: string; emptyText: string; children: React.ReactNode }) {
  return <Card className="overflow-hidden">{loading ? <Loading /> : error ? <ErrorState description={error.message} onRetry={onRetry} /> : empty ? <EmptyState title={emptyTitle} description={emptyText} /> : children}</Card>;
}

const NoteFooter = ({ children }: { children: React.ReactNode }) => <p className="text-support text-text-secondary">{children}</p>;
const RULE_NOTE = 'Only exam parts marked "show in report card" are counted. A student marked AB scores 0 for that part; EX and N.A. parts are left out of the total. Equal percentages share a rank.';

// ───────────────────────────── Result report (menu 343) ─────────────────────────────

export function ResultReportScreen() {
  const f = useClassFilter();
  const [tab, setTab] = React.useState('merit');
  const [top, setTop] = React.useState('');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [master, setMaster] = React.useState(ALL);
  const [subjects, setSubjects] = React.useState<string[]>([]);
  const [subject, setSubject] = React.useState('');
  const [applied, setApplied] = React.useState<null | { tab: string; p: Record<string, string> }>(null);

  const stdSubjects = (f.lk?.subjects ?? []).filter((s) => String(s.standard_id) === f.std);
  const masters = (f.lk?.exam_masters ?? []).filter((m) => String(m.standard_id) === f.std && String(m.term_id) === f.term);
  const reset = () => setApplied(null);
  React.useEffect(() => { setApplied(null); }, [f.term, f.std, f.div]);
  // an exam type or subject of the previous semester does not apply to the next one
  React.useEffect(() => { setMaster(ALL); setSubjects([]); setSubject(''); }, [f.std]);
  const ready = !!(f.term && f.std) && (tab !== 'progress' || !!subject);

  const run = () => {
    const base: Record<string, string> = { term_id: f.term, standard_id: f.std, division_id: f.divParam, from, to };
    if (tab === 'merit') base.top = top;
    if (tab === 'classwise') { base.exam_master_id = master === ALL ? '' : master; base.subject_ids = subjects.join(','); }
    if (tab === 'progress') { base.exam_master_id = master === ALL ? '' : master; base.subject_id = subject; }
    setApplied({ tab, p: base });
  };

  const q = useQuery<MeritRow[] | ClasswiseReport | ProgressReport>({
    queryKey: ['live', 'exam-result-report', applied],
    enabled: !!applied,
    queryFn: () => (applied!.tab === 'merit' ? fetchMerit(applied!.p).then((r) => r.data) : applied!.tab === 'classwise' ? fetchClasswise(applied!.p) : fetchProgress(applied!.p)),
  });
  const shown = applied && applied.tab === tab;

  const toggleSubject = (id: string) => { setSubjects((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])); reset(); };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Merit list, class-wise marks and subject progress from the marks entered in the exam module.</p>
      {f.error ? <Card><ErrorState description={(f.error as Error).message} onRetry={() => f.refetch()} /></Card> : (
        <Tabs value={tab} onValueChange={(v) => { setTab(v); reset(); }}>
          <TabsList>
            <TabsTrigger value="merit">Merit list</TabsTrigger>
            <TabsTrigger value="classwise">Class-wise marks</TabsTrigger>
            <TabsTrigger value="progress">Subject progress</TabsTrigger>
          </TabsList>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {f.picker}
            {tab === 'merit' && <Field label="Top students" helper="Leave empty for everyone">{(a) => <Input {...a} inputMode="numeric" value={top} onChange={(e) => { setTop(e.target.value.replace(/\D/g, '')); reset(); }} />}</Field>}
            {tab !== 'merit' && <Field label="Exam type">{(a) => <Select {...a} value={master} disabled={!f.std} onValueChange={(v) => { setMaster(v); reset(); }} options={[{ value: ALL, label: 'All exam types' }, ...masters.map((m) => ({ value: String(m.id), label: m.title }))]} />}</Field>}
            {tab === 'progress' && <Field label="Subject" required>{(a) => <Select {...a} value={subject || undefined} placeholder="Choose" disabled={!f.std} onValueChange={(v) => { setSubject(v); reset(); }} options={stdSubjects.map((s) => ({ value: String(s.subject_id), label: s.name }))} />}</Field>}
            <Field label="From date">{(a) => <Input {...a} type="date" value={from} onChange={(e) => { setFrom(e.target.value); reset(); }} />}</Field>
            <Field label="To date">{(a) => <Input {...a} type="date" value={to} onChange={(e) => { setTo(e.target.value); reset(); }} />}</Field>
          </div>
          {tab === 'classwise' && stdSubjects.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-support font-semibold text-text-secondary">Subjects <span className="font-normal">(none selected = all subjects)</span></p>
              <div className="flex flex-wrap gap-2">
                {stdSubjects.map((s) => {
                  const on = subjects.includes(String(s.subject_id));
                  return <Button key={s.subject_id} type="button" size="sm" variant={on ? 'primary' : 'outline'} aria-pressed={on} onClick={() => toggleSubject(String(s.subject_id))}>{s.name}</Button>;
                })}
              </div>
            </div>
          )}
          <div className="mt-3"><Button type="button" onClick={run} disabled={!ready}><Search className="size-3.5" />Show report</Button></div>

          <TabsContent value="merit"><MeritTable shown={!!shown} q={q} /></TabsContent>
          <TabsContent value="classwise"><ClasswiseTable shown={!!shown} q={q} /></TabsContent>
          <TabsContent value="progress"><ProgressTable shown={!!shown} q={q} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}

type Q = UseQueryResult<MeritRow[] | ClasswiseReport | ProgressReport>;
const Prompt = () => <Card><EmptyState title="Choose the class" description="Pick the term and class, then show the report." /></Card>;

function MeritTable({ shown, q }: { shown: boolean; q: Q }) {
  if (!shown) return <Prompt />;
  const rows = (q.data ?? []) as MeritRow[];
  return (
    <div className="space-y-2">
      <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No results" emptyText="No marks are entered for this class, term and date range yet.">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm text-text-secondary">{fmtInt(rows.length)} students</span>
          <Button size="sm" variant="outline" onClick={() => { downloadCsv('merit-list', [['Rank', 'Enrolment no.', 'Student', 'Division', 'Marks', 'Out of', 'Percent', 'Grade', 'Parts below 35%'], ...rows.map((r) => [r.rank, r.enrollment_no, r.name, r.division, r.obtained, r.total, r.percent, r.grade, r.failed])]); toast.success('Merit list downloaded', `${rows.length} students`); }}><Download className="size-3.5" />Download CSV</Button>
        </div>
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full text-left text-sm tabular">
            <thead className={`${THEAD} sticky top-0`}><tr><th className={th}>Rank</th><th className={th}>Enrolment no.</th><th className={th}>Student</th><th className={th}>Division</th><th className={`${th} text-right`}>Marks</th><th className={`${th} text-right`}>Percent</th><th className={th}>Grade</th><th className={`${th} text-right`}>Parts below 35%</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2 font-semibold text-navy">{r.rank ?? '-'}</td><td className="px-4 py-2 text-text-secondary">{r.enrollment_no ?? '-'}</td><td className="px-4 py-2 font-medium text-navy">{r.name}</td><td className="px-4 py-2">{r.division ?? '-'}</td>
                  <td className="px-4 py-2 text-right">{num(r.obtained)} / {num(r.total)}</td><td className="px-4 py-2 text-right">{pct(r.percent)}</td><td className="px-4 py-2">{r.grade ?? '-'}</td><td className="px-4 py-2 text-right">{r.failed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Result>
      <NoteFooter>{RULE_NOTE}</NoteFooter>
    </div>
  );
}

function ClasswiseTable({ shown, q }: { shown: boolean; q: Q }) {
  if (!shown) return <Prompt />;
  const d = q.data as ClasswiseReport | undefined;
  return (
    <div className="space-y-2">
      <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!d || d.rows.length === 0} emptyTitle="No results" emptyText="No marks are entered for this selection yet.">
        {d && (
          <>
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm text-text-secondary">{fmtInt(d.rows.length)} of {fmtInt(d.students)} students have marks</span>
              <Button size="sm" variant="outline" onClick={() => { downloadCsv('class-wise-marks', [['Rank', 'Enrolment no.', 'Student', 'Division', ...d.subjects.flatMap((s) => [`${s.name} marks`, `${s.name} grade`]), 'Marks', 'Out of', 'Percent', 'Grade'], ...d.rows.map((r) => [r.rank, r.enrollment_no, r.name, r.division, ...d.subjects.flatMap((s) => { const c = r.cells[s.id]; return [c ? c.obtained : '', c?.grade ?? '']; }), r.obtained, r.total, r.percent, r.grade])]); toast.success('Report downloaded', `${d.rows.length} students`); }}><Download className="size-3.5" />Download CSV</Button>
            </div>
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full text-left text-sm tabular">
                <thead className={`${THEAD} sticky top-0`}>
                  <tr><th className={th}>Rank</th><th className={th}>Student</th><th className={th}>Div</th>{d.subjects.map((s) => <th key={s.id} className={`${th} text-right`}>{s.name}</th>)}<th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Percent</th><th className={th}>Grade</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {d.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2 font-semibold text-navy">{r.rank ?? '-'}</td>
                      <td className="px-4 py-2"><span className="font-medium text-navy">{r.name}</span><span className="block text-support text-text-secondary">{r.enrollment_no ?? '-'}</span></td>
                      <td className="px-4 py-2">{r.division ?? '-'}</td>
                      {d.subjects.map((s) => { const c = r.cells[s.id]; return <td key={s.id} className="px-4 py-2 text-right">{c ? <>{c.absent ? 'AB' : `${num(c.obtained)} / ${num(c.total)}`}<span className="block text-support text-text-secondary">{pct(c.percent)}{c.grade && c.grade !== '-' ? ` · ${c.grade}` : ''}</span></> : '-'}</td>; })}
                      <td className="px-4 py-2 text-right">{num(r.obtained)} / {num(r.total)}</td><td className="px-4 py-2 text-right">{pct(r.percent)}</td><td className="px-4 py-2">{r.grade ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Result>
      <NoteFooter>{RULE_NOTE}</NoteFooter>
    </div>
  );
}

function ProgressTable({ shown, q }: { shown: boolean; q: Q }) {
  if (!shown) return <Prompt />;
  const d = q.data as ProgressReport | undefined;
  return (
    <div className="space-y-2">
      <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!d || d.rows.length === 0} emptyTitle="No results" emptyText="No marks are entered for this subject yet.">
        {d && (
          <>
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm text-text-secondary">{fmtInt(d.rows.length)} of {fmtInt(d.students)} students have marks</span>
              <Button size="sm" variant="outline" onClick={() => { downloadCsv('subject-progress', [['Enrolment no.', 'Student', 'Division', ...d.parts.map((p) => `${p.title} (out of ${p.total})`), 'Marks', 'Out of', 'Percent'], ...d.rows.map((r) => [r.enrollment_no, r.name, r.division, ...d.parts.map((p) => { const c = r.cells[p.id]; return c ? (c.absent ? 'AB' : c.obtained) : ''; }), r.obtained, r.total, r.percent])]); toast.success('Report downloaded', `${d.rows.length} students`); }}><Download className="size-3.5" />Download CSV</Button>
            </div>
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full text-left text-sm tabular">
                <thead className={`${THEAD} sticky top-0`}>
                  <tr><th className={th}>Student</th><th className={th}>Div</th>{d.parts.map((p) => <th key={p.id} className={`${th} text-right`}>{p.title}<span className="block font-normal text-text-secondary">{p.date ? `${fmtDate(p.date)} · ` : ''}out of {num(p.total)}</span></th>)}<th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Percent</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {d.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2"><span className="font-medium text-navy">{r.name}</span><span className="block text-support text-text-secondary">{r.enrollment_no ?? '-'}</span></td>
                      <td className="px-4 py-2">{r.division ?? '-'}</td>
                      {d.parts.map((p) => { const c = r.cells[p.id]; return <td key={p.id} className="px-4 py-2 text-right">{c ? (c.absent ? 'AB' : num(c.obtained)) : '-'}</td>; })}
                      <td className="px-4 py-2 text-right">{num(r.obtained)} / {num(r.total)}</td><td className="px-4 py-2 text-right">{pct(r.percent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Result>
      <NoteFooter>{RULE_NOTE}</NoteFooter>
    </div>
  );
}

// ───────────────────────────── Result Excel downloads (menu 384) ─────────────────────────────

export function MarksDownloadScreen() {
  const f = useClassFilter();
  const [master, setMaster] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  React.useEffect(() => { setApplied(null); setMaster(''); }, [f.term, f.std, f.div]);
  React.useEffect(() => { setSubject(''); }, [f.std]);
  const masters = (f.lk?.exam_masters ?? []).filter((m) => String(m.standard_id) === f.std && String(m.term_id) === f.term);
  const stdSubjects = (f.lk?.subjects ?? []).filter((s) => String(s.standard_id) === f.std);
  const q = useQuery({ queryKey: ['live', 'exam-marks-sheet', applied], queryFn: () => fetchMarksSheet(applied!), enabled: !!applied, staleTime: 0 });
  const d = q.data;
  const ready = !!(f.term && f.std && master && subject);

  const download = () => {
    if (!d) return;
    downloadCsv(`marks-sheet-${d.standard ?? 'class'}-${d.exam}`.replace(/[^\w.-]+/g, '-'), [
      ['Enrolment no.', 'Class', 'Division', 'Student', ...d.parts.map((p) => `${p.title} (out of ${p.total})`)],
      ...d.students.map((s) => [s.enrollment_no, d.standard, s.division, s.name, ...d.parts.map((p) => s.cells[p.id] ?? '')]),
    ]);
    toast.success('Marks sheet downloaded', `${d.students.length} students`);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Download a class list with one column per exam part, to fill in offline. Marks already entered are included.</p>
      {f.error ? <Card><ErrorState description={(f.error as Error).message} onRetry={() => f.refetch()} /></Card> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {f.picker}
            <Field label="Exam type" required>{(a) => <Select {...a} value={master || undefined} placeholder="Choose" disabled={!f.std} onValueChange={(v) => { setMaster(v); setApplied(null); }} options={masters.map((m) => ({ value: String(m.id), label: m.title }))} />}</Field>
            <Field label="Subject" required>{(a) => <Select {...a} value={subject || undefined} placeholder="Choose" disabled={!f.std} onValueChange={(v) => { setSubject(v); setApplied(null); }} options={stdSubjects.map((s) => ({ value: String(s.subject_id), label: s.name }))} />}</Field>
          </div>
          <div><Button type="button" disabled={!ready} onClick={() => setApplied({ term_id: f.term, standard_id: f.std, division_id: f.divParam, exam_master_id: master, subject_id: subject })}><Search className="size-3.5" />Prepare sheet</Button></div>
          {!applied ? <Card><EmptyState title="Choose the exam" description="Pick the class, exam type and subject, then prepare the sheet." /></Card> : (
            <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={!d || d.students.length === 0 || d.parts.length === 0} emptyTitle={d && d.parts.length === 0 ? 'No exam parts' : 'No students'} emptyText={d && d.parts.length === 0 ? 'Create exam parts for this subject and exam type first (Exam creation).' : 'No enrolled students in this class and division for this academic year.'}>
              {d && (
                <>
                  <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <span className="text-sm text-text-secondary">{d.standard} · {d.exam} · {fmtInt(d.students.length)} students · {d.parts.length} exam {d.parts.length === 1 ? 'part' : 'parts'}</span>
                    <Button size="sm" onClick={download}><Download className="size-3.5" />Download CSV</Button>
                  </div>
                  <div className="max-h-[60vh] overflow-auto">
                    <table className="w-full text-left text-sm tabular">
                      <thead className={`${THEAD} sticky top-0`}><tr><th className={th}>Enrolment no.</th><th className={th}>Div</th><th className={th}>Student</th>{d.parts.map((p) => <th key={p.id} className={`${th} text-right`}>{p.title}<span className="block font-normal text-text-secondary">out of {num(p.total)}</span></th>)}</tr></thead>
                      <tbody className="divide-y divide-border">
                        {d.students.map((s) => (
                          <tr key={s.id} className="hover:bg-background/60"><td className="px-4 py-1.5 text-text-secondary">{s.enrollment_no ?? '-'}</td><td className="px-4 py-1.5">{s.division ?? '-'}</td><td className="px-4 py-1.5 font-medium text-navy">{s.name}</td>{d.parts.map((p) => <td key={p.id} className="px-4 py-1.5 text-right">{s.cells[p.id] ?? ''}</td>)}</tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Result>
          )}
          <NoteFooter>The file is a CSV that opens in Excel. Enter marks in the Marks entry screen; this sheet is for offline filling and checking.</NoteFooter>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Grade card (menu 396) ─────────────────────────────

export function GradeCardScreen() {
  const f = useClassFilter(true);
  const [student, setStudent] = React.useState('');
  const students = useQuery({ queryKey: ['live', 'exam-report-students', f.std, f.divParam], queryFn: () => fetchReportStudents({ standard_id: f.std, division_id: f.divParam }), enabled: !!f.std });
  const card = useQuery({ queryKey: ['live', 'exam-grade-card', student, f.term], queryFn: () => fetchGradeCard(Number(student), f.term === 'all' ? 'all' : Number(f.term)), enabled: !!student && !!f.term });
  React.useEffect(() => { setStudent(''); }, [f.std, f.div]);
  const c = card.data;
  const list = students.data ?? [];

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Marks, grade and rank of one student for a term or the whole year, ready to print.</p>
      {f.error ? <Card><ErrorState description={(f.error as Error).message} onRetry={() => f.refetch()} /></Card> : (
        <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {f.picker}
          <Field label="Student" required>{(a) => <Select {...a} value={student || undefined} placeholder={f.std ? (students.isLoading ? 'Loading…' : 'Choose') : 'Choose a class first'} disabled={!f.std} onValueChange={setStudent} options={list.map((s) => ({ value: String(s.id), label: `${s.name}${s.enrollment_no ? ` (${s.enrollment_no})` : ''}` }))} />}</Field>
        </div>
      )}
      {!student ? <Card><EmptyState title="Choose a student" description="Pick the term, class and student to see the grade card." /></Card>
        : card.isLoading ? <Card><Loading /></Card>
        : card.error ? <Card><ErrorState description={(card.error as Error).message} onRetry={() => card.refetch()} /></Card>
        : c && (
          <Card className="space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-navy">Grade card</h2>
                <p className="text-sm text-text-secondary">{c.term} · Academic year {c.year}</p>
              </div>
              <Button className="no-print" variant="outline" onClick={() => window.print()}><Printer className="size-3.5" />Print</Button>
            </div>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {[['Student', c.student.name], ['Enrolment no.', c.student.enrollment_no ?? '-'], ['Class', `${c.student.standard}${c.student.division ? ` · ${c.student.division}` : ''}`], ['Roll no.', c.student.roll_no ?? '-'], ['Date of birth', c.student.dob ? fmtDate(c.student.dob) : '-'], ['Parents', [c.student.father_name, c.student.mother_name].filter(Boolean).join(' / ') || '-']].map(([k, v]) => (
                <div key={k}><dt className="text-support text-text-secondary">{k}</dt><dd className="font-medium text-foreground">{v}</dd></div>
              ))}
            </dl>
            {c.subjects.length === 0 ? <Alert variant="info" title="No marks yet">No marks are entered for this student in the chosen term.</Alert> : (
              <div className="overflow-x-auto rounded-control border border-border">
                <table className="w-full text-left text-sm tabular">
                  <thead className={THEAD}><tr><th className={th}>Subject</th>{c.exams.map((e) => <th key={e.id} className={`${th} text-right`}>{e.title}{f.term === 'all' && e.term ? <span className="block font-normal text-text-secondary">{e.term}</span> : null}</th>)}<th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Percent</th><th className={th}>Grade</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {c.subjects.map((s) => (
                      <tr key={s.id}><td className="px-4 py-2 font-medium text-navy">{s.name}</td>
                        {c.exams.map((e) => { const x = s.cells[e.id]; return <td key={e.id} className="px-4 py-2 text-right">{x ? (x.absent ? 'AB' : `${num(x.obtained)} / ${num(x.total)}`) : '-'}</td>; })}
                        <td className="px-4 py-2 text-right">{num(s.obtained)} / {num(s.total)}</td><td className="px-4 py-2 text-right">{pct(s.percent)}</td><td className="px-4 py-2">{s.grade ?? '-'}</td></tr>
                    ))}
                    <tr className="bg-background font-semibold text-navy"><td className="px-4 py-2" colSpan={1 + c.exams.length}>Overall</td><td className="px-4 py-2 text-right">{num(c.overall.obtained)} / {num(c.overall.total)}</td><td className="px-4 py-2 text-right">{pct(c.overall.percent)}</td><td className="px-4 py-2">{c.overall.grade ?? '-'}</td></tr>
                  </tbody>
                </table>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1 text-sm">
                <p className="text-support font-semibold text-text-secondary">Rank</p>
                {c.overall.rank ? <p className="text-foreground">{c.overall.rank} of {c.overall.classmates} students in the division</p> : <p className="text-text-secondary">Not ranked</p>}
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-support font-semibold text-text-secondary">Attendance</p>
                {c.attendance ? <p className="text-foreground">{c.attendance.attended}{c.attendance.working_days ? ` of ${c.attendance.working_days} days (${Math.round((c.attendance.attended * 100) / c.attendance.working_days)}%)` : ' days'}{c.attendance.remark ? ` · ${c.attendance.remark}` : ''}</p> : <p className="text-text-secondary">Not recorded</p>}
              </div>
            </div>
            {c.grade_scale.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-support font-semibold text-text-secondary">Grade scale</p>
                <div className="flex flex-wrap gap-2">{c.grade_scale.map((g) => <Badge key={g.title} variant="neutral">{g.title}: {g.from === g.to ? g.from : `${g.from}–${g.to}`}%</Badge>)}</div>
              </div>
            )}
            <NoteFooter>{RULE_NOTE} School-specific report-card layouts from the template setup are not applied here.</NoteFooter>
          </Card>
        )}
    </div>
  );
}
