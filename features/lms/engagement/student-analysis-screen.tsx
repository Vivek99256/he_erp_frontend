'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, LineChart } from 'lucide-react';
import { GroupedBars } from '@/components/charts/charts';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { TableCard, THEAD, th } from '@/features/inventory/common';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { fetchReportStudents, fetchStudentAnalysis, type ReportStudent } from '@/services/lms';

/** LMS + PAL > Engagement > Student analysis report: online exam performance of one student, subject by subject. */

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const tone = (v: number): 'success' | 'warning' | 'danger' => (v >= 60 ? 'success' : v >= 35 ? 'warning' : 'danger');

function AnalysisView({ id, standardId, onBack }: { id: number; standardId: number; onBack: () => void }) {
  const [subject, setSubject] = React.useState<number | undefined>();
  const q = useQuery({ queryKey: ['live', 'lms-student-analysis', id, standardId, subject], queryFn: () => fetchStudentAnalysis(id, { standard_id: standardId, subject_id: subject }), placeholderData: (previous) => previous });
  const d = q.data;
  const back = <Button type="button" variant="ghost" size="sm" onClick={onBack}><ArrowLeft aria-hidden />Back to students</Button>;
  if (q.isLoading) return <div className="space-y-4">{back}<Skeleton className="h-28" /><Skeleton className="h-72" /></div>;
  if (q.error || !d) return <div className="space-y-4">{back}<Card><ErrorState description={(q.error as Error | null)?.message} onRetry={() => q.refetch()} /></Card></div>;
  const s = d.student;
  const facts = [
    s.enrollment_no && `Enrollment: ${s.enrollment_no}`, s.roll_no && `Roll: ${s.roll_no}`, s.mobile && `Mobile: ${s.mobile}`, s.dob && `DOB: ${fmtDate(s.dob)}`, s.city,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-4">
      {back}
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Avatar name={s.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-section text-navy">{s.name}</h2>
          <p className="text-sm font-medium text-subtle">{s.standard}{s.division ? ` · Division ${s.division}` : ''}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-text-secondary">{facts.map((f) => <span key={f}>{f}</span>)}</p>
        </div>
        <div className="rounded-card bg-primary-soft px-5 py-3 text-center">
          <p className="tabular text-2xl font-bold text-primary">{fmtInt(d.summary.obtained)}<span className="text-base font-medium">/{fmtInt(d.summary.total)}</span></p>
          <p className="text-support font-medium text-primary">{d.summary.percent ?? 0}% overall · {d.summary.attempted} of {d.summary.papers} exams taken</p>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
        {d.subjects.map((x) => (
          <Button key={x.id} size="sm" variant={x.id === d.subject_id ? 'primary' : 'outline'} aria-pressed={x.id === d.subject_id} onClick={() => setSubject(x.id)}>{x.name}</Button>
        ))}
      </div>

      {d.papers.length === 0 ? <Card><EmptyState title="No exam data for this subject" description="No online exams are set for this subject this academic year." /></Card> : (
        <>
          <Card>
            <CardHeader><CardTitle>Exam report</CardTitle></CardHeader>
            <div className="p-5 pt-2"><GroupedBars data={d.papers.map((p) => ({ name: p.name, score: p.percent ?? 0 }))} xKey="name" series={[{ key: 'score', label: 'Achieved %' }]} height={280} /></div>
          </Card>
          <Card>
            <CardHeader><CardTitle>Subject report</CardTitle></CardHeader>
            <ul className="space-y-4 p-5 pt-2">
              {d.papers.map((p) => (
                <li key={p.paper_id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-navy">{p.name}</span>
                    <span className="tabular text-text-secondary">
                      {p.best === null ? `Not attempted · out of ${p.total_marks}` : `${p.best}/${p.total_marks} · ${p.percent ?? 0}%${p.attempts > 1 ? ` · best of ${p.attempts} attempts (${p.marks.join(', ')})` : ''}`}
                    </span>
                  </div>
                  <Progress value={p.percent ?? 0} tone={tone(p.percent ?? 0)} label={`${p.name} score`} />
                  {p.mapping.length > 0 && (
                    <div className="flex flex-wrap gap-1">{p.mapping.map((m) => <Badge key={`${m.type}-${m.name}`} variant={tone(m.percent)}>{m.name}: {m.percent}%</Badge>)}</div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}

export function StudentAnalysisScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(25);
  const [student, setStudent] = React.useState<ReportStudent | null>(null);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); setStudent(null); setPage(0); }, [institute_id, syear, term_id]);

  const standardId = scope.standardId ? Number(scope.standardId) : undefined;
  const divisionId = scope.divisionId ? Number(scope.divisionId) : undefined;
  const q = useQuery({ queryKey: ['live', 'lms-report-students', institute_id, syear, standardId, divisionId], queryFn: () => fetchReportStudents(standardId!, divisionId), enabled: ready && !!standardId });

  if (student && standardId) return <AnalysisView id={student.id} standardId={standardId} onBack={() => setStudent(null)} />;

  const term = search.trim().toLowerCase();
  const rows = (q.data ?? []).filter((s) => !term || [s.name, s.enrollment_no, s.mobile].some((v) => String(v ?? '').toLowerCase().includes(term)));
  const shown = rows.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Pick a semester, then open a student to see their exam-wise performance.</p>
      <Card className="p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setPage(0); }} required={{ standard: true }} allLabels={{ grade: 'All sections', standard: 'Choose a semester', division: 'All divisions' }} />
          <Field label="Search">{(a) => <SearchInput {...a} placeholder="Name, enrollment or mobile" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} onClear={() => setSearch('')} />}</Field>
        </div>
      </Card>

      {!standardId ? <Card><EmptyState title="Choose a semester" description="Its students are listed here." /></Card> : (
        <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No students" emptyText={term ? 'No student matches this search.' : 'No students are enrolled in this semester this academic year.'}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular" style={{ minWidth: '42rem' }}>
              <thead className={THEAD}><tr><th className={th}>Roll no</th><th className={th}>Student</th><th className={th}>Enrollment no</th><th className={th}>Mobile</th><th className={th}>Division</th><th className={`${th} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {shown.map((s) => (
                  <tr key={s.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5">{dash(s.roll_no)}</td><td className="px-4 py-2.5 font-medium text-navy">{s.name}</td><td className="px-4 py-2.5">{dash(s.enrollment_no)}</td><td className="px-4 py-2.5">{dash(s.mobile)}</td><td className="px-4 py-2.5">{dash(s.division)}</td>
                    <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => setStudent(s)}><LineChart aria-hidden />View analysis</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pageCount={Math.ceil(rows.length / pageSize)} pageSize={pageSize} total={rows.length} onPageChange={setPage} onPageSizeChange={(v) => { setPageSize(v); setPage(0); }} sizes={[25, 50, 100]} />
        </TableCard>
      )}
    </div>
  );
}
