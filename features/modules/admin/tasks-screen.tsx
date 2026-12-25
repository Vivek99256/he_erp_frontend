'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MultiSelect, Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { DOC_TYPES, OpenFile, UploadField, today, uploadOf, useDebounced, type Pending } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteTask, fetchStaff, fetchTasks, saveTask, type StaffList, type TaskBody, type TaskRow } from '@/services/admin-desk';
import { toast } from '@/stores/toast-store';
import { ALL, saveFailed, StatusBadge, TEXTAREA, type Errors } from './common';

export function useStaff() {
  const { ready, institute_id } = useLive();
  return useQuery({ queryKey: ['live', 'admin-staff', institute_id], queryFn: fetchStaff, enabled: ready, retry: false });
}

/** Tasks: work given to staff, their reply and the approval. */
export function TasksScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const staff = useStaff();
  const [search, setSearch] = React.useState('');
  const q_ = useDebounced(search);
  const [status, setStatus] = React.useState(ALL);
  const [whom, setWhom] = React.useState(ALL);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<TaskRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<TaskRow | null>(null);
  React.useEffect(() => { setPage(1); }, [q_, status, whom, from, to, institute_id, syear]);

  const q = useQuery({
    queryKey: ['live', 'admin-tasks', institute_id, syear, q_, status, whom, from, to, page, size],
    queryFn: () => fetchTasks({ q: q_ || undefined, status: status === ALL ? undefined : status, whom: whom === ALL ? undefined : whom, from: from || undefined, to: to || undefined, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'admin-tasks'] });
  const filtered = !!(q_ || status !== ALL || whom !== ALL || from || to);
  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56"><SearchInput aria-label="Search tasks" placeholder="Search title or details" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-36"><Select aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'Any status' }, { value: 'PENDING', label: 'Pending' }, { value: 'COMPLETE', label: 'Complete' }]} /></div>
          <div className="w-44"><Select aria-label="Whose tasks" value={whom} onValueChange={setWhom} options={[{ value: ALL, label: 'All my tasks' }, { value: 'to_me', label: 'Given to me' }, { value: 'by_me', label: 'Given by me' }]} /></div>
          <div className="w-40"><DatePicker aria-label="From date" placeholder="From date" value={from} onValueChange={setFrom} /></div>
          <div className="w-40"><DatePicker aria-label="To date" placeholder="To date" value={to} min={from || undefined} onValueChange={setTo} /></div>
          {filtered && <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setStatus(ALL); setWhom(ALL); setFrom(''); setTo(''); }}>Clear</Button>}
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add task</Button>
      </div>

      {!ready || q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : (
        <>
          <p className="text-sm text-text-secondary">{q.data!.meta.total} {q.data!.meta.total === 1 ? 'task' : 'tasks'}, {q.data!.meta.completed} complete.</p>
          {rows.length === 0 ? <Card><EmptyState title={filtered ? 'Nothing matches' : 'No tasks yet'} description={filtered ? 'Try other filters.' : 'Add a task to give work to a staff member.'} /></Card> : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[62rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Task</th><th className={TH}>Given by</th><th className={TH}>Given to</th><th className={TH}>Status</th><th className={TH}>Reply</th><th className={TH}>File</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => (
                      <tr key={r.id} className="align-top hover:bg-background/60">
                        <td className={`${TD} whitespace-nowrap`}>{r.date ? day(r.date) : '-'}</td>
                        <td className={TD}><p className="font-medium">{r.title}</p><p className="max-w-md whitespace-pre-line break-words text-support text-text-secondary">{r.description}</p></td>
                        <td className={TD}>{r.by_name || '-'}</td>
                        <td className={TD}>{r.to_name || '-'}</td>
                        <td className={TD}><StatusBadge status={r.status} />{r.approved_by && <p className="mt-1 text-support text-text-secondary">Approved by {r.approved_by}{r.approved_on ? `, ${day(r.approved_on)}` : ''}</p>}</td>
                        <td className={`${TD} max-w-xs whitespace-pre-line break-words`}>{r.reply || '-'}</td>
                        <td className={TD}>{r.has_file ? <OpenFile path={`admin-tools/tasks/${r.id}/file`} type={r.file_type} /> : '-'}</td>
                        <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                          {(r.can_manage || r.can_reply) && <Button size="sm" variant="ghost" aria-label={r.can_manage ? 'Edit task' : 'Reply to task'} onClick={() => setEditing(r)}><Pencil className="size-3.5" />{!r.can_manage && 'Reply'}</Button>}
                          {r.can_manage && <Button size="sm" variant="ghost" aria-label="Delete task" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page - 1} pageCount={q.data!.meta.last_page} pageSize={size} total={q.data!.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
            </Card>
          )}
        </>
      )}

      {editing && <TaskDialog row={editing === 'new' ? null : editing} staff={staff.data} staffError={staff.error as Error | null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="task" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Task deleted', (await deleteTask(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function TaskDialog({ row, staff, staffError, onClose, onSaved }: { row: TaskRow | null; staff?: StaffList; staffError: Error | null; onClose: () => void; onSaved: () => void }) {
  const manage = !row || row.can_manage;
  const [title, setTitle] = React.useState(row?.title ?? '');
  const [description, setDescription] = React.useState(row?.description ?? '');
  const [date, setDate] = React.useState(row?.date ?? today());
  const [many, setMany] = React.useState<string[]>([]);
  const [one, setOne] = React.useState(row ? String(row.to_id) : '');
  const [status, setStatus] = React.useState<string>(row?.status ?? 'PENDING');
  const [reply, setReply] = React.useState(row?.reply ?? '');
  const [file, setFile] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);
  const options = (staff?.staff ?? []).map((s) => ({ value: String(s.id), label: s.role ? `${s.name} (${s.role})` : s.name }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    if (manage) {
      if (!title.trim()) bad.title = 'Title is required.';
      if (!description.trim()) bad.description = 'Description is required.';
      if (!date) bad.date = 'Date is required.';
      if (row ? !one : !many.length) bad.to = 'Choose who does it.';
    }
    if (file && file !== 'remove' && !file.content) bad.file = 'The file is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    const body: TaskBody = { ...uploadOf(file) };
    if (manage) Object.assign(body, { title: title.trim(), description: description.trim(), date, to: row ? Number(one) : many.map(Number) });
    if (row) Object.assign(body, { status, reply: reply.trim() });
    setSaving(true);
    try { toast.success('Saved', (await saveTask(row?.id ?? null, body)).message); onSaved(); } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="md" title={!row ? 'Add task' : manage ? 'Edit task' : 'Reply to task'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {manage ? (
          <>
            <div className="sm:col-span-2"><Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field></div>
            <div className="sm:col-span-2"><Field label="Description" required error={errors.description}>{(a) => <textarea {...a} rows={3} maxLength={2000} className={TEXTAREA} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field></div>
            <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />}</Field>
            <Field label="Given to" required error={errors.to ?? staffError?.message} helper={!row ? 'Each person gets their own copy of the task.' : undefined}>
              {(a) => (row
                ? <Combobox {...a} value={one} onValueChange={setOne} options={options} placeholder="Choose staff member" />
                : <MultiSelect {...a} value={many} onValueChange={setMany} options={options} placeholder="Choose staff" />)}
            </Field>
          </>
        ) : (
          <div className="rounded-control border border-border p-3 sm:col-span-2">
            <p className="font-medium">{row!.title}</p>
            <p className="whitespace-pre-line text-sm text-text-secondary">{row!.description}</p>
            <p className="mt-1 text-support text-text-secondary">From {row!.by_name ?? '-'}{row!.date ? `, ${day(row!.date)}` : ''}</p>
          </div>
        )}
        {row && (
          <>
            <Field label="Status" error={errors.status}>{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: 'PENDING', label: 'Pending' }, { value: 'COMPLETE', label: 'Complete' }]} />}</Field>
            <div className="sm:col-span-2"><Field label="Reply" error={errors.reply}>{(a) => <textarea {...a} rows={2} maxLength={2000} className={TEXTAREA} value={reply} onChange={(e) => setReply(e.target.value)} />}</Field></div>
          </>
        )}
        <div className="sm:col-span-2">
          <UploadField helper="PDF, JPG or PNG, up to 4 MB." types={DOC_TYPES} maxBytes={4 * 1048576} stored={!!row?.has_file} value={file} onChange={setFile} error={errors.file}
            onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.file = m; else delete n.file; return n; })}
            storedOpen={row ? <OpenFile path={`admin-tools/tasks/${row.id}/file`} type={row.file_type} label="View file" /> : undefined} />
        </div>
      </div>
    </FormDialog>
  );
}
