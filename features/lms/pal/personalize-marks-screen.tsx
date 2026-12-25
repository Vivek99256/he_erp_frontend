'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { run } from '@/features/exam/common';
import { TableCard, THEAD, th } from '@/features/inventory/common';
import { useLive } from '@/hooks/use-live';
import { fetchReportStudents } from '@/services/lms';
import { deletePersonalMark, fetchPersonalMarks, savePersonalMarks } from '@/services/lms-pal';
import { toast } from '@/stores/toast-store';
import { SCOPE_LABELS, useLmsLookups } from '../common';

/** LMS + PAL > PAL > Personalize marks: marks of earlier semesters typed in for one student. */

interface Row { key: number; subject: string; exam: string; total: string; obtain: string }
const blank = (key: number): Row => ({ key, subject: '', exam: '', total: '', obtain: '' });
const filled = (r: Row) => !!(r.subject.trim() || r.exam.trim() || r.total || r.obtain);

export function PersonalizeMarksScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const { lk } = useLmsLookups();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [studentId, setStudentId] = React.useState('');
  const [marksOf, setMarksOf] = React.useState('');
  const [rows, setRows] = React.useState<Row[]>([blank(0)]);
  const [saving, setSaving] = React.useState(false);
  const nextKey = React.useRef(1);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); setStudentId(''); }, [institute_id, syear, term_id]);
  React.useEffect(() => { setRows([blank(nextKey.current++)]); setMarksOf(''); }, [studentId]);

  const standardId = scope.standardId ? Number(scope.standardId) : undefined;
  const divisionId = scope.divisionId ? Number(scope.divisionId) : undefined;
  const students = useQuery({ queryKey: ['live', 'lms-report-students', institute_id, syear, standardId, divisionId], queryFn: () => fetchReportStudents(standardId!, divisionId), enabled: ready && !!standardId });
  const saved = useQuery({ queryKey: ['live', 'lms-personal-marks', institute_id, studentId], queryFn: () => fetchPersonalMarks(Number(studentId)), enabled: ready && !!studentId });
  // Earlier semesters can belong to either term, so this list is not limited to the header's term.
  const semesters = (lk?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }));
  const subjects = (lk?.subjects ?? []).filter((s) => String(s.standard_id) === marksOf).map((s) => s.name);
  const set = (key: number, k: Exclude<keyof Row, 'key'>, v: string) => setRows((all) => all.map((r) => (r.key === key ? { ...r, [k]: v } : r)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const used = rows.filter(filled);
    if (!marksOf) { toast.error('Not saved', 'Choose the semester these marks are for.'); return; }
    if (used.length === 0) { toast.error('Not saved', 'Enter at least one row of marks.'); return; }
    if (used.some((r) => !r.subject.trim() || !r.exam.trim() || r.total === '' || r.obtain === '')) { toast.error('Not saved', 'Fill subject, exam, total and obtained in every row.'); return; }
    if (used.some((r) => Number(r.obtain) > Number(r.total))) { toast.error('Not saved', 'Obtained marks cannot be more than the total.'); return; }
    setSaving(true);
    const ok = await run(() => savePersonalMarks({ student_id: Number(studentId), standard_id: Number(marksOf), rows: used.map((r) => ({ subject: r.subject.trim(), exam: r.exam.trim(), total: Number(r.total), obtain: Number(r.obtain) })) }), qc, ['lms-personal-marks', 'lms-dashboard'], 'Saved');
    setSaving(false);
    if (ok) setRows([blank(nextKey.current++)]);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Enter marks of a student&apos;s earlier semesters. They appear under past performance on the LMS dashboard.</p>
      <Card className="p-4">
        <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setStudentId(''); }} required={{ standard: true }} allLabels={SCOPE_LABELS} />
          <Field label="Student" required error={students.error ? (students.error as Error).message : undefined}>
            {(a) => <Combobox {...a} disabled={!standardId || students.isLoading} value={studentId} onValueChange={setStudentId} placeholder={students.isLoading ? 'Loading...' : 'Choose a student'} searchPlaceholder="Name or enrollment no" emptyText="No students"
              options={(students.data ?? []).map((s) => ({ value: String(s.id), label: s.enrollment_no ? `${s.name} (${s.enrollment_no})` : s.name }))} />}
          </Field>
        </div>
      </Card>

      {!studentId ? <Card><EmptyState title="Choose a student" description="Pick a semester, then a student, to enter their marks." /></Card> : (
        <>
          <Card>
            <CardHeader><CardTitle>Add marks</CardTitle></CardHeader>
            <form onSubmit={submit} className="space-y-3 p-5 pt-0">
              <Field label="Marks are for semester" required className="max-w-sm">{(a) => <Select {...a} value={marksOf || undefined} onValueChange={setMarksOf} options={semesters} placeholder="Choose a semester" />}</Field>
              <datalist id="lms-marks-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
              {rows.map((r, i) => (
                <div key={r.key} className="grid items-end gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_6rem_6rem_auto]">
                  <Field label="Subject">{(a) => <Input {...a} list="lms-marks-subjects" maxLength={100} value={r.subject} onChange={(e) => set(r.key, 'subject', e.target.value)} />}</Field>
                  <Field label="Exam">{(a) => <Input {...a} maxLength={50} value={r.exam} onChange={(e) => set(r.key, 'exam', e.target.value)} />}</Field>
                  <Field label="Total">{(a) => <Input {...a} type="number" min={0.01} max={9999} step="0.01" value={r.total} onChange={(e) => set(r.key, 'total', e.target.value)} />}</Field>
                  <Field label="Obtained">{(a) => <Input {...a} type="number" min={0} max={r.total || 9999} step="0.01" value={r.obtain} onChange={(e) => set(r.key, 'obtain', e.target.value)} />}</Field>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Remove row ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 aria-hidden /></Button>
                </div>
              ))}
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" disabled={rows.length >= 50} onClick={() => setRows((all) => [...all, blank(nextKey.current++)])}><Plus aria-hidden />Add row</Button>
                <Button type="submit" loading={saving}><Save aria-hidden />Save marks</Button>
              </div>
            </form>
          </Card>

          <TableCard loading={saved.isLoading} error={saved.error as Error | null} onRetry={() => saved.refetch()} empty={(saved.data ?? []).length === 0} emptyTitle="No marks entered" emptyText="Marks you save for this student appear here.">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular" style={{ minWidth: '42rem' }}>
                <thead className={THEAD}><tr><th className={th}>Semester</th><th className={th}>Subject</th><th className={th}>Exam</th><th className={`${th} text-right`}>Obtained</th><th className={`${th} text-right`}>Total</th><th className={`${th} text-right`}>Actions</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {(saved.data ?? []).map((m) => (
                    <tr key={m.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">{m.standard}</td><td className="px-4 py-2.5 font-medium text-navy">{m.subject}</td><td className="px-4 py-2.5">{m.exam}</td>
                      <td className="px-4 py-2.5 text-right">{m.obtain}</td><td className="px-4 py-2.5 text-right">{m.total}</td>
                      <td className="px-4 py-2.5 text-right"><Button size="sm" variant="ghost" aria-label={`Delete ${m.subject} ${m.exam}`} onClick={() => { if (window.confirm(`Delete the ${m.subject} - ${m.exam} mark?`)) void run(() => deletePersonalMark(m.id), qc, ['lms-personal-marks', 'lms-dashboard'], 'Deleted'); }}><Trash2 className="size-3.5 text-danger-fg" aria-hidden /></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TableCard>
        </>
      )}
    </div>
  );
}
