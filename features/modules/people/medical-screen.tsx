'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { today, useDebounced } from '@/features/office/common';
import { StudentSearchField, type PickedStudent } from '@/features/students/student-search-field';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteMedical, fetchMedical, saveMedical, type MedicalKind, type MedicalRow } from '@/services/people-records';
import { toast } from '@/stores/toast-store';
import { fieldErrors, PAGE_SIZES } from './common';

const TEXT = {
  vaccinations: { noun: 'vaccination', add: 'Add vaccination', search: 'Search student, enrolment no., vaccine or doctor' },
  'height-weight': { noun: 'height and weight', add: 'Add height and weight', search: 'Search student, enrolment no., height or doctor' },
} as const;

/** Student Vaccination and Student Height Weight: one record per visit, newest first. */
export function MedicalScreen({ kind }: { kind: MedicalKind }) {
  const T = TEXT[kind];
  const vaccine = kind === 'vaccinations';
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<MedicalRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<MedicalRow | null>(null);
  React.useEffect(() => { setPage(1); }, [term, institute_id]);
  const q = useQuery({
    queryKey: ['live', 'people-medical', kind, institute_id, term, page, size],
    queryFn: () => fetchMedical(kind, { q: term || undefined, page, per_page: size }), enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'people-medical', kind] });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-80 max-w-full"><SearchInput aria-label={T.search} placeholder={T.search} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />{T.add}</Button>
      </div>
      <Card className="overflow-hidden">
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.data.length === 0 ? (
          <EmptyState title={term ? 'Nothing matches' : `No ${T.noun} records yet`} description={term ? 'Try a different search.' : `Use "${T.add}" after a student's check-up.`} />
        ) : (
          <>
            <p className="px-4 pt-3 text-support text-text-secondary">{q.data.meta.total} records of {q.data.meta.students} students, all academic years.</p>
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[46rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Student</th>{vaccine ? <><th className={TH}>Vaccination</th><th className={TH}>Note</th></> : <><th className={TH}>Height</th><th className={TH}>Weight</th></>}<th className={TH}>Doctor</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {q.data.data.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className={TD}>{day(r.date)}</td>
                      <td className={TD}><span className="font-medium">{r.student}</span><span className="block text-support text-text-secondary">{r.enrollment_no}</span></td>
                      {vaccine ? <><td className={TD}>{r.vaccination_type || '-'}</td><td className={`${TD} max-w-xs`}>{r.note || '-'}</td></> : <><td className={TD}>{r.height || '-'}</td><td className={TD}>{r.weight || '-'}</td></>}
                      <td className={TD}>{r.doctor_name || '-'}{r.doctor_contact && <span className="block text-support text-text-secondary">{r.doctor_contact}</span>}</td>
                      <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label="Edit record" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label="Delete record" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page - 1} pageCount={q.data.meta.last_page} pageSize={size} total={q.data.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={PAGE_SIZES} />
          </>
        )}
      </Card>
      {editing && <MedicalDialog kind={kind} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun={`${T.noun} record`} onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Record deleted', (await deleteMedical(kind, removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function MedicalDialog({ kind, row, onClose, onSaved }: { kind: MedicalKind; row: MedicalRow | null; onClose: () => void; onSaved: () => void }) {
  const vaccine = kind === 'vaccinations';
  const [student, setStudent] = React.useState<PickedStudent | null>(row ? { id: row.student_id, label: `${row.student}${row.enrollment_no ? ` (${row.enrollment_no})` : ''}` } : null);
  const [v, setV] = React.useState({
    date: row?.date ?? today(), doctor_name: row?.doctor_name ?? '', doctor_contact: row?.doctor_contact ?? '',
    vaccination_type: row?.vaccination_type ?? '', note: row?.note ?? '', height: row?.height ?? '', weight: row?.weight ?? '',
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!student) bad.student_id = 'Choose a student.';
    if (!v.date) bad.date = 'Date is required.';
    if (vaccine && !v.vaccination_type.trim()) bad.vaccination_type = 'Vaccination type is required.';
    if (!vaccine && !v.height.trim() && !v.weight.trim()) bad.height = 'Enter the height, the weight or both.';
    setErrors(bad);
    if (Object.keys(bad).length || !student) return;
    setSaving(true);
    try {
      const body = {
        student_id: student.id, date: v.date, doctor_name: v.doctor_name.trim(), doctor_contact: v.doctor_contact.trim(),
        ...(vaccine ? { vaccination_type: v.vaccination_type.trim(), note: v.note.trim() } : { height: v.height.trim(), weight: v.weight.trim() }),
      };
      toast.success('Saved', (await saveMedical(kind, row?.id ?? null, body)).message);
      onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  const text = (k: keyof typeof v, label: string, max: number, required = false) => (
    <Field label={label} required={required} error={errors[k]}>{(a) => <Input {...a} maxLength={max} value={v[k]} onChange={(e) => set(k, e.target.value)} />}</Field>
  );

  return (
    <FormDialog open size="lg" title={`${row ? 'Edit' : 'Add'} ${TEXT[kind].noun} record`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><StudentSearchField label="Student" path="people/students" value={student} onChange={setStudent} error={errors.student_id} /></div>
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} max={today()} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        {vaccine ? <>{text('vaccination_type', 'Vaccination type', 50, true)}<div className="sm:col-span-2">{text('note', 'Note', 100)}</div></> : <>{text('height', 'Height', 50)}{text('weight', 'Weight', 50)}</>}
        {text('doctor_name', 'Doctor name', 100)}
        {text('doctor_contact', 'Doctor contact', 11)}
      </div>
    </FormDialog>
  );
}
