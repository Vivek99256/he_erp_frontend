'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Minus, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Loading } from '@/features/hrms/shared';
import { TableCard, THEAD, th } from '@/features/inventory/common';
import { fmtInt } from '@/lib/mock/gen';
import { fetchExamwise, fetchQuestionWise, fetchReportPapers, type QResult } from '@/services/lms';
import { useLive } from '@/hooks/use-live';
import { useClassPick } from './assess-common';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const pct = (v: number | null) => (v === null ? '-' : `${v}%`);
const tone = (v: number | null): 'success' | 'warning' | 'danger' => (v !== null && v >= 60 ? 'success' : v !== null && v >= 35 ? 'warning' : 'danger');

/** The class, division, subject pickers every exam report starts from. */
function useReportScope() {
  const pick = useClassPick({ allSubjects: false });
  return { ...pick, haveSubject: !!pick.standard && !!pick.subject };
}

/* ───────────── Exam-wise progress ───────────── */
function ScopePickers({ s }: { s: ReturnType<typeof useReportScope> }) {
  return <div className="space-y-3">{s.picker}</div>;
}

export function ExamwiseProgressScreen() {
  const { ready } = useLive();
  const s = useReportScope();
  const papers = useQuery({ queryKey: ['live', 'lms-report-papers', s.standard, s.subject], queryFn: () => fetchReportPapers(s.standard!, s.subject!), enabled: ready && s.haveSubject });
  const [chosen, setChosen] = React.useState<number[]>([]);
  const [run, setRun] = React.useState<{ std: number; div?: number; sub: number; ids: string } | null>(null);
  React.useEffect(() => { setChosen([]); setRun(null); }, [s.standard, s.subject]);
  const q = useQuery({ queryKey: ['live', 'lms-report-examwise', run], queryFn: () => fetchExamwise({ standard_id: run!.std, division_id: run!.div, subject_id: run!.sub, paper_ids: run!.ids }), enabled: ready && !!run });
  const d = q.data;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Compare every student of a class across the online exams of one subject. Each score is the student&apos;s best attempt.</p>
      <ScopePickers s={s} />
      {s.haveSubject && (
        <Card className="space-y-2 p-4">
          <p className="text-sm font-medium text-foreground">Exams (up to 10)</p>
          {papers.isLoading ? <Loading /> : (papers.data ?? []).length === 0 ? <p className="text-sm text-text-secondary">No online exams are set for this subject this academic year.</p> : (
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              {(papers.data ?? []).map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm"><Checkbox checked={chosen.includes(p.id)} onCheckedChange={(v) => setChosen((c) => (v === true ? (c.length >= 10 ? c : [...c, p.id]) : c.filter((x) => x !== p.id)))} />{p.name} <span className="text-support text-text-secondary">({p.total_marks} marks)</span></label>
              ))}
            </div>
          )}
          <div className="flex justify-end"><Button type="button" disabled={chosen.length === 0} onClick={() => setRun({ std: s.standard!, div: s.division, sub: s.subject!, ids: chosen.join(',') })}>Show report</Button></div>
        </Card>
      )}
      {run && (q.isLoading ? <Card><Loading /></Card> : q.error ? <Alert variant="danger">{(q.error as Error).message}</Alert> : d && (
        <>
          <p className="text-sm text-text-secondary">{fmtInt(d.summary.attempted)} of {fmtInt(d.summary.students)} students have taken at least one of these exams.</p>
          <TableCard loading={false} empty={d.rows.length === 0} emptyTitle="No students" emptyText="No students are enrolled in this semester this academic year.">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular" style={{ minWidth: `${28 + d.exams.length * 8}rem` }}>
                <thead className={THEAD}>
                  <tr><th className={th}>Roll no</th><th className={th}>Student</th>{d.exams.map((e) => <th key={e.id} className={`${th} text-right`}>{e.name}<div className="font-normal normal-case">out of {e.total_marks}</div></th>)}<th className={`${th} text-right`}>Total (of {d.total_marks})</th><th className={`${th} text-right`}>Score</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {d.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">{dash(r.roll_no)}</td>
                      <td className="px-4 py-2.5 font-medium text-navy">{r.name}{r.division && <div className="text-support font-normal text-text-secondary">{r.division}</div>}</td>
                      {d.exams.map((e) => { const c = r.cells[String(e.id)]; return <td key={e.id} className="px-4 py-2.5 text-right">{c ? <>{c.best}{c.attempts > 1 && <div className="text-support text-text-secondary">{c.attempts} attempts</div>}</> : <span className="text-text-secondary">Not taken</span>}</td>; })}
                      <td className="px-4 py-2.5 text-right font-medium">{r.percent === null ? '-' : fmtInt(r.obtained)}</td>
                      <td className="px-4 py-2.5 text-right">{r.percent === null ? '-' : <Badge variant={r.percent >= 60 ? 'success' : r.percent >= 35 ? 'warning' : 'danger'}>{r.percent}%</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TableCard>
        </>
      ))}
    </div>
  );
}

