'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { GroupedBars } from '@/components/charts/charts';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchReportStudents } from '@/services/lms';
import { fetchLmsDashboard, type LmsDashboard, type ScorePart } from '@/services/lms-dashboard';

/** LMS + PAL > Teach/Learn > LMS dashboard: one student's learning progress. */

const PANELS = [
  { id: 'profile', label: 'Profile and semester timeline' },
  { id: 'past', label: 'Past performance' },
  { id: 'subjects', label: 'Current semester subjects' },
] as const;
type PanelId = (typeof PANELS)[number]['id'];
const HIDDEN_KEY = 'he-lms-dashboard-hidden';

const tone = (v: number): 'success' | 'primary' | 'warning' | 'danger' => (v >= 75 ? 'success' : v >= 50 ? 'primary' : v >= 35 ? 'warning' : 'danger');

function PartTable({ caption, first, rows }: { caption: string; first: string; rows: ScorePart[] }) {
  return (
    <div className="max-h-64 overflow-auto rounded-control border border-border">
      <table className="w-full text-left text-sm tabular">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-background text-support text-text-secondary">
          <tr><th className="px-3 py-2 font-medium">{first}</th><th className="px-3 py-2 text-right font-medium">Obtain</th><th className="px-3 py-2 text-right font-medium">Total</th><th className="px-3 py-2 text-right font-medium">%</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr key={`${r.title}-${i}`}><td className="px-3 py-2">{r.title}</td><td className="px-3 py-2 text-right">{r.obtain}</td><td className="px-3 py-2 text-right">{r.total}</td><td className="px-3 py-2 text-right font-medium text-navy">{r.percent}%</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Profile({ d }: { d: LmsDashboard }) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={d.student.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-section text-navy">{d.student.name}</h2>
          <p className="text-sm font-medium text-subtle">{d.standard.name}{d.student.enrollment_no ? ` · Enrollment ${d.student.enrollment_no}` : ''}</p>
        </div>
        <div className="rounded-card bg-primary-soft px-5 py-3 text-center">
          <p className="tabular text-2xl font-bold text-primary">{d.standard_count}</p>
          <p className="text-support font-medium text-primary">Semesters</p>
        </div>
      </div>
      <ol className="mt-4 flex flex-wrap gap-2" aria-label="Semester timeline">
        {d.timeline.map((t) => <li key={`${t.syear}-${t.standard}`}><Badge variant={t.standard === d.standard.name ? 'default' : 'neutral'}>{t.standard} · {t.syear}</Badge></li>)}
      </ol>
    </Card>
  );
}

function Past({ d }: { d: LmsDashboard }) {
  const [group, setGroup] = React.useState('');
  const g = d.past.find((x) => x.label === group) ?? d.past[0];
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Past performance</CardTitle>
        {d.past.length > 1 && <Select aria-label="Semester" triggerClassName="w-64" value={g?.label} onValueChange={setGroup} options={d.past.map((x) => ({ value: x.label, label: x.label }))} />}
      </CardHeader>
      {g ? (
        <div className="p-5 pt-2">
          {d.past.length === 1 && <p className="mb-2 text-sm text-text-secondary">{g.label}</p>}
          <GroupedBars data={g.subjects.map((s) => ({ name: s.name, achieved: s.percent }))} xKey="name" series={[{ key: 'achieved', label: 'Achieved %' }]} height={300} />
        </div>
      ) : <EmptyState title="No past results" description="No exam marks are recorded for this student's earlier semesters." />}
    </Card>
  );
}

function Subjects({ d }: { d: LmsDashboard }) {
  return (
    <section className="space-y-3" aria-label="Current semester subjects">
      <h2 className="text-section text-navy">Current semester — subjects</h2>
      {d.subjects.length === 0 ? <Card><EmptyState title="No results yet" description="No exam marks or online exam attempts are recorded for this semester." /></Card> : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {d.subjects.map((s) => (
            <Card key={s.subject_id} className="space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-navy">{s.name}</h3>
                <span className="tabular shrink-0 text-sm text-text-secondary">{s.obtain}/{s.total} · <span className="font-semibold text-navy">{s.percent}%</span></span>
              </div>
              <Progress value={s.percent} tone={tone(s.percent)} label={`${s.name} score`} />
              {s.exams.length > 0 && <PartTable caption={`${s.name} exam marks`} first="Exam" rows={s.exams} />}
              {s.chapters.length > 0 && <PartTable caption={`${s.name} chapter results from online exams`} first="Chapter" rows={s.chapters} />}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

export function LmsDashboardScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [studentId, setStudentId] = React.useState('');
  const [hidden, setHidden] = React.useState<PanelId[]>([]);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); setStudentId(''); }, [institute_id, syear, term_id]);
  React.useEffect(() => {
    try { setHidden(JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? '[]')); } catch { setHidden([]); }
  }, []);

  const toggle = (id: PanelId, show: boolean) => {
    const next = show ? hidden.filter((x) => x !== id) : [...hidden, id];
    setHidden(next);
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(next)); } catch { /* private mode: keep it for this visit only */ }
  };

  const standardId = scope.standardId ? Number(scope.standardId) : undefined;
  const divisionId = scope.divisionId ? Number(scope.divisionId) : undefined;
  const students = useQuery({ queryKey: ['live', 'lms-report-students', institute_id, syear, standardId, divisionId], queryFn: () => fetchReportStudents(standardId!, divisionId), enabled: ready && !!standardId });
  const q = useQuery({ queryKey: ['live', 'lms-dashboard', institute_id, syear, term_id, standardId, studentId], queryFn: () => fetchLmsDashboard(Number(studentId), standardId!), enabled: ready && !!standardId && !!studentId });
  const d = q.data;
  const shows = (id: PanelId) => !hidden.includes(id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-secondary">Pick a semester and a student to view their learning progress.</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="outline" size="sm"><SlidersHorizontal aria-hidden />Customize dashboard</Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            {PANELS.map((p) => <DropdownMenuCheckboxItem key={p.id} checked={shows(p.id)} onCheckedChange={(v) => toggle(p.id, v === true)} onSelect={(e) => e.preventDefault()}>{p.label}</DropdownMenuCheckboxItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Card className="p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setStudentId(''); }} required={{ standard: true }} allLabels={{ grade: 'All sections', standard: 'Choose a semester', division: 'All divisions' }} />
          <Field label="Student" required error={students.error ? (students.error as Error).message : undefined}>
            {(a) => <Combobox {...a} disabled={!standardId || students.isLoading} value={studentId} onValueChange={setStudentId} placeholder={students.isLoading ? 'Loading...' : 'Choose a student'} searchPlaceholder="Name or enrollment no" emptyText="No students"
              options={(students.data ?? []).map((s) => ({ value: String(s.id), label: s.enrollment_no ? `${s.name} (${s.enrollment_no})` : s.name }))} />}
          </Field>
        </div>
      </Card>

      {!standardId || !studentId ? <Card><EmptyState title="Choose a student" description="Pick a semester, then a student, to see their dashboard." /></Card>
        : q.isLoading ? <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-72" /></div>
          : q.error || !d ? <Card><ErrorState description={(q.error as Error | null)?.message} onRetry={() => q.refetch()} /></Card>
            : hidden.length === PANELS.length ? <Card><EmptyState title="Everything is hidden" description="Use Customize dashboard to show a section again." /></Card> : (
              <>
                {shows('profile') && <Profile d={d} />}
                {shows('past') && <Past key={d.student.id} d={d} />}
                {shows('subjects') && <Subjects d={d} />}
              </>
            )}
    </div>
  );
}
