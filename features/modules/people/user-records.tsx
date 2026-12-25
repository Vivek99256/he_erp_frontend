'use client';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { DOC_TYPES, UploadField, type Pending } from '@/features/office/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { addUserDocument, deleteUserDocument, deleteUserRecord, saveUserRecord, type RecordField, type RecordRow, type RecordType, type UserDetail } from '@/services/people-users';
import { toast } from '@/stores/toast-store';
import { fieldErrors } from './common';

const blank = (v: unknown) => v === null || v === undefined || v === '' || String(v).startsWith('0000');

function shown(f: RecordField, v: unknown) {
  if (blank(v)) return '-';
  if (f.type === 'date') return day(String(v));
  return f.options?.find((o) => o.value === String(v))?.label ?? String(v);
}

/** One kind of detail record (education, experience ...): the table and its form are built from the server's field list. */
export function RecordPanel({ userId, type, rows, editable }: { userId: number; type: RecordType; rows: RecordRow[]; editable: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = React.useState<RecordRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<RecordRow | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'people-user', userId] });
  const noun = type.label.toLowerCase();
  const columns = type.fields.slice(0, 6);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{editable ? `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}` : 'Kept by the office; you can look but not change.'}</p>
        {editable && <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add</Button>}
      </div>
      <Card className="overflow-hidden">
        {rows.length === 0 ? <EmptyState title={`No ${noun} yet`} /> : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[46rem]`}>
              <thead className={HEAD}><tr>{columns.map((f) => <th key={f.name} className={TH}>{f.label}</th>)}{editable && <th className={`${TH} w-24 text-right`}>Actions</th>}</tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    {columns.map((f) => <td key={f.name} className={TD}>{shown(f, r[f.name])}</td>)}
                    {editable && <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Edit entry" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete entry" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                    </span></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <RecordDialog userId={userId} type={type} row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Entry deleted', (await deleteUserRecord(userId, type.key, removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function RecordDialog({ userId, type, row, onClose, onSaved }: { userId: number; type: RecordType; row: RecordRow | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(type.fields.map((f) => [f.name, blank(row?.[f.name]) ? '' : f.type === 'date' ? String(row?.[f.name]).slice(0, 10) : String(row?.[f.name])])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: string, x: string) => setV((s) => ({ ...s, [k]: x }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSaving(true);
    try {
      toast.success('Saved', (await saveUserRecord(userId, type.key, row?.id ?? null, v)).message);
      onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={`${row ? 'Edit' : 'Add'} ${type.label.toLowerCase()}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {type.fields.map((f) => (
          <Field key={f.name} label={f.label} error={errors[f.name]}>
            {(a) => f.type === 'select' ? (
              <Select {...a} value={v[f.name]} placeholder="Choose" options={f.options ?? []} onValueChange={(x) => set(f.name, x)} />
            ) : f.type === 'date' ? (
              <DatePicker id={a.id} value={v[f.name]} onValueChange={(x) => set(f.name, x)} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} />
            ) : (
              <Input {...a} inputMode={f.type === 'text' ? undefined : 'decimal'} value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />
            )}
          </Field>
        ))}
      </div>
    </FormDialog>
  );
}

export function DocumentsPanel({ user, types }: { user: UserDetail; types: { id: number; name: string }[] }) {
  const qc = useQueryClient();
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<number | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'people-user', user.id] });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{types.length === 0 ? 'Add staff document types first; none are set up.' : 'PDF, JPG or PNG, up to 4 MB.'}</p>
        <Button onClick={() => setAdding(true)} disabled={types.length === 0}><Plus className="size-3.5" />Add document</Button>
      </div>
      <Card className="overflow-hidden">
        {user.documents.length === 0 ? <EmptyState title="No documents yet" /> : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[36rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Title</th><th className={TH}>Type</th><th className={TH}>Uploaded</th><th className={TH}>File</th><th className={`${TH} w-20 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {user.documents.map((d) => (
                  <tr key={d.id}>
                    <td className={`${TD} font-medium`}>{d.title}</td><td className={TD}>{d.type ?? '-'}</td><td className={TD}>{day(d.date)}</td>
                    <td className={TD}>{d.url ? <a className="inline-flex items-center gap-1.5 text-primary hover:underline" href={d.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open</a> : '-'}</td>
                    <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label="Delete document" onClick={() => setRemoving(d.id)}><Trash2 className="size-3.5 text-danger-fg" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {adding && <DocumentDialog userId={user.id} types={types} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} />}
      <ConfirmDelete open={removing !== null} noun="document" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (removing === null) return;
        try { toast.success('Document deleted', (await deleteUserDocument(user.id, removing)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function DocumentDialog({ userId, types, onClose, onSaved }: { userId: number; types: { id: number; name: string }[]; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [file, setFile] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!type) bad.document_type_id = 'Choose the document type.';
    if (!title.trim()) bad.document_title = 'Title is required.';
    if (!file || file === 'remove' || !file.content) bad.file = 'Choose a file.';
    setErrors(bad);
    if (Object.keys(bad).length || !file || file === 'remove') return;
    setSaving(true);
    try {
      toast.success('Saved', (await addUserDocument(userId, { document_type_id: Number(type), document_title: title.trim(), file: { file_name: file.name, content: file.content } })).message);
      onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title="Add document" onClose={onClose} onSubmit={submit} saving={saving}>
      <Field label="Document type" required error={errors.document_type_id}>{(a) => <Select {...a} value={type} placeholder="Choose" options={types.map((t) => ({ value: String(t.id), label: t.name }))} onValueChange={setType} />}</Field>
      <Field label="Title" required error={errors.document_title}>{(a) => <Input {...a} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <UploadField label="File" helper="PDF, JPG or PNG, up to 4 MB." types={DOC_TYPES} maxBytes={4 * 1048576} stored={false} value={file} onChange={setFile} error={errors.file} onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.file = m; else delete n.file; return n; })} />
    </FormDialog>
  );
}
