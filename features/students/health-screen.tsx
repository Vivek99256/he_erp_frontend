'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLabels } from '@/hooks/use-labels';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteHealth, fetchHealth, fetchHealthFile, saveHealth, type HealthRecord } from '@/services/student-health';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { StudentSearchField, type PickedStudent } from './student-search-field';

const LINK = 'student_health.index';
const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE = 4 * 1024 * 1024;
const today = () => new Date().toISOString().slice(0, 10);
const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});
const kb = (n: number | null) => (n ? (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`) : '');

/** Opens a stored document in a new tab (the server sends it as base64, so no public link is needed). */
function OpenFile({ id, type, size }: { id: number; type: string | null; size: number | null }) {
  const [busy, setBusy] = React.useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const d = await fetchHealthFile(id);
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(d.content), (c) => c.charCodeAt(0))], { type: d.mime }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) { toast.error('Cannot open the file', (err as Error).message); } finally { setBusy(false); }
  };
  return <Button size="sm" variant="ghost" onClick={open} disabled={busy} aria-label="View document"><Paperclip className="size-3.5" />{busy ? 'Opening' : `${(type || 'file').toUpperCase()}${size ? `, ${kb(size)}` : ''}`}</Button>;
}

/** Student Health: a student's health documents (doctor, date, report file). */
export function StudentHealthScreen() {
  const L = useLabels(LINK); // words renamed in Language setting
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<HealthRecord | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<HealthRecord | null>(null);
  React.useEffect(() => { const t = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);
  const q = useQuery({ queryKey: ['live', 'student-health', institute_id, term, page, size], queryFn: () => fetchHealth({ q: term || undefined, page, per_page: size }), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'student-health'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const { data: rows, meta } = q.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-72 max-w-full"><SearchInput aria-label="Search health records" placeholder="Search student, enrolment, doctor" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add health record</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : 'No health records yet'} description={term ? 'Try a different search.' : 'Add the first record.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[44rem]`}>
              <thead className={HEAD}><tr><th className={TH}>{L('studentname', 'Student')}</th><th className={TH}>Date</th><th className={TH}>{L('doctorname', 'Doctor')}</th><th className={TH}>{L('doctorcontact', 'Doctor contact')}</th><th className={TH}>Document</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{r.student}</span>{r.enrollment_no && <span className="block text-support text-text-secondary">{r.enrollment_no}</span>}</td>
                    <td className={TD}>{r.date ? day(r.date) : '-'}</td>
                    <td className={TD}>{r.doctor_name || '-'}</td>
                    <td className={TD}>{r.doctor_contact || '-'}</td>
                    <td className={TD}>{r.has_file ? <OpenFile id={r.id} type={r.file_type} size={r.file_size} /> : '-'}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Edit record" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete record" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <HealthDialog L={L} record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="health record" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Record deleted', (await deleteHealth(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function HealthDialog({ L, record, onClose, onSaved }: { L: (k: string, f: string) => string; record: HealthRecord | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ date: record?.date ?? today(), doctor_name: record?.doctor_name ?? '', doctor_contact: record?.doctor_contact ?? '' });
  const [student, setStudent] = React.useState<PickedStudent | null>(record ? { id: record.student_id, label: record.student } : null);
  /** a newly chosen document, or 'remove' to clear the stored one; absent keeps it */
  const [file, setFile] = React.useState<{ name: string; content: string } | 'remove' | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const stored = !!record?.has_file;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!student) bad.student_id = 'Choose a student.';
    if (!v.date) bad.date = 'Date is required.';
    if (v.doctor_contact && !/^[0-9]{6,11}$/.test(v.doctor_contact)) bad.doctor_contact = 'Enter 6 to 11 digits.';
    if (file && file !== 'remove' && !file.content) bad.file = 'The file is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body: Record<string, unknown> = { student_id: student!.id, date: v.date, doctor_name: v.doctor_name.trim(), doctor_contact: v.doctor_contact.trim() };
      if (file === 'remove') body.file = null; else if (file) body.file = { file_name: file.name, content: file.content };
      toast.success('Saved', (await saveHealth(record?.id ?? null, body)).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="md" title={record ? 'Edit health record' : 'Add health record'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><StudentSearchField label={L('studentname', 'Student')} path="students/health/students" value={student} onChange={setStudent} error={errors.student_id} /></div>
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <Field label={L('doctorname', 'Doctor name')} error={errors.doctor_name}>{(a) => <Input {...a} maxLength={100} value={v.doctor_name} onChange={(e) => set('doctor_name', e.target.value)} />}</Field>
        <Field label={L('doctorcontact', 'Doctor contact')} error={errors.doctor_contact}>{(a) => <Input {...a} inputMode="numeric" maxLength={11} value={v.doctor_contact} onChange={(e) => set('doctor_contact', e.target.value.replace(/\D/g, ''))} />}</Field>
        <div className="sm:col-span-2">
          <Field label="Document" error={errors.file} helper="PDF, JPG or PNG, up to 4 MB.">
            {(a) => (
              <div className="space-y-2">
                <input {...a} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (!FILE_TYPES.includes(f.type)) { setErrors((s) => ({ ...s, file: 'Only PDF, JPG or PNG files can be uploaded.' })); e.target.value = ''; return; }
                    if (f.size > MAX_FILE) { setErrors((s) => ({ ...s, file: 'The file is larger than 4 MB.' })); e.target.value = ''; return; }
                    setErrors((s) => { const n = { ...s }; delete n.file; return n; });
                    setFile({ name: f.name, content: '' });
                    try { setFile({ name: f.name, content: await readBase64(f) }); } catch (err) { toast.error('Not read', (err as Error).message); setFile(null); }
                  }} />
                {file && file !== 'remove' && <p className="text-support text-text-secondary">New document: {file.name}{stored ? ' (replaces the stored one)' : ''}</p>}
                {stored && !file && record && <p className="flex items-center gap-2 text-support text-text-secondary">A document is stored. <OpenFile id={record.id} type={record.file_type} size={record.file_size} /></p>}
                {file === 'remove' && <p className="text-support text-danger-fg">The stored document will be removed when you save.</p>}
                {(stored || file) && <Button type="button" size="sm" variant="ghost" onClick={() => setFile(file && file !== 'remove' ? null : file === 'remove' ? null : 'remove')}><X className="size-3.5" />{file === 'remove' ? 'Keep the stored document' : file ? 'Clear the new document' : 'Remove the stored document'}</Button>}
              </div>
            )}
          </Field>
        </div>
      </div>
    </FormDialog>
  );
}
