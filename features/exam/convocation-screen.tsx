'use client';
import * as React from 'react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, Download, FilePlus2, GraduationCap, Mail, Package, Pencil, PackageCheck, Plus, Send, Trash2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  addConvocation, decideRegistrations, deleteConvocation, deleteRegistration, fetchConvocationLookups, fetchConvocations, fetchRegistrations, saveRegistration, trackDegrees, updateConvocation,
  type ConvocationEvent, type DegreeMode, type DispatchStatus, type RegList, type RegStudent,
} from '@/services/convocation';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { day, HEAD, inr, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ALL, FormDialog, SCOPE_CHOOSE, useExamScope } from './common';

const AREA = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const today = () => new Date().toISOString().slice(0, 10);

function RegBadge({ status }: { status: string | null }) {
  if (status === 'Approved') return <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Approved</Badge>;
  if (status === 'Rejected') return <Badge variant="danger"><XCircle className="size-3" aria-hidden />Rejected</Badge>;
  if (status === 'Submitted') return <Badge variant="info"><Send className="size-3" aria-hidden />Submitted</Badge>;
  return <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Not registered</Badge>;
}
function DegreeBadge({ status }: { status: DispatchStatus }) {
  if (status === 'Delivered') return <Badge variant="success"><PackageCheck className="size-3" aria-hidden />Delivered</Badge>;
  if (status === 'Dispatched') return <Badge variant="info"><Package className="size-3" aria-hidden />Dispatched</Badge>;
  return <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Not sent</Badge>;
}

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function downloadCsv(data: RegList) {
  const head = ['Student', 'Enrolment no.', 'Division', 'Passing year', 'Email', 'Degree received', 'Attending', 'Fee', 'Fee paid', 'Payment reference', 'Registration', 'Permanent address', 'Temporary address', 'Degree status', 'Dispatch note'];
  const rows = data.students.filter((s) => s.registration).map((s) => {
    const r = s.registration!;
    return [s.name, s.enrollment_no, s.division, r.passing_year, r.email, r.degree_mode, r.attending ? 'Yes' : 'No', r.fee_amount, r.fee_paid ? 'Yes' : 'No', r.payment_ref, r.status, r.permanent_address, r.temporary_address, r.status === 'Approved' ? r.dispatch_status : '', r.dispatch_note];
  });
  const blob = new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `convocation-${data.convocation.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${data.standard.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ConvocationScreen() {
  const [tab, setTab] = React.useState<'reg' | 'events'>('reg');
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'reg' | 'events')}>
        <TabsList><TabsTrigger value="reg">Registrations</TabsTrigger><TabsTrigger value="events">Convocations</TabsTrigger></TabsList>
      </Tabs>
      {tab === 'reg' ? <RegistrationsTab /> : <EventsTab />}
    </div>
  );
}

// ───────────────────────────── Registrations ─────────────────────────────

type Pending = null | { kind: 'reject' } | { kind: 'dispatch' } | { kind: 'deliver' } | { kind: 'pending' };

function RegistrationsTab() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [convId, setConvId] = React.useState('');
  const pick = useExamScope();
  const stdId = pick.scope.standardId;
  const divId = pick.scope.divisionId || ALL;
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [editing, setEditing] = React.useState<RegStudent | null>(null);
  const [removing, setRemoving] = React.useState<RegStudent | null>(null);
  const [pending, setPending] = React.useState<Pending>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => { setPicked([]); }, [convId, stdId, divId, status, term]);

  const lk = useQuery({ queryKey: ['live', 'convocation-lookups', institute_id, syear], queryFn: fetchConvocationLookups, enabled: ready, staleTime: 0 });
  const q = useQuery({
    queryKey: ['live', 'convocation-regs', institute_id, syear, convId, stdId, divId, status, term],
    queryFn: () => fetchRegistrations({ convocation_id: Number(convId), standard_id: Number(stdId), division_id: divId === ALL ? undefined : Number(divId), status: status === 'all' ? undefined : status, search: term || undefined }),
    enabled: ready && !!convId && !!stdId, staleTime: 0, retry: false,
  });
  const data = q.data;
  const rows = data?.students ?? [];
  const chosen = rows.filter((r) => picked.includes(r.student_id));
  const chosenRegs = chosen.filter((r) => r.registration);
  const regIds = chosenRegs.map((r) => r.registration!.id);
  const approvedChosen = chosenRegs.filter((r) => r.registration!.status === 'Approved');
  const allOn = rows.length > 0 && rows.every((r) => picked.includes(r.student_id));
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'convocation-regs'] }); qc.invalidateQueries({ queryKey: ['live', 'convocation-events'] }); };

  const act = async (fn: () => Promise<{ message: string }>, title: string) => {
    setBusy(true);
    try { const res = await fn(); toast.success(title, res.message); setPicked([]); refresh(); return true; }
    catch (err) { toast.error('Not saved', (err as Error).message); return false; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Register graduating students for a convocation, note their fee, then approve the registration. After approval, track each degree until it reaches the student.</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Convocation" required>{(a) => <Select id={a.id} value={convId} onValueChange={setConvId} placeholder={lk.data?.convocations.length ? 'Choose' : 'Add a convocation first'} disabled={!lk.data?.convocations.length} options={(lk.data?.convocations ?? []).map((c) => ({ value: String(c.id), label: `${c.title} - ${day(c.convocation_date)}${c.closed ? ' (closed)' : ''}` }))} />}</Field>
        <AcademicScopeSelects value={pick.scope} onChange={pick.setScope} required={{ standard: true }} allLabels={SCOPE_CHOOSE} />
        <Field label="Registration">{(a) => <Select id={a.id} value={status} onValueChange={setStatus} options={[{ value: 'all', label: 'All students' }, { value: 'none', label: 'Not registered' }, { value: 'Submitted', label: 'Submitted' }, { value: 'Approved', label: 'Approved' }, { value: 'Rejected', label: 'Rejected' }]} />}</Field>
        <Field label="Search" className="sm:col-span-2 lg:col-span-5">{(a) => <SearchInput {...a} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Student name or enrolment number" />}</Field>
      </div>

      {!convId || !stdId ? <Card><EmptyState title="Choose a convocation and semester" description="Students of the semester in the selected academic year are listed with their registration." /></Card> : (
        <>
          {data && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Students" value={fmtInt(data.counts.total)} hint={`${data.counts.none} not registered`} />
              <Stat label="Submitted" value={fmtInt(data.counts.submitted)} hint="Waiting for a decision" />
              <Stat label="Approved" value={fmtInt(data.counts.approved)} tone="success" hint={`${fmtInt(data.counts.rejected)} rejected`} />
              <Stat label="Attending" value={fmtInt(data.counts.attending)} hint={`Fee collected ${inr(data.counts.fee_collected)}`} />
              <Stat label="Degrees posted" value={fmtInt(data.counts.dispatched)} hint="On their way" />
              <Stat label="Degrees delivered" value={fmtInt(data.counts.delivered)} tone={data.counts.delivered ? 'success' : undefined} />
            </div>
          )}
          {data && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-support text-text-secondary">{data.convocation.title} on {day(data.convocation.convocation_date)}{data.convocation.venue ? `, ${data.convocation.venue}` : ''}. Fee {inr(data.convocation.fee)}{data.convocation.last_date ? `. Register by ${day(data.convocation.last_date)}` : ''}.</p>
              <Button type="button" variant="outline" disabled={data.counts.total - data.counts.none === 0} onClick={() => downloadCsv(data)}><Download className="size-3.5" />Download list</Button>
            </div>
          )}

          {picked.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-primary/30 bg-primary-soft px-4 py-3">
              <p className="text-sm font-medium text-navy">{fmtInt(picked.length)} selected{chosenRegs.length !== picked.length ? ` - ${fmtInt(picked.length - chosenRegs.length)} not registered` : ''}</p>
              <div className="flex flex-wrap gap-2">
                {chosenRegs.length > 0 && <Button type="button" loading={busy} onClick={() => act(() => decideRegistrations({ ids: regIds, decision: 'approve' }), 'Registrations approved')}><CheckCircle2 className="size-3.5" />Approve</Button>}
                {chosenRegs.length > 0 && <Button type="button" variant="destructive" onClick={() => setPending({ kind: 'reject' })}><XCircle className="size-3.5" />Reject</Button>}
                {approvedChosen.length > 0 && approvedChosen.length === chosenRegs.length && <Button type="button" variant="outline" onClick={() => setPending({ kind: 'dispatch' })}><Mail className="size-3.5" />Mark posted</Button>}
                {approvedChosen.length > 0 && approvedChosen.length === chosenRegs.length && <Button type="button" variant="outline" onClick={() => setPending({ kind: 'deliver' })}><PackageCheck className="size-3.5" />Mark delivered</Button>}
              </div>
            </div>
          )}

          <Card className="overflow-hidden">
            {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
              <EmptyState title="No students" description={term || divId !== ALL || status !== 'all' ? 'Nothing matches these filters.' : 'No student is enrolled in this class in the selected academic year.'} />
            ) : (
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[62rem]`}>
                  <thead className={HEAD}><tr>
                    <th className={`${TH} w-10`}><Checkbox aria-label="Select all students" checked={allOn ? true : picked.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? rows.map((r) => r.student_id) : [])} /></th>
                    <th className={TH}>Student</th><th className={TH}>Degree</th><th className={TH}>Attending</th><th className={`${TH} text-right`}>Fee</th><th className={TH}>Registration</th><th className={TH}>Degree status</th><th className={`${TH} text-right`}>Actions</th>
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => {
                      const g = r.registration;
                      return (
                        <tr key={r.student_id} className="align-top hover:bg-background/60">
                          <td className={TD}><Checkbox aria-label={`Select ${r.name}`} checked={picked.includes(r.student_id)} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, r.student_id] : p.filter((x) => x !== r.student_id)))} /></td>
                          <td className={TD}><span className="font-medium text-navy">{r.name}</span><span className="block text-support text-text-secondary">{[r.enrollment_no, r.division].filter(Boolean).join(' · ')}</span></td>
                          <td className={TD}>{g ? g.degree_mode : '-'}{g && <span className="block text-support text-text-secondary">Passing year {g.passing_year}</span>}</td>
                          <td className={TD}>{g ? (g.attending ? 'Yes' : 'No') : '-'}</td>
                          <td className={`${TD} text-right`}>{g ? inr(g.fee_amount) : '-'}{g && g.fee_amount > 0 && <span className={`block text-support ${g.fee_paid ? 'text-text-secondary' : 'text-warning-fg'}`}>{g.fee_paid ? `Paid${g.payment_ref ? ` · ${g.payment_ref}` : ''}` : 'Not paid'}</span>}</td>
                          <td className={TD}>
                            <RegBadge status={g?.status ?? null} />
                            {g?.decision_remarks && <span className="mt-1 block max-w-[14rem] text-support text-text-secondary">{g.decision_remarks}</span>}
                          </td>
                          <td className={TD}>
                            {g?.status === 'Approved' ? <><DegreeBadge status={g.dispatch_status} />{g.dispatch_status !== 'Pending' && <span className="mt-1 block max-w-[14rem] text-support text-text-secondary">{[day(g.dispatch_date), g.dispatch_note].filter(Boolean).join(' · ')}</span>}</> : '-'}
                          </td>
                          <td className={`${TD} text-right`}>
                            <div className="inline-flex gap-1">
                              <Button size="sm" variant="ghost" aria-label={`${g ? 'Edit' : 'Register'} ${r.name}`} disabled={g?.status === 'Approved'} onClick={() => setEditing(r)}>{g ? <Pencil className="size-3.5" /> : <FilePlus2 className="size-3.5" />}</Button>
                              {g && g.status !== 'Approved' && <Button size="sm" variant="ghost" aria-label={`Delete registration of ${r.name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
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
        </>
      )}

      {editing && data && <RegistrationDialog data={data} student={editing} classId={Number(stdId)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="registration" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing?.registration) await act(() => deleteRegistration(removing.registration!.id), 'Registration deleted'); }} />

      <NoteDialog
        open={pending?.kind === 'reject'} title={`Reject ${fmtInt(regIds.length)} registration${regIds.length === 1 ? '' : 's'}`} label="Reason" required confirmLabel="Reject" destructive saving={busy} onClose={() => setPending(null)}
        helper="Shown against the registration, for example Fee not received"
        onConfirm={async ({ note }) => { if (await act(() => decideRegistrations({ ids: regIds, decision: 'reject', remarks: note }), 'Registrations rejected')) setPending(null); }}
      />
      <NoteDialog
        open={pending?.kind === 'dispatch' || pending?.kind === 'deliver'} title={pending?.kind === 'deliver' ? `Mark ${fmtInt(regIds.length)} degree${regIds.length === 1 ? '' : 's'} delivered` : `Mark ${fmtInt(regIds.length)} degree${regIds.length === 1 ? '' : 's'} posted`}
        label={pending?.kind === 'deliver' ? 'Note' : 'Courier and tracking number'} confirmLabel={pending?.kind === 'deliver' ? 'Mark delivered' : 'Mark posted'} withDate saving={busy} onClose={() => setPending(null)}
        helper={pending?.kind === 'deliver' ? 'For example Collected at the convocation' : 'Only students who receive the degree by post can be marked posted'}
        onConfirm={async ({ note, date }) => { if (await act(() => trackDegrees({ ids: regIds, status: pending?.kind === 'deliver' ? 'Delivered' : 'Dispatched', note: note || undefined, date }), 'Degrees updated')) setPending(null); }}
      />
    </div>
  );
}

function NoteDialog({ open, title, label, helper, required, withDate, confirmLabel, destructive, saving, onClose, onConfirm }: {
  open: boolean; title: string; label: string; helper?: string; required?: boolean; withDate?: boolean; confirmLabel: string; destructive?: boolean; saving: boolean; onClose: () => void;
  onConfirm: (v: { note: string; date: string }) => void;
}) {
  const [note, setNote] = React.useState('');
  const [date, setDate] = React.useState(today());
  React.useEffect(() => { if (open) { setNote(''); setDate(today()); } }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} size="sm">
        <form onSubmit={(e) => { e.preventDefault(); if (!required || note.trim()) onConfirm({ note: note.trim(), date }); }} className="space-y-3">
          {withDate && <Field label="Date" required>{(a) => <DatePicker id={a.id} value={date} max={today()} onValueChange={setDate} />}</Field>}
          <Field label={label} required={required} helper={helper}>{(a) => <Textarea {...a} rows={3} maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} className={AREA} />}</Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Back</Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'primary'} loading={saving} disabled={(required && !note.trim()) || (withDate && !date)}>{confirmLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RegistrationDialog({ data, student, classId, onClose, onSaved }: { data: RegList; student: RegStudent; classId: number; onClose: () => void; onSaved: () => void }) {
  const g = student.registration;
  const [year, setYear] = React.useState(g?.passing_year ?? student.defaults.passing_year);
  const [email, setEmail] = React.useState(g?.email ?? student.defaults.email ?? '');
  const [perm, setPerm] = React.useState(g?.permanent_address ?? student.defaults.address ?? '');
  const [temp, setTemp] = React.useState(g?.temporary_address ?? '');
  const [mode, setMode] = React.useState<DegreeMode>(g?.degree_mode ?? 'In-person');
  const [attending, setAttending] = React.useState(g?.attending ?? true);
  const [fee, setFee] = React.useState(String(g?.fee_amount ?? data.convocation.fee));
  const [paid, setPaid] = React.useState(g?.fee_paid ?? false);
  const [ref, setRef] = React.useState(g?.payment_ref ?? '');
  const [remarks, setRemarks] = React.useState(g?.remarks ?? '');
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(fee);
    const next: Record<string, string> = {};
    if (!/^(19|20)\d{2}$/.test(year.trim())) next.year = 'Enter the passing year, for example 2026.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (mode === 'By post' && !perm.trim() && !temp.trim()) next.perm = 'Enter the address the degree is posted to.';
    if (fee.trim() === '' || !Number.isFinite(amount) || amount < 0) next.fee = 'Enter the fee as an amount, or 0.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const res = await saveRegistration({
        convocation_id: data.convocation.id, standard_id: classId, student_id: student.student_id, passing_year: year.trim(), email: email.trim() || undefined,
        permanent_address: perm.trim() || undefined, temporary_address: temp.trim() || undefined, degree_mode: mode, attending, fee_amount: amount, fee_paid: paid, payment_ref: ref.trim() || undefined, remarks: remarks.trim() || undefined,
      });
      toast.success('Registration saved', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <FormDialog open title={`${g ? 'Edit' : 'Register for'} convocation`} onClose={onClose} onSubmit={submit} saving={saving} size="lg">
      <p className="text-sm text-text-secondary">{[student.name, student.enrollment_no, data.convocation.title].filter(Boolean).join(' · ')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Passing year" required error={errors.year}>{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value)} />}</Field>
        <Field label="Email" error={errors.email}>{(a) => <Input {...a} type="email" maxLength={100} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Permanent address" error={errors.perm}>{(a) => <Textarea {...a} rows={3} maxLength={500} value={perm} onChange={(e) => setPerm(e.target.value)} className={AREA} />}</Field>
        <Field label="Temporary address">{(a) => <Textarea {...a} rows={3} maxLength={500} value={temp} onChange={(e) => setTemp(e.target.value)} className={AREA} />}</Field>
        <Field label="Degree is received" required>{(a) => <Select id={a.id} value={mode} onValueChange={(v) => setMode(v as DegreeMode)} options={[{ value: 'In-person', label: 'In person at the convocation' }, { value: 'By post', label: 'By post' }]} />}</Field>
        <Field label="Fee (₹)" required error={errors.fee} helper={`Convocation fee is ${inr(data.convocation.fee)}`}>{(a) => <Input {...a} type="number" inputMode="decimal" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />}</Field>
        <Field label="Payment reference" helper="Receipt or transaction number">{(a) => <Input {...a} maxLength={100} value={ref} onChange={(e) => setRef(e.target.value)} />}</Field>
        <div className="flex flex-col justify-center gap-2">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={attending} onCheckedChange={(v) => setAttending(v === true)} />Will attend the convocation</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={paid} onCheckedChange={(v) => setPaid(v === true)} />Fee is paid</label>
        </div>
      </div>
      <Field label="Remarks">{(a) => <Textarea {...a} rows={2} maxLength={255} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={AREA} />}</Field>
    </FormDialog>
  );
}

// ───────────────────────────── Convocations ─────────────────────────────

function EventsTab() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'convocation-events', institute_id], queryFn: fetchConvocations, enabled: ready, staleTime: 0 });
  const [editing, setEditing] = React.useState<ConvocationEvent | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<ConvocationEvent | null>(null);
  const rows = q.data ?? [];
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'convocation-events'] }); qc.invalidateQueries({ queryKey: ['live', 'convocation-lookups'] }); qc.invalidateQueries({ queryKey: ['live', 'convocation-regs'] }); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Each convocation has a date, venue and fee. Close it when registration is over; closed convocations accept no new students.</p>
        <Button type="button" onClick={() => setEditing('new')}><Plus className="size-3.5" />Add convocation</Button>
      </div>
      <Card className="overflow-hidden">
        {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="No convocation yet" description="Add the convocation first, then register the graduating students." />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Convocation</th><th className={TH}>Date</th><th className={`${TH} text-right`}>Fee</th><th className={`${TH} text-right`}>Registered</th><th className={`${TH} text-right`}>Approved</th><th className={`${TH} text-right`}>Attending</th><th className={TH}>Registration</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((c) => (
                  <tr key={c.id} className="align-top hover:bg-background/60">
                    <td className={TD}><span className="font-medium text-navy"><GraduationCap className="mr-1.5 inline size-4 align-text-bottom" aria-hidden />{c.title}</span>{c.venue && <span className="block text-support text-text-secondary">{c.venue}</span>}</td>
                    <td className={TD}>{day(c.convocation_date)}{c.last_date && <span className="block text-support text-text-secondary">Register by {day(c.last_date)}</span>}</td>
                    <td className={`${TD} text-right`}>{inr(c.fee)}</td><td className={`${TD} text-right`}>{fmtInt(c.registered)}</td><td className={`${TD} text-right`}>{fmtInt(c.approved)}</td><td className={`${TD} text-right`}>{fmtInt(c.attending)}</td>
                    <td className={TD}><Badge variant={c.closed ? 'neutral' : 'success'}>{c.closed ? 'Closed' : 'Open'}</Badge></td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${c.title}`} onClick={() => setEditing(c)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${c.title}`} onClick={() => setRemoving(c)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <EventDialog event={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="convocation" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { const res = await deleteConvocation(removing.id); toast.success('Convocation deleted', res.message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function EventDialog({ event, onClose, onSaved }: { event: ConvocationEvent | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = React.useState(event?.title ?? '');
  const [date, setDate] = React.useState(event?.convocation_date?.slice(0, 10) ?? '');
  const [venue, setVenue] = React.useState(event?.venue ?? '');
  const [fee, setFee] = React.useState(String(event?.fee ?? 0));
  const [last, setLast] = React.useState(event?.last_date?.slice(0, 10) ?? '');
  const [closed, setClosed] = React.useState(event?.closed ?? false);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(fee);
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = 'Enter the title.';
    if (!date) next.date = 'Choose the convocation date.';
    if (fee.trim() === '' || !Number.isFinite(amount) || amount < 0) next.fee = 'Enter the fee as an amount, or 0.';
    if (last && date && last > date) next.last = 'Choose a date on or before the convocation date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = { title: title.trim(), convocation_date: date, venue: venue.trim() || undefined, fee: amount, last_date: last || undefined, closed };
      const res = event ? await updateConvocation(event.id, body) : await addConvocation(body);
      toast.success(event ? 'Convocation updated' : 'Convocation added', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <FormDialog open title={event ? 'Edit convocation' : 'Add convocation'} onClose={onClose} onSubmit={submit} saving={saving} size="md">
      <Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Convocation date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}</Field>
        <Field label="Register by" error={errors.last} helper="Last date to register">{(a) => <DatePicker id={a.id} value={last} max={date || undefined} onValueChange={setLast} />}</Field>
        <Field label="Venue">{(a) => <Input {...a} maxLength={120} value={venue} onChange={(e) => setVenue(e.target.value)} />}</Field>
        <Field label="Fee (₹)" required error={errors.fee}>{(a) => <Input {...a} type="number" inputMode="decimal" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />}</Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={closed} onCheckedChange={(v) => setClosed(v === true)} />Registration is closed</label>
    </FormDialog>
  );
}
