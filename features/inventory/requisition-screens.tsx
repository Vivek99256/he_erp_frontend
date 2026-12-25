'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Undo2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  allocate, createRequisition, deallocate, deleteRequisition, fetchAllocations, fetchApprovals, fetchRequisitions, fetchReturnHistory, fetchReturns, giveBack, saveApprovals, undoReturn,
  updateRequisition, type AllocLine, type ReqLine, type ReturnLine,
} from '@/services/inventory';
import { ALL, FormDialog, Header, RowActions, run, STATUS_OPTIONS, STATUS_WORD, TableCard, THEAD, th, today, opts, useInvLookups } from './common';

const dash = (v: string | null | undefined) => (v ? v : '-');
const d = (v: string | null) => (v ? fmtDate(v) : '-');
const ST = (id: number) => STATUS_WORD[id] ?? 'Pending';

/* ───────────── Requisitions ───────────── */
interface Line { item_id: string; item_qty: string; item_unit: string }
const blankLine = (): Line => ({ item_id: '', item_qty: '1', item_unit: '' });

export function RequisitionScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [status, setStatus] = React.useState(ALL);
  const [user, setUser] = React.useState(ALL);
  const [text, setText] = React.useState('');
  const params = { status: status === ALL ? undefined : status, user_id: user === ALL ? undefined : user, q: text.trim() || undefined };
  const q = useQuery({ queryKey: ['live', 'inv-requisitions', params], queryFn: () => fetchRequisitions(params), enabled: ready });
  const admin = q.data?.meta.is_admin ?? lk?.is_admin ?? false;
  const rows = q.data?.data ?? [];

  const [creating, setCreating] = React.useState(false);
  const [head, setHead] = React.useState({ requisition_date: today(), expected_delivery_date: '', remarks: '', requisition_by: '' });
  const [lines, setLines] = React.useState<Line[]>([blankLine()]);
  const [saving, setSaving] = React.useState(false);
  const [editing, setEditing] = React.useState<ReqLine | null>(null);
  const [edit, setEdit] = React.useState({ item_qty: '', item_unit: '', expected_delivery_date: '', remarks: '' });
  const [removing, setRemoving] = React.useState<ReqLine | null>(null);
  const itemOpts = (lk?.items ?? []).map((i) => ({ value: String(i.id), label: `${i.title}${i.item_type ? ` (${i.item_type})` : ''}` }));
  const setLine = (i: number, k: keyof Line, v: string) => setLines((ls) => ls.map((l, n) => (n === i ? { ...l, [k]: v } : l)));

  return (
    <div className="space-y-4">
      <Header note="Ask for items you need. A requisition stays pending until the approver decides on each line." label="New requisition"
        onAdd={() => { setHead({ requisition_date: today(), expected_delivery_date: '', remarks: '', requisition_by: '' }); setLines([blankLine()]); setCreating(true); }} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All' }, ...STATUS_OPTIONS]} />}</Field>
        {admin && <Field label="Requested by">{(a) => <Select {...a} value={user} onValueChange={setUser} options={[{ value: ALL, label: 'Everyone' }, ...opts(lk?.users, (u) => u.id, (u) => u.name)]} />}</Field>}
        <Field label="Search">{(a) => <Input {...a} value={text} onChange={(e) => setText(e.target.value)} placeholder="Item or requisition no" />}</Field>
      </div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No requisitions" emptyText="Raise a requisition, or change the filters.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Requisition</th><th className={th}>Date</th>{admin && <th className={th}>Requested by</th>}<th className={th}>Item</th><th className={`${th} text-right`}>Asked</th><th className={`${th} text-right`}>Approved</th><th className={th}>Status</th><th className={th}>Remarks</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.requisition_no}</td><td className="whitespace-nowrap px-4 py-2.5">{d(r.requisition_date)}</td>
                  {admin && <td className="px-4 py-2.5">{dash(r.requested_by)}</td>}
                  <td className="px-4 py-2.5">{r.item}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.item_qty)} {r.item_unit}</td>
                  <td className="px-4 py-2.5 text-right">{r.status_id === 2 ? fmtInt(r.approved_qty) : '-'}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={ST(r.status_id)} /></td>
                  <td className="max-w-[16rem] truncate px-4 py-2.5" title={[r.remarks, r.approval_remarks].filter(Boolean).join(' / ')}>{dash([r.remarks, r.approval_remarks].filter(Boolean).join(' / '))}</td>
                  <td className="px-4 py-2.5 text-right">
                    {r.status_id === 1 && <RowActions noun="requisition line" onEdit={() => { setEditing(r); setEdit({ item_qty: String(r.item_qty), item_unit: r.item_unit, expected_delivery_date: r.expected_delivery_time ?? '', remarks: r.remarks }); }} onDelete={() => setRemoving(r)} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog open={creating} title="New requisition" size="lg" onClose={() => setCreating(false)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => createRequisition({ ...head, expected_delivery_date: head.expected_delivery_date || null, requisition_by: admin && head.requisition_by ? Number(head.requisition_by) : undefined, items: lines.map((l) => ({ item_id: Number(l.item_id), item_qty: Number(l.item_qty), item_unit: l.item_unit.trim() })) }), qc, ['inv-requisitions', 'inv-approvals'], 'Requisition raised');
          setSaving(false); if (ok) setCreating(false);
        }}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Requisition date" required>{(a) => <Input {...a} required type="date" value={head.requisition_date} onChange={(e) => setHead((s) => ({ ...s, requisition_date: e.target.value }))} />}</Field>
          <Field label="Needed by">{(a) => <Input {...a} type="date" value={head.expected_delivery_date} min={head.requisition_date} onChange={(e) => setHead((s) => ({ ...s, expected_delivery_date: e.target.value }))} />}</Field>
          {admin && <Field label="On behalf of" helper="Leave empty for yourself">{(a) => <Select {...a} value={head.requisition_by || undefined} onValueChange={(v) => setHead((s) => ({ ...s, requisition_by: v }))} options={opts(lk?.users, (u) => u.id, (u) => u.name)} placeholder="Myself" />}</Field>}
          <Field label="Remarks" className="sm:col-span-3">{(a) => <Input {...a} maxLength={50} value={head.remarks} onChange={(e) => setHead((s) => ({ ...s, remarks: e.target.value }))} />}</Field>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Items</p>
          {lines.map((l, i) => (
            <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_6rem_7rem_auto]">
              <Field label={i === 0 ? 'Item' : undefined} required>{(a) => <Select {...a} aria-label={`Item ${i + 1}`} value={l.item_id || undefined} onValueChange={(v) => setLine(i, 'item_id', v)} options={itemOpts.map((o) => ({ ...o, disabled: lines.some((x, n) => n !== i && x.item_id === o.value) }))} />}</Field>
              <Field label={i === 0 ? 'Quantity' : undefined} required>{(a) => <Input {...a} aria-label={`Quantity ${i + 1}`} required type="number" min={1} value={l.item_qty} onChange={(e) => setLine(i, 'item_qty', e.target.value)} />}</Field>
              <Field label={i === 0 ? 'Unit' : undefined}>{(a) => <Input {...a} aria-label={`Unit ${i + 1}`} maxLength={30} value={l.item_unit} onChange={(e) => setLine(i, 'item_unit', e.target.value)} placeholder="Nos" />}</Field>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, n) => n !== i))}><Trash2 className="size-4 text-danger-fg" /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={lines.length >= 100} onClick={() => setLines((ls) => [...ls, blankLine()])}><Plus className="size-3.5" />Add item</Button>
        </div>
      </FormDialog>

      <FormDialog open={!!editing} title={`Edit ${editing?.requisition_no ?? ''}: ${editing?.item ?? ''}`} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!editing) return; setSaving(true);
          const ok = await run(() => updateRequisition(editing.id, { item_qty: Number(edit.item_qty), item_unit: edit.item_unit.trim(), expected_delivery_date: edit.expected_delivery_date || null, remarks: edit.remarks.trim() }), qc, ['inv-requisitions'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quantity" required>{(a) => <Input {...a} required type="number" min={1} value={edit.item_qty} onChange={(e) => setEdit((s) => ({ ...s, item_qty: e.target.value }))} />}</Field>
          <Field label="Unit">{(a) => <Input {...a} maxLength={30} value={edit.item_unit} onChange={(e) => setEdit((s) => ({ ...s, item_unit: e.target.value }))} />}</Field>
          <Field label="Needed by">{(a) => <Input {...a} type="date" value={edit.expected_delivery_date} onChange={(e) => setEdit((s) => ({ ...s, expected_delivery_date: e.target.value }))} />}</Field>
          <Field label="Remarks">{(a) => <Input {...a} maxLength={50} value={edit.remarks} onChange={(e) => setEdit((s) => ({ ...s, remarks: e.target.value }))} />}</Field>
        </div>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="requisition line" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteRequisition(removing.id), qc, ['inv-requisitions'], 'Deleted'); }} />
    </div>
  );
}

