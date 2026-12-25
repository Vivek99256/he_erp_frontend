'use client';
import * as React from 'react';
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormDialog } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { post, put, record, remove, rows, view, type CrudMeta, type Row } from '@/services/placement';
import { toast } from '@/stores/toast-store';
import { bodyFrom, columnsFrom, Fields, Gate, Toolbar, useAct, usePlacementQuery, useValues, valuesFrom } from './common';

export type CrudKind = 'masters' | 'seasons' | 'templates' | 'coordinators' | 'policies' | 'eligibility-templates' | 'announcements' | 'outcomes';

/** The simple placement records. The server says what the columns and fields are, so one screen serves them all. */
export function CrudScreen({ kind }: { kind: CrudKind }) {
  const [type, setType] = React.useState('industry');
  const params: Record<string, string> = kind === 'masters' ? { type } : {};
  const meta = usePlacementQuery(['crud', kind, params.type ?? ''], () => view<CrudMeta>(kind, params));

  return (
    <div className="space-y-4">
      <Gate q={meta}>
        {(res) => (
          <>
            {res.data.tabs && (
              <Tabs value={type} onValueChange={setType}>
                <TabsList className="h-auto max-w-full flex-wrap">{Object.entries(res.data.tabs).map(([k, label]) => <TabsTrigger key={k} value={k}>{label}</TabsTrigger>)}</TabsList>
              </Tabs>
            )}
            <CrudList key={type} kind={kind} meta={res.data} params={params} canApprove={kind === 'policies' && res.can.approve} />
          </>
        )}
      </Gate>
    </div>
  );
}

function CrudList({ kind, meta, params, canApprove }: { kind: CrudKind; meta: CrudMeta; params: Record<string, string>; canApprove: boolean }) {
  const list = usePlacementQuery(['crud-rows', kind, params.type ?? ''], () => rows(`${kind}/data`, params));
  const [editing, setEditing] = React.useState<{ id: number | null; record: object } | null>(null);
  const [deleting, setDeleting] = React.useState<Row | null>(null);
  const act = useAct();

  // the list shows readable values, so the form is filled from the record itself
  const edit = async (row: Row) => {
    try { setEditing({ id: row.id, record: await record<object>(`${kind}/${row.id}/edit`, params) }); } catch (err) { toast.error('Not opened', (err as Error).message); }
  };

  const actions = [
    ...(meta.canWrite ? [{ label: 'Edit', icon: <Pencil />, onClick: edit }] : []),
    ...(canApprove ? [{ label: 'Approve', icon: <CheckCircle2 />, onClick: (row: Row) => { void act.run(() => post(`policies/${row.id}/approve`), 'Policy approved'); } }] : []),
    ...(meta.canDelete ? [{ label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (row: Row) => setDeleting(row) }] : []),
  ];

  return (
    <>
      {meta.canWrite && <Toolbar><Button onClick={() => setEditing({ id: null, record: {} })}><Plus />Add</Button></Toolbar>}
      <EnterpriseDataTable<Row>
        columns={columnsFrom<Row>(meta.columns)}
        data={list.data?.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={list.busy}
        error={list.error ? (list.error as Error).message : null}
        onRetry={() => list.refetch()}
        rowActions={actions}
        exportName={meta.title}
        emptyTitle={`No ${meta.title.toLowerCase()} yet`}
        emptyDescription={meta.canWrite ? 'Use Add to create the first one.' : 'Nothing has been added.'}
      />
      {editing && <CrudForm kind={kind} meta={meta} params={params} editing={editing} onClose={() => setEditing(null)} />}
      <ConfirmDelete open={!!deleting} noun="record" onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) await act.run(() => remove(`${kind}/${deleting.id}`, params), 'Deleted'); }} />
    </>
  );
}

function CrudForm({ kind, meta, params, editing, onClose }: { kind: CrudKind; meta: CrudMeta; params: Record<string, string>; editing: { id: number | null; record: object }; onClose: () => void }) {
  // a new record starts as Active and first in order; the column does not accept a blank order
  const form = useValues(valuesFrom(meta.fields, editing.id ? editing.record : { status: meta.fields.find((f) => f.name === 'status')?.options?.[0]?.value, sort_order: 0 }));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(meta.fields, form.values);
    if (body.sort_order === '') body.sort_order = 0;
    if (await act.run(() => (editing.id ? put(`${kind}/${editing.id}`, body, params) : post(kind, body, params)))) onClose();
  };
  return (
    <FormDialog open title={`${editing.id ? 'Edit' : 'Add'} · ${meta.title}`} size={meta.fields.length > 3 ? 'lg' : 'sm'} saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={meta.fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}
