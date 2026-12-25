'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import {
  deleteCompliance, deleteDepartment, fetchCompliance, fetchDepartments, fetchDepartmentStaff, fetchInstituteDetails, saveCompliance, saveDepartment, saveInstituteDetails,
  type ComplianceData, type ComplianceRow, type Department, type ImportFile, type InstituteDetails,
} from '@/services/pbas-hr';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { fieldErrors, readBase64 } from './common';

/** HRMS > Institute Detail: fact sheet, departments and the compliance library. */
export function InstituteDetailScreen() {
  return (
    <Tabs defaultValue="details">
      <div className="max-w-full overflow-x-auto"><TabsList aria-label="Institute detail sections">
        <TabsTrigger value="details">Institute details</TabsTrigger><TabsTrigger value="departments">Departments</TabsTrigger><TabsTrigger value="compliance">Compliance library</TabsTrigger>
      </TabsList></div>
      <TabsContent value="details"><Details /></TabsContent>
      <TabsContent value="departments"><Departments /></TabsContent>
      <TabsContent value="compliance"><Compliance /></TabsContent>
    </Tabs>
  );
}

function Details() {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'pbas-institute', institute_id], queryFn: fetchInstituteDetails, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return <DetailsForm key={`${institute_id}-${q.dataUpdatedAt}`} data={q.data} />;
}

function DetailsForm({ data }: { data: InstituteDetails }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(data.fields.map((f) => [f.key, f.value])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErrors({});
    try { toast.success('Saved', (await saveInstituteDetails(v)).message); qc.invalidateQueries({ queryKey: ['live', 'pbas-institute'] }); } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 text-section text-navy">{data.college_name}</h2>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.fields.map((f) => <Field key={f.key} label={f.label} error={errors[f.key]}>{(a) => <Input {...a} maxLength={f.key.endsWith('_name') ? 250 : 50} value={v[f.key] ?? ''} onChange={(e) => setV((s) => ({ ...s, [f.key]: e.target.value }))} />}</Field>)}
        </div>
        <div className="flex justify-end border-t border-border pt-3"><Button type="submit" loading={saving}>Save details</Button></div>
      </form>
    </Card>
  );
}

function usePaged<T>(rows: T[]) {
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  return {
    shown: rows.slice((current - 1) * size, current * size),
    reset: () => setPage(1),
    pager: rows.length > 25 ? <Pagination page={current - 1} pageCount={pages} pageSize={size} total={rows.length} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} /> : null,
  };
}