/* ───────────── Approvals ───────────── */
interface Decision { status: string; qty: string; remarks: string }

export function RequisitionApprovalScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [status, setStatus] = React.useState('1');
  const q = useQuery({ queryKey: ['live', 'inv-approvals', status], queryFn: () => fetchApprovals({ status: status === ALL ? undefined : status }), enabled: ready });
  const rows = q.data ?? [];
  const [edits, setEdits] = React.useState<Record<number, Decision>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => setEdits({}), [status, q.data]);
  const cur = (r: ReqLine): Decision => edits[r.id] ?? { status: String(r.status_id), qty: String(r.status_id === 2 ? r.approved_qty : r.item_qty), remarks: r.approval_remarks ?? '' };
  const set = (r: ReqLine, patch: Partial<Decision>) => setEdits((e) => ({ ...e, [r.id]: { ...cur(r), ...patch } }));
  const changed = rows.filter((r) => {
    const e = edits[r.id]; if (!e) return false;
    return e.status !== String(r.status_id) || (e.status === '2' && Number(e.qty) !== r.approved_qty) || e.remarks !== (r.approval_remarks ?? '');
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-56"><Field label="Show">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All lines' }, ...STATUS_OPTIONS]} />}</Field></div>
        <Button type="button" disabled={changed.length === 0} loading={saving} onClick={async () => {
          setSaving(true);
          await run(() => saveApprovals(changed.map((r) => { const e = edits[r.id]; return { id: r.id, requisition_status: Number(e.status), approved_qty: e.status === '2' ? Number(e.qty) : undefined, remarks: e.remarks.trim() }; })), qc, ['inv-approvals', 'inv-requisitions', 'inv-allocations'], 'Decisions saved');
          setSaving(false);
        }}>Save decisions{changed.length ? ` (${changed.length})` : ''}</Button>
      </div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="Nothing to decide" emptyText="No requisition lines match this filter.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Requisition</th><th className={th}>Requested by</th><th className={th}>Item</th><th className={`${th} text-right`}>Asked</th><th className={`${th} text-right`}>In stock</th><th className={th}>Decision</th><th className={th}>Approve qty</th><th className={th}>Remarks</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => {
                const e = cur(r);
                return (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="whitespace-nowrap px-4 py-2.5"><span className="font-medium text-navy">{r.requisition_no}</span><span className="block text-support text-text-secondary">{d(r.requisition_date)}</span></td>
                    <td className="px-4 py-2.5">{dash(r.requested_by)}</td><td className="px-4 py-2.5">{r.item}</td>
                    <td className="px-4 py-2.5 text-right">{fmtInt(r.item_qty)} {r.item_unit}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.item_qty_in_stock)}</td>
                    <td className="w-40 px-4 py-2"><Select aria-label={`Decision for ${r.requisition_no} ${r.item}`} value={e.status} onValueChange={(v) => set(r, { status: v })} options={STATUS_OPTIONS} /></td>
                    <td className="w-28 px-4 py-2"><Input aria-label={`Approved quantity for ${r.requisition_no} ${r.item}`} type="number" min={1} max={r.item_qty} disabled={e.status !== '2'} value={e.status === '2' ? e.qty : ''} onChange={(ev) => set(r, { qty: ev.target.value })} /></td>
                    <td className="w-64 px-4 py-2"><Input aria-label={`Remarks for ${r.requisition_no} ${r.item}`} maxLength={50} value={e.remarks} onChange={(ev) => set(r, { remarks: ev.target.value })} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </TableCard>
    </div>
  );
}