/* ───────────── Question-wise ───────────── */
const CELL: Record<QResult, { Icon: typeof Minus; cls: string; word: string }> = {
  right: { Icon: CheckCircle2, cls: 'text-success-fg', word: 'Right' },
  wrong: { Icon: XCircle, cls: 'text-danger-fg', word: 'Wrong' },
  skipped: { Icon: Minus, cls: 'text-text-secondary', word: 'Not answered' },
};

export function QuestionWiseScreen() {
  const { ready } = useLive();
  const s = useReportScope();
  const papers = useQuery({ queryKey: ['live', 'lms-report-papers', s.standard, s.subject], queryFn: () => fetchReportPapers(s.standard!, s.subject!), enabled: ready && s.haveSubject });
  const [paper, setPaper] = React.useState('');
  React.useEffect(() => { setPaper(''); }, [s.standard, s.subject]);
  const q = useQuery({ queryKey: ['live', 'lms-report-qwise', s.standard, s.division, s.subject, paper], queryFn: () => fetchQuestionWise({ standard_id: s.standard!, division_id: s.division, subject_id: s.subject!, paper_id: Number(paper) }), enabled: ready && s.haveSubject && !!paper });
  const d = q.data;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">See which questions of an online exam students got right or wrong, and which questions the class found hard. Each student&apos;s best attempt is used.</p>
      <ScopePickers s={s} />
      {s.haveSubject && <div className="grid gap-3 sm:grid-cols-2"><Field label="Exam">{(a) => <Select {...a} value={paper || undefined} onValueChange={setPaper} options={(papers.data ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.total_marks} marks)` }))} placeholder={papers.isLoading ? 'Loading exams' : 'Choose an exam'} />}</Field></div>}
      {paper && (q.isLoading ? <Card><Loading /></Card> : q.error ? <Alert variant="danger">{(q.error as Error).message}</Alert> : d && (
        <>
          <p className="text-sm text-text-secondary">{fmtInt(d.summary.attempted)} of {fmtInt(d.summary.students)} students have taken this exam.</p>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular" style={{ minWidth: '44rem' }}>
                <thead className={THEAD}><tr><th className={th}>No</th><th className={th}>Question</th><th className={`${th} text-right`}>Right</th><th className={`${th} text-right`}>Wrong</th><th className={`${th} text-right`}>Not answered</th><th className={th}>Answered right</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {d.questions.map((x) => (
                    <tr key={x.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">{x.no}</td><td className="max-w-md px-4 py-2.5"><div className="line-clamp-2">{x.title}</div></td>
                      <td className="px-4 py-2.5 text-right">{x.right}</td><td className="px-4 py-2.5 text-right">{x.wrong}</td><td className="px-4 py-2.5 text-right">{x.skipped}</td>
                      <td className="min-w-32 px-4 py-2.5">{x.percent_right === null ? '-' : <><div className="mb-1 text-support text-text-secondary">{x.percent_right}%</div><Progress value={x.percent_right} tone={tone(x.percent_right)} label={`Question ${x.no} answered right`} /></>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-wrap items-center gap-4 text-sm text-text-secondary">
            {(Object.keys(CELL) as QResult[]).map((k) => { const { Icon, cls, word } = CELL[k]; return <span key={k} className="inline-flex items-center gap-1.5"><Icon className={`size-4 ${cls}`} aria-hidden />{word}</span>; })}
          </div>
          <TableCard loading={false} empty={d.rows.length === 0} emptyTitle="No students" emptyText="No students are enrolled in this semester this academic year.">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular" style={{ minWidth: `${24 + d.questions.length * 3}rem` }}>
                <thead className={THEAD}><tr><th className={th}>Roll no</th><th className={th}>Student</th>{d.questions.map((x) => <th key={x.id} className={`${th} text-center`}>Q{x.no}</th>)}<th className={`${th} text-right`}>Marks</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {d.rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">{dash(r.roll_no)}</td><td className="px-4 py-2.5 font-medium text-navy">{r.name}</td>
                      {d.questions.map((x) => {
                        const c = r.cells[String(x.id)];
                        if (!r.attempted || !c) return <td key={x.id} className="px-4 py-2.5 text-center text-text-secondary">{r.attempted ? '-' : ''}</td>;
                        const { Icon, cls, word } = CELL[c];
                        return <td key={x.id} className="px-4 py-2.5 text-center"><Icon className={`mx-auto size-4 ${cls}`} aria-hidden /><span className="sr-only">{word}</span></td>;
                      })}
                      <td className="px-4 py-2.5 text-right">{r.attempted ? `${r.marks} of ${d.paper.total_marks}` : <span className="text-text-secondary">Not taken</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TableCard>
        </>
      ))}
    </div>
  );
}