function Departments() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<Department | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Department | null>(null);
  const [staffOf, setStaffOf] = React.useState<Department | null>(null);
  const q = useQuery({ queryKey: ['live', 'pbas-departments', institute_id], queryFn: fetchDepartments, enabled: ready, staleTime: 0, retry: false });
  const term = search.trim().toLowerCase();
  const all = q.data ?? [];
  const found = term ? all.filter((d) => `${d.name} ${d.parent ?? ''}`.toLowerCase().includes(term)) : all;
  const paged = usePaged(found);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'pbas-departments'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-72 max-w-full"><SearchInput aria-label="Search departments" placeholder="Search department" value={search} onChange={(e) => { setSearch(e.target.value); paged.reset(); }} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add department</Button>
      </div>
      {found.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : 'No departments yet'} description={term ? 'Try a different name.' : 'Add the departments staff belong to.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[44rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Department</th><th className={TH}>Main department</th><th className={TH}>PF / PT</th><th className={`${TH} text-right`}>Staff</th><th className={`${TH} w-32 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {paged.shown.map((d) => (
                  <tr key={d.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{d.name}</span>{d.aims && <span className="block max-w-md truncate text-support text-text-secondary">{d.aims}</span>}</td>
                    <td className={TD}>{d.parent ?? '-'}</td>
                    <td className={TD}><Badge variant={d.calculate_pf_pt ? 'success' : 'neutral'}>{d.calculate_pf_pt ? 'Calculated' : 'Not calculated'}</Badge></td>
                    <td className={`${TD} text-right`}>{d.staff}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Staff of ${d.name}`} onClick={() => setStaffOf(d)}><Users className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Edit ${d.name}`} onClick={() => setEditing(d)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${d.name}`} onClick={() => setRemoving(d)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {paged.pager}
        </Card>
      )}
      {editing && <DepartmentDialog row={editing === 'new' ? null : editing} all={all} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      {staffOf && <StaffDialog department={staffOf} onClose={() => setStaffOf(null)} />}
      <ConfirmDelete open={!!removing} noun="department" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Department deleted', (await deleteDepartment(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function DepartmentDialog({ row, all, onClose, onSaved }: { row: Department | null; all: Department[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ name: row?.name ?? '', parent_id: row?.parent_id ? String(row.parent_id) : '0', aims: row?.aims ?? '', pf: row?.calculate_pf_pt ?? true });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const mains = all.filter((d) => !d.parent_id && d.id !== row?.id);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) { setErrors({ name: 'Department name is required.' }); return; }
    setSaving(true); setErrors({});
    try { toast.success('Saved', (await saveDepartment(row?.id ?? null, { name: v.name.trim(), parent_id: Number(v.parent_id), aims: v.aims.trim(), calculate_pf_pt: v.pf })).message); onSaved(); } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={row ? 'Edit department' : 'Add department'} onClose={onClose} onSubmit={submit} saving={saving}>
      <Field label="Department name" required error={errors.name}>{(a) => <Input {...a} maxLength={190} value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} />}</Field>
      <Field label="Under main department" error={errors.parent_id}>{(a) => <Select {...a} value={v.parent_id} options={[{ value: '0', label: 'None (this is a main department)' }, ...mains.map((d) => ({ value: String(d.id), label: d.name }))]} onValueChange={(x) => setV((s) => ({ ...s, parent_id: x }))} />}</Field>
      <Field label="Aims and objectives" error={errors.aims}>{(a) => <Textarea {...a} rows={4} maxLength={5000} value={v.aims} onChange={(e) => setV((s) => ({ ...s, aims: e.target.value }))} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.pf} onCheckedChange={(x) => setV((s) => ({ ...s, pf: x === true }))} />Calculate PF and PT for staff of this department</label>
    </FormDialog>
  );
}

function StaffDialog({ department, onClose }: { department: Department; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'pbas-department-staff', department.id], queryFn: () => fetchDepartmentStaff(department.id), staleTime: 0, retry: false });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md" title={`Staff: ${department.name}`} description="A staff member's department is changed in their user record.">
        {q.isLoading ? <Loading /> : q.error || !q.data ? <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />
          : q.data.length === 0 ? <p className="text-sm text-text-secondary">Nobody is assigned to this department.</p> : (
            <ul className="divide-y divide-border rounded-control border border-border text-sm">
              {q.data.map((s) => <li key={s.id} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span className="font-medium">{s.name}{s.employee_no ? ` (${s.employee_no})` : ''}</span><span className="text-text-secondary">{s.role ?? ''}</span></li>)}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  );
}

function Compliance() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const [editing, setEditing] = React.useState<ComplianceRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<ComplianceRow | null>(null);
  const q = useQuery({ queryKey: ['live', 'pbas-compliance', institute_id], queryFn: fetchCompliance, enabled: ready, staleTime: 0, retry: false });
  const term = search.trim().toLowerCase();
  const found = (q.data?.rows ?? []).filter((r) => !term || `${r.name} ${r.standard_name ?? ''} ${r.assigned_name ?? ''}`.toLowerCase().includes(term));
  const paged = usePaged(found);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'pbas-compliance'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-72 max-w-full"><SearchInput aria-label="Search compliance entries" placeholder="Search name, standard or person" value={search} onChange={(e) => { setSearch(e.target.value); paged.reset(); }} onClear={() => setSearch('')} /></div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add compliance</Button>
      </div>
      {found.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : 'No compliance entries yet'} description={term ? 'Try a different search.' : 'Add the documents and dates the institute has to keep.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[48rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Name</th><th className={TH}>Standard</th><th className={TH}>Assigned to</th><th className={TH}>Due date</th><th className={TH}>Attachment</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {paged.shown.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{r.name}</span>{r.description && <span className="block max-w-xs truncate text-support text-text-secondary">{r.description}</span>}</td>
                    <td className={TD}>{r.standard_name || '-'}</td><td className={TD}>{r.assigned_name ?? '-'}</td><td className={TD}>{day(r.duedate)}</td>
                    <td className={TD}>{r.attachment_url ? <a className="inline-flex items-center gap-1 text-primary hover:underline" href={r.attachment_url} target="_blank" rel="noopener noreferrer">Open<ExternalLink className="size-3.5" aria-hidden /></a> : '-'}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {paged.pager}
        </Card>
      )}
      {editing && <ComplianceDialog row={editing === 'new' ? null : editing} staff={q.data.staff} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="compliance entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Entry deleted', (await deleteCompliance(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function ComplianceDialog({ row, staff, onClose, onSaved }: { row: ComplianceRow | null; staff: ComplianceData['staff']; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ name: row?.name ?? '', description: row?.description ?? '', standard_name: row?.standard_name ?? '', assigned_to: row?.assigned_to ? String(row.assigned_to) : '', duedate: row?.duedate?.slice(0, 10) ?? '' });
  const [file, setFile] = React.useState<ImportFile | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const pick = async (f?: File) => {
    setFile(null); setErrors(({ file: _old, ...rest }) => rest);
    if (!f) return;
    if (f.size > 5 * 1048576) { setErrors((s) => ({ ...s, file: 'The file is larger than 5 MB.' })); return; }
    try { setFile({ file_name: f.name, content: await readBase64(f) }); } catch (err) { setErrors((s) => ({ ...s, file: (err as Error).message })); }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.name.trim()) bad.name = 'Name is required.';
    if (!v.assigned_to) bad.assigned_to = 'Choose who it is assigned to.';
    if (!v.duedate) bad.duedate = 'Choose the due date.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveCompliance(row?.id ?? null, { ...v, name: v.name.trim(), assigned_to: Number(v.assigned_to), ...(file ? { file } : {}) })).message); onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Edit compliance' : 'Add compliance'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" required error={errors.name}>{(a) => <Input {...a} maxLength={255} value={v.name} onChange={(e) => set('name', e.target.value)} />}</Field>
        <Field label="Standard" error={errors.standard_name}>{(a) => <Input {...a} maxLength={255} value={v.standard_name} onChange={(e) => set('standard_name', e.target.value)} />}</Field>
        <Field label="Assigned to" required error={errors.assigned_to}>{(a) => <Select {...a} value={v.assigned_to} placeholder="Choose person" options={staff.map((s) => ({ value: String(s.id), label: s.name }))} onValueChange={(x) => set('assigned_to', x)} />}</Field>
        <Field label="Due date" required error={errors.duedate}>{(a) => <DatePicker id={a.id} value={v.duedate} onValueChange={(x) => set('duedate', x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
        <div className="sm:col-span-2"><Field label="Description" error={errors.description}>{(a) => <Textarea {...a} rows={3} maxLength={2000} value={v.description} onChange={(e) => set('description', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Attachment" error={errors.file} helper={`PDF, JPG, PNG, DOCX or XLSX, up to 5 MB.${row?.attachment ? ' Choosing a file replaces the stored one.' : ''}`}>{(a) => <input {...a} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" className="block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground" onChange={(e) => pick(e.target.files?.[0])} />}</Field></div>
      </div>
    </FormDialog>
  );
}
