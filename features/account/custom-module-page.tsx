'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, Pencil, Plus, Trash2, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import {
  deleteCmRecord, fetchCmEmployees, fetchCmFile, fetchCmPage, fetchCmRecords, fetchCmStudents, resolveCmPage, saveCmRecord,
  type CmField, type CmPage, type CmRecord,
} from '@/services/custom-module';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';

const AREA = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/**
 * A menu page that is not built as its own screen can still be a page made in Custom module. Asks the server whether the
 * menu link belongs to one; if so shows its records, otherwise the given fallback.
 */
export function CustomModuleGate({ link, fallback }: { link: string; fallback: React.ReactNode }) {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'cm-resolve', institute_id, link], queryFn: () => resolveCmPage(link), enabled: ready && !!link, staleTime: 60_000, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.data) return <CustomModulePage id={q.data.id} />;
  if (q.error instanceof LiveError && q.error.status !== 404) return <ErrorState description={q.error.message} onRetry={() => q.refetch()} />;
  return <>{fallback}</>;
}

const blank = (v: unknown) => v === null || v === undefined || v === '' || v === 0 || v === '0';

export function CustomModulePage({ id }: { id: number }) {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<CmRecord | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<CmRecord | null>(null);
  React.useEffect(() => { const t = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);
  const def = useQuery({ queryKey: ['live', 'cm-page', institute_id, id], queryFn: () => fetchCmPage(id), enabled: ready, staleTime: 30_000, retry: false });
  const rec = useQuery({ queryKey: ['live', 'cm-records', institute_id, id, term, page, size], queryFn: () => fetchCmRecords(id, { q: term || undefined, page, per_page: size }), enabled: ready && !!def.data, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'cm-records'] });
  const d = def.data;
  if (!ready || def.isLoading) return <Loading />;
  if (def.error || !d) return <ErrorState description={(def.error as Error)?.message ?? 'Page not found'} onRetry={() => def.refetch()} />;
  const rows = rec.data?.data ?? [];
  const total = rec.data?.meta.total ?? 0;
  const shown = d.fields.filter((f) => f.kind !== 'file');
  const files = d.fields.filter((f) => f.kind === 'file');

  return (
    <div className="space-y-4">
      <PageHeader title={d.name} description={d.type === 'MASTER' ? 'Master data for this institute.' : 'Entries for this institute.'} />
      {d.own_only && <Alert variant="info">You see only the records you entered.</Alert>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-full max-w-xs"><SearchInput aria-label={`Search ${d.name}`} placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        {d.can.add && <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add</Button>}
      </div>
      {rec.isLoading ? <Loading /> : rec.error ? <ErrorState description={(rec.error as Error).message} onRetry={() => rec.refetch()} /> : rows.length === 0 ? (
        <Card><EmptyState title={term ? 'Nothing matches' : 'No records yet'} description={term ? 'Try a different search.' : d.can.add ? 'Add the first record.' : 'Nothing has been entered here yet.'} /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[40rem]`}>
              <thead className={HEAD}><tr>{shown.map((f) => <th key={f.name} className={`${TH} ${f.kind === 'number' ? 'text-right' : ''}`}>{f.label}</th>)}{files.map((f) => <th key={f.name} className={TH}>{f.label}</th>)}{(d.can.edit || d.can.delete) && <th className={`${TH} w-28 text-right`}>Actions</th>}</tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    {shown.map((f) => <td key={f.name} className={`${TD} ${f.kind === 'number' ? 'text-right' : ''} ${f.kind === 'textarea' ? 'max-w-xs truncate' : ''}`} title={f.kind === 'textarea' ? r.labels[f.name] : undefined}>{cell(f, r)}</td>)}
                    {files.map((f) => <td key={f.name} className={TD}>{r.labels[f.name] ? <FileLink moduleId={id} rid={r.id} column={f.name} /> : '-'}</td>)}
                    {(d.can.edit || d.can.delete) && (
                      <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                        {d.can.edit && <Button size="sm" variant="ghost" aria-label="Edit record" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>}
                        {d.can.delete && <Button size="sm" variant="ghost" aria-label="Delete record" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>}
                      </span></td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={rec.data?.meta.last_page ?? 1} pageSize={size} total={total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <RecordDialog page={d} record={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="record" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { const res = await deleteCmRecord(id, removing.id); toast.success('Record deleted', res.message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE = 4 * 1024 * 1024;
const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

/** Opens a stored file in a new tab; the server sends it as base64 so no public link is needed. */
function FileLink({ moduleId, rid, column }: { moduleId: number; rid: number; column: string }) {
  const [busy, setBusy] = React.useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const d = await fetchCmFile(moduleId, rid, column);
      const bytes = Uint8Array.from(atob(d.content), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: d.mime }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) { toast.error('Cannot open the file', (err as Error).message); } finally { setBusy(false); }
  };
  return <Button size="sm" variant="ghost" onClick={open} disabled={busy} aria-label="View file"><Paperclip className="size-3.5" />{busy ? 'Opening' : 'View file'}</Button>;
}

function cell(f: CmField, r: CmRecord): React.ReactNode {
  const v = r.labels[f.name];
  if (!v) return '-';
  if (f.kind === 'date') return day(v);
  return v;
}

// ───────────────────────────── the form ─────────────────────────────

type FormValue = string | string[];

function initial(f: CmField, r: CmRecord | null): FormValue {
  const v = r?.values[f.name];
  if (f.kind === 'checkbox') { try { const a = JSON.parse(String(v ?? '[]')); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } }
  if (blank(v)) return '';
  if (f.kind === 'date') return String(v).slice(0, 10);
  return String(v);
}

function RecordDialog({ page, record, onClose, onSaved }: { page: CmPage; record: CmRecord | null; onClose: () => void; onSaved: () => void }) {
  const fields = page.fields;
  const [vals, setVals] = React.useState<Record<string, FormValue>>(() => Object.fromEntries(fields.map((f) => [f.name, initial(f, record)])));
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  /** per File column: a newly chosen file, or 'remove' to clear the stored one; absent = keep */
  const [picked, setPicked] = React.useState<Record<string, { name: string; content: string } | 'remove'>>({});
  const set = (name: string, v: FormValue) => setVals((s) => ({ ...s, [name]: v }));
  const byKind = (k: CmField['kind']) => fields.find((f) => f.kind === k);
  const gradeF = byKind('grade'), stdF = byKind('standard'), divF = byKind('division'), depF = byKind('department');
  const gradeV = gradeF ? String(vals[gradeF.name] ?? '') : '';
  const stdV = stdF ? String(vals[stdF.name] ?? '') : '';
  const divV = divF ? String(vals[divF.name] ?? '') : '';
  const depV = depF ? String(vals[depF.name] ?? '') : '';
  const stdFilter = gradeV ? { grade_id: Number(gradeV) } : {};
  const studentF = byKind('student'), employeeF = byKind('employee');
  const students = useQuery({ queryKey: ['live', 'cm-students', page.id, stdV, divV, gradeV], queryFn: () => fetchCmStudents(page.id, { standard_id: Number(stdV), division_id: divV ? Number(divV) : undefined, ...stdFilter }), enabled: !!studentF && !!stdV, staleTime: 30_000 });
  const employees = useQuery({ queryKey: ['live', 'cm-employees', page.id, depV], queryFn: () => fetchCmEmployees(page.id, { department_id: Number(depV) }), enabled: !!employeeF && !!depV, staleTime: 30_000 });

  const optionsFor = (f: CmField): { value: string; label: string }[] => {
    const L = page.lookups;
    switch (f.kind) {
      case 'grade': return L.grades.map((g) => ({ value: String(g.id), label: g.name }));
      case 'standard': return L.standards.filter((s) => !gradeV || s.grade_id === null || String(s.grade_id) === gradeV).map((s) => ({ value: String(s.id), label: s.name }));
      case 'division': return L.divisions.map((x) => ({ value: String(x.id), label: x.name }));
      case 'term': return L.terms.map((x) => ({ value: String(x.id), label: x.name }));
      case 'department': return L.departments.map((x) => ({ value: String(x.id), label: x.name }));
      case 'student': {
        const list = (students.data ?? []).map((s) => ({ value: String(s.id), label: `${s.name}${s.enrollment_no ? ` (${s.enrollment_no})` : ''}` }));
        const cur = String(vals[f.name] ?? '');
        if (cur && record && !list.some((o) => o.value === cur)) list.unshift({ value: cur, label: record.labels[f.name] || cur });
        return list;
      }
      case 'employee': {
        const list = (employees.data ?? []).map((x) => ({ value: String(x.id), label: x.name }));
        const cur = String(vals[f.name] ?? '');
        if (cur && record && !list.some((o) => o.value === cur)) list.unshift({ value: cur, label: record.labels[f.name] || cur });
        return list;
      }
      default: return f.options.map((o) => ({ value: o, label: o }));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    for (const f of fields) {
      if (f.kind === 'file') continue;
      const v = vals[f.name];
      const empty = Array.isArray(v) ? v.length === 0 : String(v ?? '').trim() === '';
      if (f.required && empty) bad[f.name] = `${f.label} is required.`;
      else if (!empty && f.kind === 'number' && !Number.isFinite(Number(v))) bad[f.name] = 'Enter a number.';
      else if (!empty && f.kind === 'email' && !/^\S+@\S+\.\S+$/.test(String(v))) bad[f.name] = 'Enter a valid email address.';
      else if (!empty && f.kind === 'mobile' && !/^[1-9][0-9]{9}$/.test(String(v))) bad[f.name] = 'Enter a 10 digit mobile number.';
      else if (!empty && f.max && !Array.isArray(v) && String(v).length > f.max && ['text', 'textarea', 'email', 'mobile'].includes(f.kind)) bad[f.name] = `Up to ${f.max} characters.`;
    }
    if (Object.keys(bad).length === 0 && Object.keys(picked).length === 0 && fields.filter((f) => f.kind !== 'file').every((f) => { const v = vals[f.name]; return Array.isArray(v) ? v.length === 0 : String(v ?? '').trim() === ''; })) { toast.error('Nothing to save', 'Fill in at least one field.'); return; }
    setErrors(bad);
    if (Object.keys(bad).length) return;
    const body: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.kind !== 'file') body[f.name] = Array.isArray(vals[f.name]) ? vals[f.name] : String(vals[f.name] ?? '').trim();
      else if (picked[f.name] === 'remove') body[f.name] = null;
      else if (picked[f.name]) { const p = picked[f.name] as { name: string; content: string }; body[f.name] = { file_name: p.name, content: p.content }; }
    }
    setSaving(true);
    try { const res = await saveCmRecord(page.id, record?.id ?? null, body); toast.success('Saved', res.message); onSaved(); }
    catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  const input = (f: CmField, a: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; 'aria-required'?: boolean; disabled?: boolean }) => {
    const v = vals[f.name];
    switch (f.kind) {
      case 'textarea': return <textarea {...a} rows={3} maxLength={f.max || undefined} className={AREA} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
      case 'number': return <Input {...a} type="number" inputMode="decimal" step={f.type === 'float' ? 'any' : 1} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
      case 'date': return <DatePicker id={a.id} value={String(v ?? '')} onValueChange={(x) => set(f.name, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />;
      case 'email': return <Input {...a} type="email" maxLength={f.max || undefined} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
      case 'mobile': return <Input {...a} type="tel" inputMode="numeric" maxLength={10} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value.replace(/\D/g, ''))} />;
      case 'select': case 'grade': case 'standard': case 'division': case 'term': case 'department':
        return <Select id={a.id} value={String(v ?? '')} onValueChange={(x) => { set(f.name, x); if (f.kind === 'grade' && stdF) set(stdF.name, ''); if ((f.kind === 'grade' || f.kind === 'standard' || f.kind === 'division') && studentF) set(studentF.name, ''); if (f.kind === 'department' && employeeF) set(employeeF.name, ''); }}
          placeholder={`Choose ${f.label.toLowerCase()}`} options={optionsFor(f)} />;
      case 'student': return <Combobox id={a.id} value={String(v ?? '')} onValueChange={(x) => set(f.name, x)} placeholder={stdV ? 'Choose a student' : 'Choose the class first'} disabled={!stdV && !record} options={optionsFor(f)} searchPlaceholder="Search students" emptyText={students.isLoading ? 'Loading' : 'No students found'} />;
      case 'employee': return <Combobox id={a.id} value={String(v ?? '')} onValueChange={(x) => set(f.name, x)} placeholder={depV ? 'Choose an employee' : 'Choose the department first'} disabled={!depV && !record} options={optionsFor(f)} searchPlaceholder="Search employees" emptyText={employees.isLoading ? 'Loading' : 'No employees found'} />;
      case 'radio': return (
        <div role="radiogroup" aria-label={f.label} className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1.5">
          {f.options.map((o) => <label key={o} className="inline-flex items-center gap-2 text-sm"><input type="radio" name={f.name} className="size-4 accent-primary" checked={v === o} onChange={() => set(f.name, o)} />{o}</label>)}
        </div>
      );
      case 'checkbox': return (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1.5">
          {f.options.map((o) => { const on = Array.isArray(v) && v.includes(o); return <label key={o} className="inline-flex items-center gap-2 text-sm"><Checkbox checked={on} onCheckedChange={(c) => set(f.name, c === true ? [...(Array.isArray(v) ? v : []), o] : (Array.isArray(v) ? v : []).filter((x) => x !== o))} />{o}</label>; })}
        </div>
      );
      default: return <Input {...a} maxLength={f.max || undefined} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
    }
  };

  return (
    <FormDialog open size="lg" title={`${record ? 'Edit' : 'Add'} ${page.name}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.filter((f) => f.kind !== 'file').map((f) => (
          <div key={f.name} className={f.kind === 'textarea' || f.kind === 'checkbox' || f.kind === 'radio' ? 'sm:col-span-2' : ''}>
            <Field label={f.label} required={f.required} error={errors[f.name]}>{(a) => input(f, a)}</Field>
          </div>
        ))}
      </div>
      {fields.filter((f) => f.kind === 'file').map((f) => {
        const p = picked[f.name];
        const stored = !!record && !blank(record.values[f.name]);
        return (
          <div key={f.name} className="mt-3">
            <Field label={f.label} error={errors[f.name]} helper="PDF, JPG or PNG, up to 4 MB.">
              {(a) => (
                <div className="space-y-2">
                  <input {...a} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (!FILE_TYPES.includes(file.type)) { setErrors((s) => ({ ...s, [f.name]: 'Only PDF, JPG or PNG files can be uploaded.' })); e.target.value = ''; return; }
                      if (file.size > MAX_FILE) { setErrors((s) => ({ ...s, [f.name]: 'The file is larger than 4 MB.' })); e.target.value = ''; return; }
                      setErrors((s) => { const n = { ...s }; delete n[f.name]; return n; });
                      try { setPicked((s) => ({ ...s, [f.name]: { name: file.name, content: '' } })); const content = await readBase64(file); setPicked((s) => ({ ...s, [f.name]: { name: file.name, content } })); }
                      catch (err) { toast.error('Not read', (err as Error).message); }
                    }} />
                  {p && p !== 'remove' && <p className="text-support text-text-secondary">New file: {p.name}{stored ? ' (replaces the stored file)' : ''}</p>}
                  {stored && p !== 'remove' && !p && record && <p className="flex items-center gap-2 text-support text-text-secondary">A file is stored. <FileLink moduleId={page.id} rid={record.id} column={f.name} /></p>}
                  {(stored || p) && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => setPicked((s) => { const n = { ...s }; if (p && p !== 'remove') delete n[f.name]; else n[f.name] = 'remove'; return n; })}>
                      <X className="size-3.5" />{p === 'remove' ? 'Keep the stored file' : p ? 'Clear the new file' : 'Remove the stored file'}
                    </Button>
                  )}
                  {p === 'remove' && <p className="text-support text-danger-fg">The stored file will be removed when you save.</p>}
                </div>
              )}
            </Field>
          </div>
        );
      })}
    </FormDialog>
  );
}
