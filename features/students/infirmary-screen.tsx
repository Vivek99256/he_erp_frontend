'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDot, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLabels } from '@/hooks/use-labels';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fmtInt } from '@/lib/mock/gen';
import { deleteInfirmary, fetchInfirmary, saveInfirmary, type InfirmaryVisit } from '@/services/infirmary';
import { toast } from '@/stores/toast-store';
import { StudentSearchField } from './student-search-field';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';

const LINK = 'student_infirmary.index';
const today = () => new Date().toISOString().slice(0, 10);

/** Student Infirmary: visits of students to the institute's infirmary. */
export function StudentInfirmaryScreen() {
  const L = useLabels(LINK); // words renamed in Language setting
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [status, setStatus] = React.useState('all');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<InfirmaryVisit | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<InfirmaryVisit | null>(null);
  React.useEffect(() => { const t = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);
  const q = useQuery({ queryKey: ['live', 'infirmary', institute_id, term, status, page, size], queryFn: () => fetchInfirmary({ q: term || undefined, status: status === 'all' ? undefined : status, page, per_page: size }), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'infirmary'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  void syear;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Visits" value={fmtInt(meta.total)} />
        <Stat label="Still open" value={fmtInt(meta.open)} hint="Matching the current search" />
        <Stat label={`Next ${L('caseno', 'case number').toLowerCase()}`} value={meta.next_case_no ?? '-'} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-72 max-w-full"><SearchInput aria-label="Search visits" placeholder={`Search student, ${L('caseno', 'case number').toLowerCase()}, disease`} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-40"><Select aria-label="Status" value={status} onValueChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: 'all', label: 'All visits' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} /></div>
        </div>
        <Button onClick={() => setEditing('new')} disabled={meta.next_case_no === null}><Plus className="size-3.5" />Add visit</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={term || status !== 'all' ? 'Nothing matches' : 'No infirmary visits yet'} description={term || status !== 'all' ? 'Try a different search or status.' : 'Add the first visit.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[60rem]`}>
              <thead className={HEAD}><tr>
                <th className={TH}>{L('studentname', 'Student')}</th><th className={TH}>{L('caseno', 'Case no.')}</th><th className={TH}>{L('opendate', 'Open date')}</th><th className={TH}>Complaint</th><th className={TH}>Disease</th>
                <th className={TH}>{L('doctorname', 'Doctor')}</th><th className={TH}>Status</th><th className={`${TH} w-24 text-right`}>Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{r.student}</span>{r.enrollment_no && <span className="block text-support text-text-secondary">{r.enrollment_no}</span>}</td>
                    <td className={TD}>{r.case_no || '-'}</td>
                    <td className={TD}>{r.date ? day(r.date) : '-'}</td>
                    <td className={TD}>{r.complaint || '-'}</td>
                    <td className={TD}>{r.disease || '-'}</td>
                    <td className={TD}>{r.doctor_name || '-'}{r.doctor_contact && <span className="block text-support text-text-secondary">{r.doctor_contact}</span>}</td>
                    <td className={TD}>{r.close_date
                      ? <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Closed {day(r.close_date)}</Badge>
                      : <Badge variant="warning"><CircleDot className="size-3" aria-hidden />Open</Badge>}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Edit visit" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete visit" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <VisitDialog L={L} visit={editing === 'new' ? null : editing} nextCase={meta.next_case_no} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="visit" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Visit deleted', (await deleteInfirmary(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function VisitDialog({ L, visit, nextCase, onClose, onSaved }: { L: (k: string, f: string) => string; visit: InfirmaryVisit | null; nextCase: number | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({
    case_no: visit?.case_no ?? '', doctor_name: visit?.doctor_name ?? '', doctor_contact: visit?.doctor_contact ?? '', date: visit?.date ?? today(), complaint: visit?.complaint ?? '',
    symptoms: visit?.symptoms ?? '', disease: visit?.disease ?? '', treatments: visit?.treatments ?? '', close_date: visit?.close_date ?? '', health_center: visit?.health_center ?? '',
  });
  const [student, setStudent] = React.useState<{ id: number; label: string } | null>(visit ? { id: visit.student_id, label: visit.student } : null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!student) bad.student_id = 'Choose a student.';
    if (!v.date) bad.date = `${L('opendate', 'Open date')} is required.`;
    if (v.close_date && v.date && v.close_date < v.date) bad.medical_close_date = 'The close date cannot be before the open date.';
    if (v.doctor_contact && !/^[0-9]{6,11}$/.test(v.doctor_contact)) bad.doctor_contact = 'Enter 6 to 11 digits.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const res = await saveInfirmary(visit?.id ?? null, {
        student_id: student!.id, medical_case_no: v.case_no.trim(), doctor_name: v.doctor_name.trim(), doctor_contact: v.doctor_contact.trim(), date: v.date, complaint: v.complaint.trim(),
        symptoms: v.symptoms.trim(), disease: v.disease.trim(), treatments: v.treatments.trim(), medical_close_date: v.close_date, health_center: v.health_center.trim(),
      });
      toast.success('Saved', res.message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={visit ? 'Edit infirmary visit' : 'Add infirmary visit'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><StudentSearchField label={L('studentname', 'Student')} path="students/infirmary/students" value={student} onChange={setStudent} error={errors.student_id} /></div>
        <Field label={L('caseno', 'Case no.')} error={errors.medical_case_no} helper={visit ? undefined : `Left empty, ${nextCase ?? 'the next number'} is used.`}>{(a) => <Input {...a} maxLength={50} value={v.case_no} onChange={(e) => set('case_no', e.target.value)} />}</Field>
        <Field label={L('opendate', 'Open date')} required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label={L('doctorname', 'Doctor name')} error={errors.doctor_name}>{(a) => <Input {...a} maxLength={50} value={v.doctor_name} onChange={(e) => set('doctor_name', e.target.value)} />}</Field>
        <Field label={L('doctorcontact', 'Doctor contact')} error={errors.doctor_contact}>{(a) => <Input {...a} inputMode="numeric" maxLength={11} value={v.doctor_contact} onChange={(e) => set('doctor_contact', e.target.value.replace(/\D/g, ''))} />}</Field>
        <Field label="Complaint" error={errors.complaint}>{(a) => <Input {...a} maxLength={50} value={v.complaint} onChange={(e) => set('complaint', e.target.value)} />}</Field>
        <Field label="Symptoms" error={errors.symptoms}>{(a) => <Input {...a} maxLength={50} value={v.symptoms} onChange={(e) => set('symptoms', e.target.value)} />}</Field>
        <Field label="Disease" error={errors.disease}>{(a) => <Input {...a} maxLength={50} value={v.disease} onChange={(e) => set('disease', e.target.value)} />}</Field>
        <Field label="Treatments" error={errors.treatments}>{(a) => <Input {...a} maxLength={100} value={v.treatments} onChange={(e) => set('treatments', e.target.value)} />}</Field>
        <Field label="Close date" error={errors.medical_close_date}>{(a) => <DatePicker id={a.id} value={v.close_date} onValueChange={(x) => set('close_date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label="Health centre" error={errors.health_center}>{(a) => <Input {...a} maxLength={50} value={v.health_center} onChange={(e) => set('health_center', e.target.value)} />}</Field>
      </div>
    </FormDialog>
  );
}
