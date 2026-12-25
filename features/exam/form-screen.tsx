'use client';
import * as React from 'react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, FilePlus2, Pencil, Printer, Send, Trash2, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fmtInt } from '@/lib/mock/gen';
import {
  bulkExamForms, decideExamForms, deleteExamForm, fetchExamFormLookups, fetchExamForms, saveExamForm,
  type ExamFormList, type ExamFormStudent, type FormFilter, type FormStatus,
} from '@/services/exam-form';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { day, HEAD, inr, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ALL, CheckList, SCOPE_ALL, useExamScope, useHeaderTerm } from './common';

const AREA = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

function FormBadge({ status }: { status: FormStatus | null }) {
  if (status === 'Approved') return <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Approved</Badge>;
  if (status === 'Rejected') return <Badge variant="danger"><XCircle className="size-3" aria-hidden />Rejected</Badge>;
  if (status === 'Submitted') return <Badge variant="info"><Send className="size-3" aria-hidden />Submitted</Badge>;
  return <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Not filled</Badge>;
}

/** Print rules: only the element with .exam-form-print shows on paper. */
const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  .exam-form-print, .exam-form-print * { visibility: visible !important; }
  .exam-form-print { position: absolute !important; left: 0; top: 0; width: 100% !important; border: 0 !important; box-shadow: none !important; }
  [role="dialog"] { position: static !important; transform: none !important; max-height: none !important; overflow: visible !important; }
}`;

type Detail = ExamFormList;

function FormSheet({ data, student }: { data: Detail; student: ExamFormStudent }) {
  const f = student.form;
  const chosen = data.subjects.filter((s) => f?.subject_ids.includes(s.id));
  return (
    <>
      <style>{PRINT_CSS}</style>
      <article className="exam-form-print rounded-card border border-border bg-surface p-5 text-sm text-foreground sm:p-6" aria-label={`Exam form of ${student.name}`}>
        <header className="border-b border-border pb-4 text-center">
          <p className="text-card-title text-navy">{data.institute ?? 'Institute'}</p>
          <p className="mt-1 text-sm font-medium">Examination form - {data.exam.title}</p>
          <p className="text-support text-text-secondary">{[data.exam.standard, data.exam.term, `Year ${data.exam.syear}`].filter(Boolean).join(' · ')}</p>
        </header>
        <dl className="grid gap-x-6 gap-y-2 border-b border-border py-4 sm:grid-cols-2">
          <div><dt className="text-support text-text-secondary">Student</dt><dd className="font-medium">{student.name}</dd></div>
          <div><dt className="text-support text-text-secondary">Enrolment number</dt><dd className="font-medium">{student.enrollment_no ?? '-'}</dd></div>
          <div><dt className="text-support text-text-secondary">Division</dt><dd className="font-medium">{student.division ?? '-'}</dd></div>
          <div><dt className="text-support text-text-secondary">Roll number</dt><dd className="font-medium">{student.roll_no ?? '-'}</dd></div>
        </dl>
        <table className={`${TABLE} mt-4`}>
          <thead className={HEAD}><tr><th className={TH}>#</th><th className={TH}>Subject</th><th className={TH}>Exam date</th></tr></thead>
          <tbody className="divide-y divide-border">
            {chosen.map((s, i) => <tr key={s.id}><td className={TD}>{i + 1}</td><td className={TD}>{s.name}</td><td className={TD}>{day(s.exam_date)}</td></tr>)}
          </tbody>
        </table>
        <dl className="mt-4 grid gap-x-6 gap-y-2 border-t border-border pt-4 sm:grid-cols-2">
          <div><dt className="text-support text-text-secondary">Exam fee</dt><dd className="font-medium">{inr(f?.exam_fee ?? 0)}{f && f.exam_fee > 0 ? (f.fee_paid ? ' - paid' : ' - not paid') : ''}</dd></div>
          <div><dt className="text-support text-text-secondary">Fee receipt number</dt><dd className="font-medium">{f?.fee_receipt_no ?? '-'}</dd></div>
          <div><dt className="text-support text-text-secondary">Form status</dt><dd className="font-medium">{f?.status ?? 'Not filled'}{f?.decided_at ? ` on ${day(f.decided_at)}` : ''}</dd></div>
          {f?.decision_remarks && <div><dt className="text-support text-text-secondary">Remarks of the exam office</dt><dd className="font-medium">{f.decision_remarks}</dd></div>}
        </dl>
        <footer className="mt-10 grid grid-cols-2 gap-6 text-support text-text-secondary">
          <p className="border-t border-border pt-2">Student signature</p>
          <p className="border-t border-border pt-2 text-right">Exam office</p>
        </footer>
      </article>
    </>
  );
}

export function ExamFormScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const pick = useExamScope();
  const [termId, setTermId] = useHeaderTerm(ALL);
  const [examId, setExamId] = React.useState('');
  const divId = pick.scope.divisionId || ALL;
  const [status, setStatus] = React.useState<FormFilter>('all');
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [editing, setEditing] = React.useState<ExamFormStudent | null>(null);
  const [printing, setPrinting] = React.useState<ExamFormStudent | null>(null);
  const [removing, setRemoving] = React.useState<ExamFormStudent | null>(null);
  const [rejecting, setRejecting] = React.useState(false);
  const [genFor, setGenFor] = React.useState<number[] | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => { setPicked([]); }, [examId, divId, status, term]);

  const lk = useQuery({ queryKey: ['live', 'exam-form-lookups', institute_id, syear], queryFn: fetchExamFormLookups, enabled: ready });
  const exams = (lk.data?.exams ?? []).filter((e) => pick.covers(e.standard_id) && (termId === ALL || e.term_id === Number(termId)));
  const stdName = (id: number) => lk.data?.standards.find((s) => s.id === id)?.name ?? '';
  const examOptions = exams.map((e) => ({ value: String(e.id), label: `${e.title} - ${stdName(e.standard_id)}` }));
  React.useEffect(() => { if (examId && !exams.some((e) => String(e.id) === examId)) setExamId(''); }, [exams, examId]);

  const q = useQuery({
    queryKey: ['live', 'exam-forms', institute_id, syear, examId, divId, status, term],
    queryFn: () => fetchExamForms({ exam_id: Number(examId), division_id: divId === ALL ? undefined : Number(divId), status: status === 'all' ? undefined : status, search: term || undefined }),
    enabled: ready && !!examId, staleTime: 0, retry: false,
  });
  const data = q.data;
  const rows = data?.students ?? [];
  const withForm = rows.filter((r) => r.form);
  const chosen = rows.filter((r) => picked.includes(r.student_id));
  const chosenForms = chosen.filter((r) => r.form);
  const chosenNoForm = chosen.filter((r) => !r.form);
  const allOn = rows.length > 0 && rows.every((r) => picked.includes(r.student_id));
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'exam-forms'] });

  const act = async (fn: () => Promise<{ message: string }>, title: string) => {
    setBusy(true);
    try { const res = await fn(); toast.success(title, res.message); setPicked([]); refresh(); return true; }
    catch (err) { toast.error('Not saved', (err as Error).message); return false; }
    finally { setBusy(false); }
  };

  const noForm = rows.filter((r) => !r.form);
  const filtersTitle = !examId ? 'Choose an exam' : '';

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Fill the examination form of each student, note the exam fee, then approve or reject it. Approved forms are locked until they are rejected again.</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <AcademicScopeSelects value={pick.scope} onChange={pick.setScope} allLabels={SCOPE_ALL} />
        <Field label="Term">{(a) => <Select id={a.id} value={termId} onValueChange={setTermId} options={[{ value: ALL, label: 'All terms' }, ...(lk.data?.terms ?? []).map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
        <Field label="Exam" required className="lg:col-span-2">{(a) => <Select id={a.id} value={examId} onValueChange={setExamId} placeholder={examOptions.length ? 'Choose an exam' : 'No exam for this semester and term'} options={examOptions} disabled={!examOptions.length} />}</Field>
        <Field label="Form">{(a) => <Select id={a.id} value={status} onValueChange={(v) => setStatus(v as FormFilter)} options={[{ value: 'all', label: 'All forms' }, { value: 'none', label: 'Not filled' }, { value: 'Submitted', label: 'Submitted' }, { value: 'Approved', label: 'Approved' }, { value: 'Rejected', label: 'Rejected' }]} />}</Field>
        <Field label="Search" className="lg:col-span-2">{(a) => <SearchInput {...a} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Student name or enrolment number" />}</Field>
      </div>

      {!examId ? (
        <Card><EmptyState title={filtersTitle} description="Pick the exam to see the students of its class and their forms." /></Card>
      ) : (
        <>
          {data && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Stat label="Students" value={fmtInt(data.counts.total)} hint={`${data.exam.standard ?? ''}`} />
              <Stat label="Not filled" value={fmtInt(data.counts.none)} hint="No form yet" />
              <Stat label="Submitted" value={fmtInt(data.counts.submitted)} hint="Waiting for a decision" />
              <Stat label="Approved" value={fmtInt(data.counts.approved)} tone="success" />
              <Stat label="Rejected" value={fmtInt(data.counts.rejected)} tone={data.counts.rejected ? 'danger' : undefined} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-support text-text-secondary">{data ? `${fmtInt(data.subjects.length)} subject${data.subjects.length === 1 ? '' : 's'} in this exam: ${data.subjects.map((s) => s.name).join(', ')}` : ''}</p>
            <Button type="button" variant="outline" disabled={!noForm.length} onClick={() => setGenFor(noForm.map((r) => r.student_id))}><FilePlus2 className="size-3.5" />Generate forms{noForm.length ? ` (${fmtInt(noForm.length)})` : ''}</Button>
          </div>

          {picked.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/30 bg-primary-soft px-4 py-3">
              <p className="text-sm font-medium text-navy">{fmtInt(picked.length)} selected{chosenNoForm.length ? ` - ${fmtInt(chosenNoForm.length)} without a form` : ''}</p>
              <div className="flex flex-wrap gap-2">
                {chosenNoForm.length > 0 && <Button type="button" variant="outline" onClick={() => setGenFor(chosenNoForm.map((r) => r.student_id))}><FilePlus2 className="size-3.5" />Generate forms</Button>}
                {chosenForms.length > 0 && <Button type="button" loading={busy} onClick={() => act(() => decideExamForms({ ids: chosenForms.map((r) => r.form!.id), decision: 'approve' }), 'Forms approved')}><CheckCircle2 className="size-3.5" />Approve</Button>}
                {chosenForms.length > 0 && <Button type="button" variant="destructive" onClick={() => setRejecting(true)}><XCircle className="size-3.5" />Reject</Button>}
              </div>
            </div>
          )}

          <Card className="overflow-hidden">
            {q.isLoading || !ready ? <Loading /> : q.error instanceof LiveError && q.error.status === 422 ? <EmptyState title="Exam is not ready" description={q.error.message} />
              : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
              <EmptyState title="No students" description={term || divId !== ALL || status !== 'all' ? 'Nothing matches these filters.' : 'No student is enrolled in the class of this exam.'} />
            ) : (
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[56rem]`}>
                  <thead className={HEAD}><tr>
                    <th className={`${TH} w-10`}><Checkbox aria-label="Select all students" checked={allOn ? true : picked.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? rows.map((r) => r.student_id) : [])} /></th>
                    <th className={TH}>Student</th><th className={TH}>Division</th><th className={TH}>Subjects</th><th className={`${TH} text-right`}>Exam fee</th><th className={TH}>Form</th><th className={`${TH} text-right`}>Actions</th>
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => {
                      const f = r.form;
                      return (
                        <tr key={r.student_id} className="align-top hover:bg-background/60">
                          <td className={TD}><Checkbox aria-label={`Select ${r.name}`} checked={picked.includes(r.student_id)} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, r.student_id] : p.filter((x) => x !== r.student_id)))} /></td>
                          <td className={TD}><span className="font-medium text-navy">{r.name}</span><span className="block text-support text-text-secondary">{[r.enrollment_no, r.roll_no ? `Roll ${r.roll_no}` : null].filter(Boolean).join(' · ')}</span></td>
                          <td className={TD}>{r.division ?? '-'}</td>
                          <td className={TD}>{f ? `${fmtInt(f.subject_ids.length)} of ${fmtInt(data!.subjects.length)}` : '-'}</td>
                          <td className={`${TD} text-right`}>{f ? inr(f.exam_fee) : '-'}{f && f.exam_fee > 0 && <span className={`block text-support ${f.fee_paid ? 'text-text-secondary' : 'text-warning-fg'}`}>{f.fee_paid ? `Paid${f.fee_receipt_no ? ` · ${f.fee_receipt_no}` : ''}` : 'Not paid'}</span>}</td>
                          <td className={TD}>
                            <FormBadge status={f?.status ?? null} />
                            {f?.decision_remarks && <span className="mt-1 block max-w-[14rem] text-support text-text-secondary">{f.decision_remarks}</span>}
                            {f?.decided_at && <span className="block text-support text-text-secondary">{day(f.decided_at)}</span>}
                          </td>
                          <td className={`${TD} text-right`}>
                            <div className="inline-flex gap-1">
                              <Button size="sm" variant="ghost" aria-label={`${f ? 'Edit' : 'Fill'} form of ${r.name}`} disabled={f?.status === 'Approved'} onClick={() => setEditing(r)}>{f ? <Pencil className="size-3.5" /> : <FilePlus2 className="size-3.5" />}</Button>
                              {f && <Button size="sm" variant="ghost" aria-label={`Print form of ${r.name}`} onClick={() => setPrinting(r)}><Printer className="size-3.5" /></Button>}
                              {f && f.status !== 'Approved' && <Button size="sm" variant="ghost" aria-label={`Delete form of ${r.name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {data?.truncated && <p className="text-support text-text-secondary">Showing the first 1,000 students. Pick a division or search to see others.</p>}
          {withForm.length === 0 && rows.length > 0 && <p className="text-support text-text-secondary">No form has been filled yet. Use Generate forms to give every student all subjects at once.</p>}
        </>
      )}

      {editing && data && <FillDialog data={data} student={editing} examId={Number(examId)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}

      <Dialog open={!!printing} onOpenChange={(o) => !o && setPrinting(null)}>
        <DialogContent title="Examination form" size="lg">
          {printing && data && <FormSheet data={data} student={printing} />}
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setPrinting(null)}>Close</Button>
            <Button type="button" onClick={() => window.print()}><Printer className="size-3.5" />Print</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDelete open={!!removing} noun="exam form" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing?.form) await act(() => deleteExamForm(removing.form!.id), 'Form deleted'); }} />

      <GenerateDialog ids={genFor} subjects={data?.subjects.length ?? 0} saving={busy} onClose={() => setGenFor(null)}
        onConfirm={async (ids, fee) => { if (await act(() => bulkExamForms({ exam_id: Number(examId), student_ids: ids, exam_fee: fee }), 'Forms generated')) setGenFor(null); }} />

      <RejectDialog open={rejecting} count={chosenForms.length} saving={busy} onClose={() => setRejecting(false)}
        onConfirm={async (text) => { if (await act(() => decideExamForms({ ids: chosenForms.map((r) => r.form!.id), decision: 'reject', remarks: text }), 'Forms rejected')) setRejecting(false); }} />
    </div>
  );
}

function GenerateDialog({ ids, subjects, saving, onClose, onConfirm }: { ids: number[] | null; subjects: number; saving: boolean; onClose: () => void; onConfirm: (ids: number[], fee: number) => void }) {
  const [fee, setFee] = React.useState('0');
  const [error, setError] = React.useState('');
  React.useEffect(() => { if (ids) setError(''); }, [ids]);
  const count = ids?.length ?? 0;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(fee);
    if (fee.trim() === '' || !Number.isFinite(amount) || amount < 0) { setError('Enter the fee as an amount, or 0.'); return; }
    if (ids) onConfirm(ids, amount);
  };
  return (
    <Dialog open={!!ids} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Generate ${fmtInt(count)} form${count === 1 ? '' : 's'}`} size="sm">
        <form onSubmit={submit} noValidate>
          <p className="mb-3 text-sm text-text-secondary">Each of these students without a form gets one with all {fmtInt(subjects)} subjects. Forms stay as Submitted until you approve them.</p>
          <Field label="Exam fee per student (₹)" required error={error} helper="0 when no fee is taken. Mark it paid later by editing the student's form.">{(a) => <Input {...a} type="number" inputMode="decimal" min={0} step="0.01" value={fee} onChange={(e) => { setFee(e.target.value); setError(''); }} />}</Field>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Generate</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({ open, count, saving, onClose, onConfirm }: { open: boolean; count: number; saving: boolean; onClose: () => void; onConfirm: (text: string) => void }) {
  const [text, setText] = React.useState('');
  React.useEffect(() => { if (open) setText(''); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Reject ${fmtInt(count)} form${count === 1 ? '' : 's'}`} size="sm">
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onConfirm(text.trim()); }} className="space-y-3">
          <Field label="Reason" required helper="Shown against the form, for example Fee not received">{(a) => <Textarea {...a} rows={3} maxLength={255} value={text} onChange={(e) => setText(e.target.value)} className={AREA} />}</Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Back</Button>
            <Button type="submit" variant="destructive" loading={saving} disabled={!text.trim()}>Reject</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FillDialog({ data, student, examId, onClose, onSaved }: { data: Detail; student: ExamFormStudent; examId: number; onClose: () => void; onSaved: () => void }) {
  const f = student.form;
  const [subjects, setSubjects] = React.useState<number[]>(f ? f.subject_ids : data.subjects.map((s) => s.id));
  const [fee, setFee] = React.useState(f ? String(f.exam_fee) : '0');
  const [paid, setPaid] = React.useState(f?.fee_paid ?? false);
  const [receipt, setReceipt] = React.useState(f?.fee_receipt_no ?? '');
  const [remarks, setRemarks] = React.useState(f?.remarks ?? '');
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(fee);
    const next: Record<string, string> = {};
    if (!subjects.length) next.subjects = 'Choose at least one subject.';
    if (fee.trim() === '' || !Number.isFinite(amount) || amount < 0) next.fee = 'Enter the fee as an amount, or 0.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const res = await saveExamForm({ exam_id: examId, student_id: student.student_id, subject_ids: subjects, exam_fee: amount, fee_paid: paid, fee_receipt_no: receipt.trim() || undefined, remarks: remarks.trim() || undefined });
      toast.success('Form saved', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`${f ? 'Edit' : 'Fill'} exam form`} description={[student.name, student.enrollment_no].filter(Boolean).join(' · ')} size="md">
        <form onSubmit={submit} className="space-y-3">
          {f?.status === 'Rejected' && <Alert variant="warning" title="This form was rejected">{f.decision_remarks ?? 'No reason was recorded.'} Saving it again sends it back as Submitted.</Alert>}
          <CheckList label="Subjects" items={data.subjects.map((s) => ({ id: s.id, name: s.name }))} selected={subjects} onChange={setSubjects} />
          {errors.subjects && <p className="text-support text-danger-fg">{errors.subjects}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Exam fee (₹)" required error={errors.fee} helper="0 when no fee is taken">{(a) => <Input {...a} type="number" inputMode="decimal" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />}</Field>
            <Field label="Fee receipt number" helper="Receipt of the fee collected elsewhere">{(a) => <Input {...a} maxLength={40} value={receipt} onChange={(e) => setReceipt(e.target.value)} />}</Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={paid} onCheckedChange={(v) => setPaid(v === true)} />Exam fee is paid</label>
          <Field label="Remarks">{(a) => <Textarea {...a} rows={2} maxLength={255} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={AREA} />}</Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save form</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
