'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Trash2 } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog, Header, run } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import {
  deleteLbMaster, fetchLbMasters, ICON_OPTIONS, iconLabel, MODULE_OPTIONS, moduleLabel, PER_VALUE_MODULES, saveLbMaster,
  type LbMasterInput, type LbMasterRow,
} from '@/services/lms-leaderboard';

const EMPTY: LbMasterInput = { gradeId: '', standardId: '', moduleName: '', perValue: '', description: '', points: '', icon: '', showHide: true };
const KEYS = ['lms-leader-rules', 'lms-lb-summary', 'lms-lb-filters', 'lms-lb-rankings'];

export function LeaderboardMasterScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'lms-leader-rules', institute_id, syear, term_id], queryFn: fetchLbMasters, enabled: ready });
  const [editing, setEditing] = React.useState<LbMasterRow | 'new' | null>(null);
  const [form, setForm] = React.useState<LbMasterInput>(EMPTY);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<LbMasterRow | null>(null);

  // Semesters of the term chosen in the header, plus the one of the rule being edited.
  const classes = React.useMemo(() => (q.data?.meta.classes ?? []).filter((c) => c.in_term || String(c.id) === form.standardId), [q.data, form.standardId]);
  const sections = React.useMemo(() => Array.from(new Map(classes.map((c) => [c.grade_id, c.grade_name]))), [classes]);
  const semesters = classes.filter((c) => String(c.grade_id) === form.gradeId);
  const needsPercentage = PER_VALUE_MODULES.includes(form.moduleName);
  const patch = (values: Partial<LbMasterInput>) => setForm((s) => ({ ...s, ...values }));

  const open = (row: LbMasterRow | 'new') => {
    setForm(row === 'new' ? EMPTY : {
      gradeId: String(row.grade_id ?? ''), standardId: String(row.standard_id ?? ''), moduleName: row.module_name,
      perValue: row.per_value ? String(row.per_value) : '', description: row.description, points: String(row.points),
      icon: row.icon, showHide: row.status === 1,
    });
    setEditing(row);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await run(async () => ({ message: await saveLbMaster(form, editing && editing !== 'new' ? editing.id : undefined) }), qc, KEYS, 'Saved');
    setSaving(false);
    if (ok) setEditing(null);
  };

  const columns = React.useMemo<ColumnDef<LbMasterRow, any>[]>(() => [
    { id: 'section', header: 'Section', accessorFn: (r) => r.grade_name || '-' },
    { id: 'semester', header: 'Semester', accessorFn: (r) => r.standard_name || '-' },
    { id: 'module', header: 'Module', accessorFn: (r) => moduleLabel(r.module_name) },
    { id: 'points', header: 'Points', accessorFn: (r) => r.points },
    { id: 'percentage', header: 'Percentage', accessorFn: (r) => (PER_VALUE_MODULES.includes(r.module_name) ? r.per_value : '-') },
    { id: 'icon', header: 'Icon', accessorFn: (r) => iconLabel(r.icon) },
    { id: 'description', header: 'Description', accessorFn: (r) => r.description || '-' },
    { id: 'status', header: 'Status', accessorFn: (r) => (r.status === 1 ? 'Active' : 'Inactive'), cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
  ], []);

  return (
    <div className="space-y-4">
      <Header note="Configure how many points each activity earns, per semester." label="Add master" onAdd={() => open('new')} disabled={!q.data} />
      <EnterpriseDataTable
        data={q.data?.data ?? []}
        columns={columns}
        getRowId={(r) => String(r.id)}
        loading={!ready || q.isLoading}
        error={q.error ? (q.error as Error).message : null}
        onRetry={() => q.refetch()}
        searchPlaceholder="Search master..."
        exportName="leader-board-master"
        emptyTitle="No leaderboard rules"
        emptyDescription="Use “Add master” to configure activity points."
        rowActions={[
          { label: 'Edit', icon: <Pencil className="size-3.5" />, onClick: open },
          { label: 'Delete', icon: <Trash2 className="size-3.5" />, destructive: true, onClick: setRemoving },
        ]}
      />

      <FormDialog open={editing !== null} title={editing === 'new' ? 'Add master' : 'Edit master'} size="md" saving={saving} onClose={() => setEditing(null)} onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Section" required>{(a) => <Select {...a} value={form.gradeId || undefined} onValueChange={(v) => patch({ gradeId: v, standardId: '' })} options={sections.map(([id, name]) => ({ value: String(id), label: name }))} placeholder="Choose a section" />}</Field>
          <Field label="Semester" required>{(a) => <Select {...a} value={form.standardId || undefined} disabled={!form.gradeId} onValueChange={(v) => patch({ standardId: v })} options={semesters.map((c) => ({ value: String(c.id), label: c.name }))} placeholder="Choose a semester" />}</Field>
          <Field label="Module" required>{(a) => <Select {...a} value={form.moduleName || undefined} onValueChange={(v) => patch({ moduleName: v })} options={MODULE_OPTIONS} placeholder="Choose a module" />}</Field>
          <Field label="Badge icon" required>{(a) => <Select {...a} value={form.icon || undefined} onValueChange={(v) => patch({ icon: v })} options={ICON_OPTIONS} placeholder="Choose an icon" />}</Field>
          <Field label="Points" required helper="Use a negative number to take points away.">{(a) => <Input {...a} type="number" required min={-1000} max={1000} step={1} value={form.points} onChange={(e) => patch({ points: e.target.value })} />}</Field>
          {needsPercentage && <Field label="Percentage" required>{(a) => <Input {...a} type="number" required min={0} max={100} step="0.01" value={form.perValue} onChange={(e) => patch({ perValue: e.target.value })} />}</Field>}
        </div>
        <Field label="Description">{(a) => <Textarea {...a} rows={2} maxLength={250} value={form.description} onChange={(e) => patch({ description: e.target.value })} />}</Field>
        <div className="flex items-center gap-2"><Checkbox id="lb-show" checked={form.showHide} onCheckedChange={(v) => patch({ showHide: v === true })} /><OptionLabel id="lb-show">Show on leaderboard</OptionLabel></div>
      </FormDialog>

      <ConfirmDelete
        open={!!removing} noun="point rule" onClose={() => setRemoving(null)}
        onConfirm={async () => { if (removing) await run(async () => ({ message: await deleteLbMaster(removing.id) }), qc, KEYS, 'Deleted'); }}
      />
    </div>
  );
}
