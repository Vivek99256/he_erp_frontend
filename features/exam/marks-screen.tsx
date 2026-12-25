'use client';
import * as React from 'react';
import { AcademicScopeSelects, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { useLive } from '@/hooks/use-live';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, LockOpen, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { THEAD, th, Loading } from '@/features/hrms/shared';
import { fmtInt } from '@/lib/mock/gen';
import { approveMarks, fetchExamSubjects, fetchMasters, fetchSheet, saveMarks, type Sheet, type SheetKey } from '@/services/exam';
import { toast } from '@/stores/toast-store';
import { SCOPE_CHOOSE, useExamLookups, useExamScope } from './common';

const CODES = ['AB', 'N.A.', 'EX'];
const cellKey = (sid: number, eid: number) => `${sid}:${eid}`;
const original = (m?: { points: number | null; absent: string | null }) => (!m ? '' : m.absent ? m.absent : m.points == null ? '' : String(m.points));
const normal = (v: string) => { const t = v.trim().toUpperCase().replace(/^NA$/, 'N.A.'); return t; };

/** Returns an error message for a typed mark, or null when it is fine. */
function problem(value: string, max: number): string | null {
  const v = normal(value);
  if (v === '' || CODES.includes(v)) return null;
  if (!/^\d+(\.\d+)?$/.test(v)) return `Enter 0 to ${max}, or AB, N.A., EX`;
  return Number(v) > max ? `Cannot be more than ${max}` : null;
}

export function MarksEntryScreen() {
  const qc = useQueryClient();
  const lk = useExamLookups();
  const [f, setF] = React.useState({ term: '', std: '', div: '', subject: '', master: '' });
  const [key, setKey] = React.useState<SheetKey | null>(null);
  const pick = useExamScope();
  const { institute_id, syear, term_id } = useLive();
  React.useEffect(() => { setF({ term: term_id ? String(term_id) : '', std: '', div: '', subject: '', master: '' }); setKey(null); }, [institute_id, syear, term_id]);
  const subjects = useQuery({ queryKey: ['live', 'exam-subjects', f.std], queryFn: () => fetchExamSubjects(Number(f.std)), enabled: !!f.std });
  const masters = useQuery({ queryKey: ['live', 'exam-masters', f.std, f.term], queryFn: () => fetchMasters({ standard_id: f.std, term_id: f.term }), enabled: !!f.std && !!f.term });
  const sheet = useQuery({ queryKey: ['live', 'exam-sheet', key], queryFn: () => fetchSheet(key!), enabled: !!key, staleTime: 0, gcTime: 0 });
  const complete = !!(f.term && f.std && f.div && f.subject && f.master);

  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const [approving, setApproving] = React.useState(false);
  // a fresh sheet resets whatever was typed for the earlier one
  React.useEffect(() => { setTyped({}); }, [sheet.data]);

  const data: Sheet | undefined = sheet.data;
  const locked = !!data?.approved;
  const valueOf = (sid: number, eid: number, m?: { points: number | null; absent: string | null }) => typed[cellKey(sid, eid)] ?? original(m);

  const { dirty, errors } = React.useMemo(() => {
    const dirty: { student_id: number; exam_id: number; value: string }[] = [];
    let errors = 0;
    if (data) {
      const max = new Map(data.exams.map((e) => [e.id, e.points]));
      for (const s of data.students) for (const e of data.exams) {
        const k = cellKey(s.id, e.id);
        if (!(k in typed)) continue;
        const v = normal(typed[k]);
        if (problem(v, max.get(e.id) ?? 0)) { errors++; continue; }
        if (v !== '' && v !== original(s.marks[e.id])) dirty.push({ student_id: s.id, exam_id: e.id, value: v });
      }
    }
    return { dirty, errors };
  }, [data, typed]);

  const load = () => { if (!complete) return; setKey({ term_id: Number(f.term), standard_id: Number(f.std), division_id: Number(f.div), subject_id: Number(f.subject), exam_master_id: Number(f.master) }); };
  const reload = () => qc.invalidateQueries({ queryKey: ['live', 'exam-sheet'] });

  const save = async () => {
    if (!key || !dirty.length) return;
    setSaving(true);
    try {
      const res = await saveMarks(key, dirty);
      toast.success('Marks saved', res.message);
      await reload();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  const approve = async (on: boolean) => {
    if (!key) return;
    setApproving(true);
    try {
      toast.success(on ? 'Approved' : 'Unlocked', (await approveMarks(key, on)).message);
      await reload();
    } catch (err) { toast.error('Not changed', (err as Error).message); } finally { setApproving(false); }
  };

  const set = (patch: Partial<typeof f>) => { setF((s) => ({ ...s, ...patch })); setKey(null); };
  const filled = data ? data.students.reduce((n, s) => n + data.exams.filter((e) => original(s.marks[e.id]) !== '').length, 0) : 0;
  const onScope = (next: AcademicScopeValue) => {
    pick.setScope(next);
    set({ std: next.standardId, div: next.divisionId, ...(next.standardId !== f.std ? { subject: '', master: '' } : {}) });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Enter marks for one subject and exam at a time. Type AB (absent), N.A. or EX for students who did not take a part. Approved marks are locked.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Term" required>{(a) => <Select {...a} value={f.term || undefined} placeholder="Choose" onValueChange={(v) => set({ term: v, master: '' })} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
        <AcademicScopeSelects value={pick.scope} onChange={onScope} required={{ standard: true, division: true }} allLabels={{ ...SCOPE_CHOOSE, division: 'Choose' }} />
        <Field label="Subject" required>{(a) => <Select {...a} value={f.subject || undefined} placeholder="Choose" disabled={!f.std} onValueChange={(v) => set({ subject: v })} options={(subjects.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}</Field>
        <Field label="Exam type" required>{(a) => <Select {...a} value={f.master || undefined} placeholder="Choose" disabled={!f.std || !f.term} onValueChange={(v) => set({ master: v })} options={(masters.data ?? []).map((m) => ({ value: String(m.id), label: m.title }))} />}</Field>
      </div>
      <div><Button type="button" onClick={load} disabled={!complete}>Show students</Button></div>

      {!key ? <Card><EmptyState title="Choose a subject and exam" description="Pick the term, semester, division, subject and exam type, then show the students." /></Card>
        : sheet.isLoading ? <Card><Loading /></Card>
        : sheet.error ? <Card><ErrorState description={(sheet.error as Error).message} onRetry={() => sheet.refetch()} /></Card>
        : data && data.exams.length === 0 ? <Card><EmptyState title="No exam parts" description="Create exam parts for this subject and exam type first (Exam creation)." /></Card>
        : data && data.students.length === 0 ? <Card><EmptyState title="No students" description={data.elective_only ? 'No student has chosen this elective subject in this division.' : 'No enrolled students in this semester and division for this academic year.'} /></Card>
        : data && (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <StatusBadge status={locked ? 'Approved' : 'Draft'} />
                <span className="text-text-secondary">{fmtInt(data.students.length)} students · {fmtInt(filled)} of {fmtInt(data.students.length * data.exams.length)} marks entered{locked && data.approved_by ? ` · approved by ${data.approved_by}` : ''}</span>
                {data.elective_only && <span className="text-text-secondary">Elective subject: only students who chose it</span>}
              </div>
              <div className="flex gap-2">
                {locked ? (
                  <Button type="button" variant="outline" loading={approving} onClick={() => approve(false)}><LockOpen className="size-3.5" />Remove approval</Button>
                ) : (
                  <>
                    <Button type="button" variant="outline" loading={approving} disabled={dirty.length > 0 || filled === 0} title={dirty.length ? 'Save the marks first' : undefined} onClick={() => approve(true)}><CheckCircle2 className="size-3.5" />Approve and lock</Button>
                    <Button type="button" loading={saving} disabled={!dirty.length || errors > 0} onClick={save}><Save className="size-3.5" />Save {dirty.length ? `${fmtInt(dirty.length)} ${dirty.length === 1 ? 'mark' : 'marks'}` : 'marks'}</Button>
                  </>
                )}
              </div>
            </div>
            {errors > 0 && <div className="px-4 pt-3"><Alert variant="danger" title={`${errors} ${errors === 1 ? 'mark needs' : 'marks need'} fixing`}>Marks must be between 0 and the total, or AB, N.A., EX.</Alert></div>}
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-full text-left text-sm tabular">
                <thead className={`${THEAD} sticky top-0 z-10`}>
                  <tr>
                    <th className={th}>#</th><th className={th}>Enrolment no.</th><th className={th}>Student</th>
                    {data.exams.map((e) => <th key={e.id} className={`${th} text-right`}>{e.title}<span className="block font-normal text-text-secondary">out of {e.points}</span></th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.students.map((s, i) => (
                    <tr key={s.id} className="hover:bg-background/60">
                      <td className="px-4 py-1.5 text-text-secondary">{i + 1}</td>
                      <td className="px-4 py-1.5 text-text-secondary">{s.enrollment_no ?? '-'}</td>
                      <td className="px-4 py-1.5 font-medium text-navy">{s.name}</td>
                      {data.exams.map((e) => {
                        const v = valueOf(s.id, e.id, s.marks[e.id]);
                        const bad = problem(v, e.points);
                        return (
                          <td key={e.id} className="px-4 py-1.5 text-right">
                            <Input
                              aria-label={`${s.name}, ${e.title}`} aria-invalid={bad ? true : undefined} title={bad ?? undefined} disabled={locked} inputMode="decimal" autoComplete="off"
                              className="ml-auto h-8 w-20 text-right" value={v}
                              onChange={(ev) => setTyped((t) => ({ ...t, [cellKey(s.id, e.id)]: ev.target.value }))}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
    </div>
  );
}
