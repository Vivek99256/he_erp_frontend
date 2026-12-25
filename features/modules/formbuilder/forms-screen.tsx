'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { EnterpriseDataTable, type RowAction } from '@/components/tables/enterprise-data-table';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/states';
import { run } from '@/features/exam/common';
import { Loading } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteForm, fetchForm, fetchForms, type FormSummary } from '@/services/formbuilder';
import { FormDesigner } from './form-designer';
import { FormPreview } from './form-preview';

const columns: ColumnDef<FormSummary>[] = [
  { accessorKey: 'name', header: 'Form name' },
  { accessorKey: 'fields', header: 'Fields' },
  { accessorKey: 'answers', header: 'Saved answers' },
];

export function FormsScreen() {
  const { ready, institute_id } = useLive();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'formbuilder-forms', institute_id], queryFn: fetchForms, enabled: ready, retry: false });
  /** null: the list. { id: null }: a new form. */
  const [editing, setEditing] = React.useState<{ id: number | null } | null>(null);
  const [previewing, setPreviewing] = React.useState<FormSummary | null>(null);
  const [deleting, setDeleting] = React.useState<FormSummary | null>(null);

  // another institute chosen in the header: the open form belongs to the previous one
  React.useEffect(() => { setEditing(null); setPreviewing(null); setDeleting(null); }, [institute_id]);

  if (editing) {
    return editing.id === null
      ? <FormDesigner form={null} onClose={() => setEditing(null)} />
      : <EditForm id={editing.id} onClose={() => setEditing(null)} />;
  }

  const meta = q.data?.meta;
  const actions: RowAction<FormSummary>[] = [{ label: 'Preview', icon: <Eye />, onClick: (row) => setPreviewing(row) }];
  if (meta?.can.edit) actions.push({ label: 'Edit', icon: <Pencil />, onClick: (row) => setEditing({ id: row.id }) });
  if (meta?.can.delete) actions.push({ label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (row) => setDeleting(row) });

  return (
    <div className="space-y-4">
      {meta && !meta.ready && <Alert variant="warning" title="Form Builder is not switched on yet">{meta.message}</Alert>}
      {meta?.ready && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-text-secondary">
            {institute_id === 'all' ? 'Choose one institute to add or change forms.' : 'Forms of this institute. Old forms with no owner institute are not shown here.'}
          </p>
          {meta.can.add && <Button type="button" onClick={() => setEditing({ id: null })}><Plus />New form</Button>}
        </div>
      )}
      <EnterpriseDataTable<FormSummary>
        columns={columns}
        data={q.data?.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={!ready || q.isLoading}
        error={q.error ? (q.error as Error).message : null}
        onRetry={() => q.refetch()}
        rowActions={actions}
        exportName="Forms"
        emptyTitle={meta && !meta.ready ? 'No forms to show' : 'No forms yet'}
        emptyDescription={meta && !meta.ready ? 'Forms appear here once each one has an owner institute.' : meta?.can.add ? 'Use New form to build the first one.' : 'This institute has not built any form.'}
      />
      {previewing && <PreviewDialog form={previewing} onClose={() => setPreviewing(null)} />}
      <ConfirmDelete open={!!deleting} noun="form" onClose={() => setDeleting(null)}
        onConfirm={async () => { if (deleting) await run(() => deleteForm(deleting.id), qc, ['formbuilder-forms'], 'Deleted'); }} />
    </div>
  );
}

/** Loads the stored form first, so the designer starts from what is saved now. */
function EditForm({ id, onClose }: { id: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'formbuilder-form', id], queryFn: () => fetchForm(id), retry: false, gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false });
  if (q.error || !q.data) {
    return (
      <div className="space-y-4">
        <Button type="button" variant="ghost" onClick={onClose}><ArrowLeft />All forms</Button>
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Loading />}
      </div>
    );
  }
  return <FormDesigner form={q.data} onClose={onClose} />;
}

function PreviewDialog({ form, onClose }: { form: FormSummary; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'formbuilder-form', form.id, 'preview'], queryFn: () => fetchForm(form.id), retry: false });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={form.name} description="Preview" size="md">
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : <FormPreview fields={q.data.fields} />}
      </DialogContent>
    </Dialog>
  );
}
