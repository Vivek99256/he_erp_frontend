'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { TableCard, THEAD, th } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { deletePeriod, fetchPeriods, savePeriod, type PeriodRow } from '@/services/timetable';

const blank = { title: '', short_name: '', sort_order: '', start_time: '', end_time: '', used_for_attendance: 'Yes' };

export function PeriodsScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'tt-periods'], queryFn: fetchPeriods, enabled: ready });
  const [editing, setEditing] = React.useState<PeriodRow | 'new' | null>(null);
  const [form, setForm] = React.useState(blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PeriodRow | null>(null);
  const rows = list.data ?? [];
  const open = (p: PeriodRow | 'new') => {
    setEditing(p);
    setForm(p === 'new'
      ? { ...blank, sort_order: String((rows.reduce((m, r) => Math.max(m, r.sort_order), 0)) + 1) }
      : { title: p.title, short_name: p.short_name ?? '', sort_order: String(p.sort_order), start_time: p.start_time ?? '', end_time: p.end_time ?? '', used_for_attendance: p.used_for_attendance || 'Yes' });
  };

  return (
    <div className="space-y-4">
      <Header note="Periods (lectures) of the day. The timetable, attendance and proxy screens use them in this order." label="Add period" onAdd={() => open('new')} />
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No periods" emptyText="Add the periods of the day before building a timetable.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={`${th} text-right`}>Order</th><th className={th}>Period</th><th className={th}>Short name</th><th className={th}>Time</th><th className={th}>Used for attendance</th><th className={`${th} text-right`}>Timetable entries (all years)</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 text-right text-text-secondary">{r.sort_order}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{r.title}</td>
                  <td className="px-4 py-2.5">{r.short_name || '-'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">{r.start_time ?? '-'} - {r.end_time ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.used_for_attendance || '-'}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.timetable_rows)}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="period" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add period' : 'Edit period'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => savePeriod(editing && editing !== 'new' ? editing.id : null, { ...form, title: form.title.trim(), short_name: form.short_name.trim(), sort_order: Number(form.sort_order) }), qc, ['tt-periods', 'tt-lookups', 'tt-class'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Period" required>{(a) => <Input {...a} required maxLength={100} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} placeholder="Lecture 1" />}</Field>
          <Field label="Short name">{(a) => <Input {...a} maxLength={20} value={form.short_name} onChange={(e) => setForm((s) => ({ ...s, short_name: e.target.value }))} placeholder="L1" />}</Field>
          <Field label="Starts at" required>{(a) => <Input {...a} required type="time" value={form.start_time} onChange={(e) => setForm((s) => ({ ...s, start_time: e.target.value }))} />}</Field>
          <Field label="Ends at" required>{(a) => <Input {...a} required type="time" value={form.end_time} onChange={(e) => setForm((s) => ({ ...s, end_time: e.target.value }))} />}</Field>
          <Field label="Order" required helper="Each period needs its own order">{(a) => <Input {...a} required type="number" min={1} max={99} value={form.sort_order} onChange={(e) => setForm((s) => ({ ...s, sort_order: e.target.value }))} />}</Field>
          <Field label="Used for attendance">{(a) => <Select {...a} value={form.used_for_attendance} onValueChange={(v) => setForm((s) => ({ ...s, used_for_attendance: v }))} options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} />}</Field>
        </div>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="period" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePeriod(removing.id), qc, ['tt-periods', 'tt-lookups'], 'Deleted'); }} />
    </div>
  );
}
