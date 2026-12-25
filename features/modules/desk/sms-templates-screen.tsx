'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog, run } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteSmsTemplate, fetchSmsTemplates, saveSmsTemplate, type SmsTemplate, type SmsTemplateBody } from '@/services/desk';

const KEY = 'desk-sms-templates';
const BLANK: SmsTemplateBody = { template_name: '', template_id: '', sender_id: '', template_content: '', sort_order: 0, status: 'Y' };
const STATUS = [{ value: 'Y', label: 'Active' }, { value: 'N', label: 'Inactive' }];

const columns: ColumnDef<SmsTemplate>[] = [
  { accessorKey: 'sort_order', header: 'Order' },
  { accessorKey: 'template_name', header: 'Name' },
  { accessorKey: 'template_content', header: 'Message', cell: ({ row }) => <span className="block max-w-md whitespace-pre-wrap">{row.original.template_content}</span> },
  { accessorKey: 'template_id', header: 'Operator template id' },
  { accessorKey: 'sender_id', header: 'Sender id' },
  { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status === 'Y' ? 'Active' : 'Inactive'} /> },
];

export function SmsTemplatesScreen() {
  const { ready, institute_id } = useLive();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', KEY, institute_id], queryFn: fetchSmsTemplates, enabled: ready, retry: false });
  const [editing, setEditing] = React.useState<{ id: number | null; values: SmsTemplateBody } | null>(null);
  const [deleting, setDeleting] = React.useState<SmsTemplate | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" onClick={() => setEditing({ id: null, values: BLANK })}><Plus />Add template</Button>
      </div>
      <EnterpriseDataTable<SmsTemplate>
        columns={columns}
        data={q.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={!ready || q.isLoading}
        error={q.error ? (q.error as Error).message : null}
        onRetry={() => q.refetch()}
        rowActions={[
          { label: 'Edit', icon: <Pencil />, onClick: ({ id, ...values }) => setEditing({ id, values }) },
          { label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (row) => setDeleting(row) },
        ]}
        exportName="SMS templates"
        emptyTitle="No SMS templates yet"
        emptyDescription="Use Add template to create the first one."
      />
      {editing && <TemplateForm editing={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete open={!!deleting} noun="template" onClose={() => setDeleting(null)}
        onConfirm={async () => { if (deleting) await run(() => deleteSmsTemplate(deleting.id), qc, [KEY], 'Deleted'); }} />
    </div>
  );
}

function TemplateForm({ editing, onClose }: { editing: { id: number | null; values: SmsTemplateBody }; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = React.useState(editing.values);
  const [saving, setSaving] = React.useState(false);
  const set = <K extends keyof SmsTemplateBody>(key: K, value: SmsTemplateBody[K]) => setV((s) => ({ ...s, [key]: value }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await run(() => saveSmsTemplate(editing.id, v), qc, [KEY], 'Saved');
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <FormDialog open title={editing.id ? 'Edit SMS template' : 'Add SMS template'} size="md" saving={saving} onClose={onClose} onSubmit={submit}>
      <Field label="Template name" required>{(a) => <Input {...a} value={v.template_name} maxLength={50} required onChange={(e) => set('template_name', e.target.value)} />}</Field>
      <Field label="Message" required>{(a) => <Textarea {...a} value={v.template_content} rows={4} required onChange={(e) => set('template_content', e.target.value)} />}</Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Operator template id">{(a) => <Input {...a} value={v.template_id} inputMode="numeric" maxLength={18} onChange={(e) => set('template_id', e.target.value)} />}</Field>
        <Field label="Sender id">{(a) => <Input {...a} value={v.sender_id} maxLength={10} onChange={(e) => set('sender_id', e.target.value)} />}</Field>
        <Field label="Sort order" required>{(a) => <Input {...a} type="number" min={0} value={String(v.sort_order)} required onChange={(e) => set('sort_order', Number(e.target.value))} />}</Field>
        <Field label="Status">{(a) => <Select {...a} value={v.status} options={STATUS} onValueChange={(x) => set('status', x as 'Y' | 'N')} />}</Field>
      </div>
    </FormDialog>
  );
}