/* ───────────── Allocations ───────────── */
export function AllocationScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [done, setDone] = React.useState(false);
  const q = useQuery({ queryKey: ['live', 'inv-allocations', done], queryFn: () => fetchAllocations(done), enabled: ready });
  const rows = q.data ?? [];
  const [target, setTarget] = React.useState<AllocLine | null>(null);
  const [form, setForm] = React.useState({ location: '', person_id: '' });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<AllocLine | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Hand approved items over to a person and record where they are kept.</p>
        <div className="inline-flex gap-1" role="group" aria-label="Show">
          <Button type="button" size="sm" variant={done ? 'outline' : 'primary'} onClick={() => setDone(false)}>To allocate</Button>
          <Button type="button" size="sm" variant={done ? 'primary' : 'outline'} onClick={() => setDone(true)}>Allocated</Button>
        </div>
      </div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle={done ? 'Nothing allocated yet' : 'Nothing to allocate'} emptyText={done ? 'Allocated items appear here.' : 'Approved requisition lines waiting to be handed over appear here.'}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Requisition</th><th className={th}>Requested by</th><th className={th}>Item</th><th className={`${th} text-right`}>Approved</th>{done && <><th className={th}>Location</th><th className={th}>Person responsible</th></>}<th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.requisition_no}</td><td className="px-4 py-2.5">{dash(r.requested_by)}</td><td className="px-4 py-2.5">{r.item}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.approved_qty)} {r.item_unit}</td>
                  {done && <><td className="px-4 py-2.5">{dash(r.location)}</td><td className="px-4 py-2.5">{dash(r.person)}</td></>}
                  <td className="px-4 py-2.5 text-right">
                    {done ? <RowActions noun="allocation" onDelete={() => setRemoving(r)} />
                      : <Button size="sm" variant="outline" onClick={() => { setTarget(r); setForm({ location: '', person_id: String(r.requisition_by) }); }}>Allocate</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog open={!!target} title={`Allocate ${target?.item ?? ''}`} onClose={() => setTarget(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!target) return; setSaving(true);
          const ok = await run(() => allocate({ requisition_detail_id: target.id, location: form.location.trim(), person_id: Number(form.person_id) }), qc, ['inv-allocations', 'inv-returns'], 'Item allocated');
          setSaving(false); if (ok) setTarget(null);
        }}>
        <p className="text-sm text-text-secondary">{target?.requisition_no}: {fmtInt(target?.approved_qty ?? 0)} {target?.item_unit} for {target?.requested_by}</p>
        <Field label="Where it is kept" required>{(a) => <Input {...a} required maxLength={50} value={form.location} onChange={(e) => setForm((s) => ({ ...s, location: e.target.value }))} placeholder="Computer lab 2" />}</Field>
        <Field label="Person responsible" required>{(a) => <Select {...a} value={form.person_id || undefined} onValueChange={(v) => setForm((s) => ({ ...s, person_id: v }))} options={opts(lk?.users, (u) => u.id, (u) => u.name)} />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="allocation" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing?.allocation_id) await run(() => deallocate(removing.allocation_id!), qc, ['inv-allocations'], 'Allocation removed'); }} />
    </div>
  );
}

/* ───────────── Returns ───────────── */
export function ItemReturnScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-returns'], queryFn: fetchReturns, enabled: ready });
  const rows = q.data ?? [];
  const [target, setTarget] = React.useState<ReturnLine | null>(null);
  const hist = useQuery({ queryKey: ['live', 'inv-return-history', target?.id], queryFn: () => fetchReturnHistory(target!.id), enabled: ready && !!target });
  const [form, setForm] = React.useState({ return_date: today(), return_qty: '1', remarks: '' });
  const [saving, setSaving] = React.useState(false);
  const [undo, setUndo] = React.useState<number | null>(null);
  const holding = (r: ReturnLine) => Math.max(0, r.approved_qty - r.returned_qty);
  const left = target ? holding(target) : 0;

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Fixed assets that were handed out. Record what is brought back.</p>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No allocated assets" emptyText="Fixed assets appear here once they have been allocated.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Requisition</th><th className={th}>Item</th><th className={th}>Person responsible</th><th className={th}>Location</th><th className={`${th} text-right`}>Given</th><th className={`${th} text-right`}>Returned</th><th className={`${th} text-right`}>With holder</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.requisition_no}</td><td className="px-4 py-2.5">{r.item}</td><td className="px-4 py-2.5">{dash(r.person)}</td><td className="px-4 py-2.5">{dash(r.location)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.approved_qty)}</td><td className="px-4 py-2.5 text-right">{fmtInt(Number(r.returned_qty))}</td><td className="px-4 py-2.5 text-right">{fmtInt(holding(r))}</td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => { setTarget(r); setForm({ return_date: today(), return_qty: '1', remarks: '' }); }}><Undo2 className="size-3.5" />Returns</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent title={`Returns: ${target?.item ?? ''}`} description={target ? `${target.requisition_no}, held by ${target.person ?? 'nobody'}. ${fmtInt(left)} still with the holder.` : undefined} size="md">
          {left > 0 && (
            <form className="grid gap-3 sm:grid-cols-3" onSubmit={async (e) => {
              e.preventDefault(); if (!target) return; setSaving(true);
              const ok = await run(() => giveBack({ requisition_detail_id: target.id, return_date: form.return_date, return_qty: Number(form.return_qty), remarks: form.remarks.trim() }), qc, ['inv-returns', 'inv-return-history'], 'Return recorded');
              setSaving(false);
              if (ok) { setTarget((t) => t && { ...t, returned_qty: Number(t.returned_qty) + Number(form.return_qty) }); setForm({ return_date: today(), return_qty: '1', remarks: '' }); }
            }}>
              <Field label="Return date" required>{(a) => <Input {...a} required type="date" max={today()} value={form.return_date} onChange={(e) => setForm((s) => ({ ...s, return_date: e.target.value }))} />}</Field>
              <Field label="Quantity" required>{(a) => <Input {...a} required type="number" min={1} max={left} value={form.return_qty} onChange={(e) => setForm((s) => ({ ...s, return_qty: e.target.value }))} />}</Field>
              <Field label="Remarks">{(a) => <Input {...a} maxLength={500} value={form.remarks} onChange={(e) => setForm((s) => ({ ...s, remarks: e.target.value }))} />}</Field>
              <div className="sm:col-span-3"><Button type="submit" loading={saving}>Record return</Button></div>
            </form>
          )}
          <div className="mt-3 border-t border-border pt-3">
            <p className="mb-2 text-sm font-medium text-foreground">Earlier returns</p>
            {hist.isLoading ? <p className="text-sm text-text-secondary">Loading...</p> : (hist.data ?? []).length === 0 ? <p className="text-sm text-text-secondary">Nothing returned yet.</p> : (
              <ul className="divide-y divide-border text-sm">
                {(hist.data ?? []).map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span>{d(h.return_date)}: {fmtInt(Number(h.return_qty))} returned{h.remarks ? `, ${h.remarks}` : ''}</span>
                    <RowActions noun="return" onDelete={() => setUndo(h.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDelete open={undo !== null} noun="return" onClose={() => setUndo(null)} onConfirm={async () => {
        if (undo !== null && await run(() => undoReturn(undo), qc, ['inv-returns', 'inv-return-history'], 'Return removed')) setTarget((t) => (t ? { ...t, returned_qty: Math.max(0, Number(t.returned_qty) - Number(hist.data?.find((h) => h.id === undo)?.return_qty ?? 0)) } : t));
      }} />
    </div>
  );
}
