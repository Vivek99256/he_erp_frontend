'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, Trash2, Undo2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt, fmtMoney } from '@/lib/mock/gen';
import {
  approveQuote, createPO, decidePO, deleteDefective, deleteDirectPurchase, deletePO, deleteQuote, deleteReceipt, fetchDefectives, fetchDirectPurchases, fetchPoDetail, fetchPOs, fetchQuotes,
  fetchReceiptLines, fetchReceiptPOs, receiveGoods, saveDefective, saveDirectPurchase, saveQuote, updatePO, type Defective, type DirectPurchase, type PoDetail, type PoSummary, type QuoteRow,
} from '@/services/inventory';
import { ALL, calcLine, FormDialog, Header, MasterCrud, opts, RowActions, run, STATUS_OPTIONS, STATUS_WORD, TableCard, THEAD, th, today, useInvLookups } from './common';

const dash = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));
const d = (v: string | null) => (v ? fmtDate(v) : '-');
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const ST = (id: number) => STATUS_WORD[id] ?? 'Pending';

/* ───────────── Quotations ───────────── */
export function QuotationScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const q = useQuery({ queryKey: ['live', 'inv-quotes'], queryFn: () => fetchQuotes(), enabled: ready });
  const [busy, setBusy] = React.useState<number | null>(null);
  const toggle = async (r: QuoteRow) => { setBusy(r.id); await run(() => approveQuote(r.id, !r.approved), qc, ['inv-quotes'], r.approved ? 'Approval withdrawn' : 'Quotation approved'); setBusy(null); };
  return (
    <MasterCrud<QuoteRow>
      noun="quotation" note="Prices offered by vendors for an item. Approve the quotation you will buy from." addLabel="Add quotation" size="lg"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-quotes']}
      emptyTitle="No quotations" emptyText="Add the quotations received from vendors."
      blank={{ item_id: '', vendor_id: '', qty: '1', unit: '', price: '', tax: '0', transportation_charge: '0', installation_charge: '0', remarks: '' }}
      toForm={(r) => ({ item_id: String(r.item_id), vendor_id: String(r.vendor_id), qty: String(r.qty), unit: r.unit, price: String(Number(r.price)), tax: String(Number(r.tax)), transportation_charge: String(Number(r.transportation_charge)), installation_charge: String(Number(r.installation_charge)), remarks: r.remarks })}
      fields={[
        { key: 'item_id', label: 'Item', kind: 'select', required: true, options: opts(lk?.items, (i) => i.id, (i) => i.title) }, { key: 'vendor_id', label: 'Vendor', kind: 'select', required: true, options: opts(lk?.vendors, (v) => v.id, (v) => v.name) },
        { key: 'qty', label: 'Quantity', kind: 'number', required: true, min: 1 }, { key: 'unit', label: 'Unit', maxLength: 30 },
        { key: 'price', label: 'Price per unit (₹)', kind: 'number', required: true, min: 0, step: '0.01' },
        { key: 'tax', label: 'Tax (%)', kind: 'number', min: 0, max: 100, step: '0.01', helper: lk?.taxes.length ? `Tax rates on file: ${lk.taxes.map((t) => `${t.title} ${Number(t.percentage)}%`).join(', ')}` : undefined },
        { key: 'transportation_charge', label: 'Transportation (₹)', kind: 'number', min: 0, step: '0.01' }, { key: 'installation_charge', label: 'Installation (₹)', kind: 'number', min: 0, step: '0.01' },
        { key: 'remarks', label: 'Remarks', kind: 'textarea', maxLength: 100 },
      ]}
      columns={[
        { label: 'Item', render: (r) => <span className="font-medium text-navy">{r.item}</span> }, { label: 'Vendor', render: (r) => dash(r.vendor) }, { label: 'Qty', right: true, render: (r) => `${fmtInt(r.qty)} ${r.unit}` },
        { label: 'Price', right: true, render: (r) => fmtMoney(Number(r.price)) }, { label: 'Total', right: true, render: (r) => fmtMoney(Number(r.total)) }, { label: 'Tax', right: true, render: (r) => `${Number(r.tax)}%` },
        { label: 'Status', render: (r) => <StatusBadge status={r.approved ? 'Approved' : 'Pending'} /> },
      ]}
      extra={(r) => <Button size="sm" variant="ghost" loading={busy === r.id} onClick={() => toggle(r)}>{r.approved ? <><Undo2 className="size-3.5" />Withdraw</> : <><Check className="size-3.5" />Approve</>}</Button>}
      canEdit={(r) => !r.approved} canDelete={(r) => !r.approved}
      save={saveQuote} remove={deleteQuote} minWidth="52rem"
    />
  );
}

/* ───────────── Purchase order lines (shared by create and negotiate) ───────────── */
interface POLine { item_id: string; qty: string; price: string; dis_per: string; tax_per: string }
const blankPO = (): POLine => ({ item_id: '', qty: '1', price: '', dis_per: '0', tax_per: '0' });
const poTotal = (ls: POLine[]) => ls.reduce((s, l) => s + calcLine(l.qty, l.price, l.dis_per, l.tax_per).total, 0);
const GRID = 'sm:grid-cols-[minmax(0,1fr)_5rem_7rem_5rem_5rem_7rem_2.25rem]';

function LineGrid({ lines, onChange, items, readOnly, fixedItems }: { lines: POLine[]; onChange?: (ls: POLine[]) => void; items: { value: string; label: string }[]; readOnly?: boolean; fixedItems?: boolean }) {
  const set = (i: number, k: keyof POLine, v: string) => onChange?.(lines.map((l, n) => (n === i ? { ...l, [k]: v } : l)));
  return (
    <div className="space-y-2">
      <div className={`hidden gap-2 text-support font-semibold text-text-secondary sm:grid ${GRID}`}><span>Item</span><span>Qty</span><span>Price (₹)</span><span>Disc %</span><span>Tax %</span><span className="text-right">Line total</span><span /></div>
      {lines.map((l, i) => {
        const c = calcLine(l.qty, l.price, l.dis_per, l.tax_per);
        return (
          <div key={i} className={`grid items-center gap-2 ${GRID}`}>
            {fixedItems || readOnly ? <span className="truncate text-sm font-medium">{items.find((o) => o.value === l.item_id)?.label ?? '-'}</span>
              : <Select aria-label={`Item ${i + 1}`} value={l.item_id || undefined} onValueChange={(v) => set(i, 'item_id', v)} options={items.map((o) => ({ ...o, disabled: lines.some((x, n) => n !== i && x.item_id === o.value) }))} />}
            <Input aria-label={`Quantity ${i + 1}`} type="number" min={1} required disabled={readOnly} value={l.qty} onChange={(e) => set(i, 'qty', e.target.value)} />
            <Input aria-label={`Price ${i + 1}`} type="number" min={0} step="0.01" required disabled={readOnly} value={l.price} onChange={(e) => set(i, 'price', e.target.value)} />
            <Input aria-label={`Discount ${i + 1}`} type="number" min={0} max={100} step="0.01" disabled={readOnly} value={l.dis_per} onChange={(e) => set(i, 'dis_per', e.target.value)} />
            <Input aria-label={`Tax ${i + 1}`} type="number" min={0} max={100} step="0.01" disabled={readOnly} value={l.tax_per} onChange={(e) => set(i, 'tax_per', e.target.value)} />
            <span className="text-right text-sm tabular">{fmtMoney(c.total)}</span>
            {!readOnly && !fixedItems ? <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => onChange?.(lines.filter((_, n) => n !== i))}><Trash2 className="size-4 text-danger-fg" /></Button> : <span />}
          </div>
        );
      })}
      {!readOnly && !fixedItems && <Button type="button" variant="outline" size="sm" onClick={() => onChange?.([...lines, blankPO()])}><Plus className="size-3.5" />Add item</Button>}
      <p className="border-t border-border pt-2 text-right text-sm font-semibold">Order total {fmtMoney(poTotal(lines))}</p>
    </div>
  );
}

const toLines = (ls: PoDetail['lines']): POLine[] => ls.map((l) => ({ item_id: String(l.item_id), qty: String(l.qty), price: String(Number(l.price)), dis_per: String(Number(l.dis_per)), tax_per: String(Number(l.tax_per)) }));
const toItems = (ls: POLine[]) => ls.map((l) => ({ item_id: Number(l.item_id), qty: Number(l.qty), price: Number(l.price), dis_per: Number(l.dis_per || 0), tax_per: Number(l.tax_per || 0) }));
const failNow = (msg: string, qc: ReturnType<typeof useQueryClient>) => run(() => Promise.reject(new Error(msg)), qc, [], '');

/* ───────────── Purchase orders ───────────── */
export function PurchaseOrderScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [status, setStatus] = React.useState(ALL);
  const q = useQuery({ queryKey: ['live', 'inv-pos', status], queryFn: () => fetchPOs({ status: status === ALL ? undefined : status }), enabled: ready });
  const rows = q.data ?? [];
  const blankHead = { vendor_id: '', delivery_date: '', place_of_delivery: '', payment_terms: '', remarks: '', transportation_charge: '0', installation_charge: '0' };
  const [editing, setEditing] = React.useState<string | 'new' | null>(null);
  const [head, setHead] = React.useState(blankHead);
  const [lines, setLines] = React.useState<POLine[]>([blankPO()]);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<PoSummary | null>(null);
  const items = opts(lk?.items, (i) => i.id, (i) => i.title);
  const keys = ['inv-pos', 'inv-receipts'];

  const openNew = () => { setHead(blankHead); setLines([blankPO()]); setEditing('new'); };
  const openEdit = async (r: PoSummary) => {
    try {
      const x = await fetchPoDetail(r.po_number);
      setHead({ vendor_id: String(x.vendor_id), delivery_date: x.delivery_date ?? '', place_of_delivery: x.place_of_delivery ?? '', payment_terms: x.payment_terms ?? '', remarks: x.remarks ?? '', transportation_charge: String(x.transportation_charge), installation_charge: String(x.installation_charge) });
      setLines(toLines(x.lines)); setEditing(r.po_number);
    } catch (e) { failNow((e as Error).message, qc); }
  };

  return (
    <div className="space-y-4">
      <Header note="Orders placed with vendors. A purchase order can be changed until it is approved or rejected." label="Create purchase order" onAdd={openNew} />
      <div className="max-w-xs"><Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All' }, ...STATUS_OPTIONS]} />}</Field></div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No purchase orders" emptyText="Create a purchase order for an approved quotation.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>PO no</th><th className={th}>Vendor</th><th className={`${th} text-right`}>Items</th><th className={`${th} text-right`}>Qty</th><th className={`${th} text-right`}>Total</th><th className={th}>Delivery by</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.po_number} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.po_number}</td><td className="px-4 py-2.5">{dash(r.vendor)}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.line_count)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(Number(r.qty))}</td><td className="px-4 py-2.5 text-right">{fmtMoney(r.total)}</td><td className="whitespace-nowrap px-4 py-2.5">{d(r.delivery_time)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={ST(r.status_id)} /></td>
                  <td className="px-4 py-2.5 text-right">{r.status_id === 1 ? <RowActions noun="purchase order" onEdit={() => openEdit(r)} onDelete={() => setRemoving(r)} /> : r.status_id === 3 ? <RowActions noun="purchase order" onDelete={() => setRemoving(r)} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog open={!!editing} title={editing === 'new' ? 'Create purchase order' : `Edit purchase order ${editing}`} size="lg" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault();
          if (lines.some((l) => !l.item_id)) { failNow('Choose an item on every line', qc); return; }
          setSaving(true);
          const body = { ...head, vendor_id: Number(head.vendor_id), delivery_date: head.delivery_date || null, transportation_charge: Number(head.transportation_charge || 0), installation_charge: Number(head.installation_charge || 0), items: toItems(lines) };
          const ok = await run(() => (editing === 'new' ? createPO(body) : updatePO({ ...body, po_number: editing })), qc, keys, 'Purchase order saved');
          setSaving(false); if (ok) setEditing(null);
        }}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Vendor" required>{(a) => <Select {...a} value={head.vendor_id || undefined} onValueChange={(v) => setHead((s) => ({ ...s, vendor_id: v }))} options={opts(lk?.vendors, (v) => v.id, (v) => v.name)} />}</Field>
          <Field label="Delivery by">{(a) => <Input {...a} type="date" value={head.delivery_date} onChange={(e) => setHead((s) => ({ ...s, delivery_date: e.target.value }))} />}</Field>
          <Field label="Place of delivery">{(a) => <Input {...a} maxLength={50} value={head.place_of_delivery} onChange={(e) => setHead((s) => ({ ...s, place_of_delivery: e.target.value }))} />}</Field>
          <Field label="Transportation (₹)">{(a) => <Input {...a} type="number" min={0} step="0.01" value={head.transportation_charge} onChange={(e) => setHead((s) => ({ ...s, transportation_charge: e.target.value }))} />}</Field>
          <Field label="Installation (₹)">{(a) => <Input {...a} type="number" min={0} step="0.01" value={head.installation_charge} onChange={(e) => setHead((s) => ({ ...s, installation_charge: e.target.value }))} />}</Field>
          <Field label="Remarks">{(a) => <Input {...a} maxLength={500} value={head.remarks} onChange={(e) => setHead((s) => ({ ...s, remarks: e.target.value }))} />}</Field>
          <Field label="Payment terms" className="sm:col-span-3">{(a) => <Input {...a} maxLength={2000} value={head.payment_terms} onChange={(e) => setHead((s) => ({ ...s, payment_terms: e.target.value }))} />}</Field>
        </div>
        <LineGrid lines={lines} onChange={setLines} items={items} />
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="purchase order" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deletePO(removing.po_number), qc, keys, 'Deleted'); }} />
    </div>
  );
}

/* ───────────── Negotiate and approve ───────────── */
export function NegotiatePoScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const [status, setStatus] = React.useState('1');
  const q = useQuery({ queryKey: ['live', 'inv-pos', status], queryFn: () => fetchPOs({ status: status === ALL ? undefined : status }), enabled: ready });
  const rows = q.data ?? [];
  const [open, setOpen] = React.useState<string | null>(null);
  const detail = useQuery({ queryKey: ['live', 'inv-po-detail', open], queryFn: () => fetchPoDetail(open!), enabled: ready && !!open });
  const [lines, setLines] = React.useState<POLine[]>([]);
  const [decision, setDecision] = React.useState('2');
  const [remarks, setRemarks] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const x = detail.data;
  React.useEffect(() => {
    if (!x) return;
    setLines(toLines(x.negotiated.length ? x.negotiated : x.lines)); setDecision(String(x.status_id === 1 ? 2 : x.status_id)); setRemarks(x.approval_remark ?? '');
  }, [x]);
  const locked = !!x && x.receipts > 0;
  const items = opts(lk?.items, (i) => i.id, (i) => i.title);

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Check each order, adjust quantity, price, discount and tax if you negotiated, then approve, reject or put it on hold.</p>
      <div className="max-w-xs"><Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All' }, ...STATUS_OPTIONS]} />}</Field></div>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No purchase orders" emptyText="Orders waiting for a decision appear here.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>PO no</th><th className={th}>Vendor</th><th className={`${th} text-right`}>Items</th><th className={`${th} text-right`}>Total</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.po_number} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.po_number}</td><td className="px-4 py-2.5">{dash(r.vendor)}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.line_count)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtMoney(r.total)}</td><td className="px-4 py-2.5"><StatusBadge status={ST(r.status_id)} /></td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => setOpen(r.po_number)}>Review</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={`Purchase order ${open ?? ''}`} description={x ? `${x.vendor ?? ''}${x.delivery_date ? `, delivery by ${fmtDate(x.delivery_date)}` : ''}` : undefined} size="lg">
          {detail.isLoading || !x ? <p className="text-sm text-text-secondary">Loading...</p> : (
            <form className="space-y-3" onSubmit={async (e) => {
              e.preventDefault(); setSaving(true);
              const ok = await run(() => decidePO({ po_number: x.po_number, status: Number(decision), remarks: remarks.trim(), items: decision === '2' && !locked ? toItems(lines) : undefined }), qc, ['inv-pos', 'inv-po-detail', 'inv-receipts'], 'Decision saved');
              setSaving(false); if (ok) setOpen(null);
            }}>
              {locked && <Alert variant="info">Goods have already been received against this order, so the lines and the approval are fixed.</Alert>}
              {x.payment_terms && <p className="text-sm"><span className="font-medium">Payment terms:</span> {x.payment_terms}</p>}
              <LineGrid lines={lines} onChange={setLines} items={items} fixedItems readOnly={locked || decision !== '2'} />
              <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
                <Field label="Decision" required>{(a) => <Select {...a} value={decision} disabled={locked} onValueChange={setDecision} options={STATUS_OPTIONS} />}</Field>
                <Field label="Remarks">{(a) => <Input {...a} maxLength={500} value={remarks} onChange={(e) => setRemarks(e.target.value)} />}</Field>
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setOpen(null)}>Close</Button>
                <Button type="submit" loading={saving} disabled={locked && decision !== '2'}>Save decision</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ───────────── Goods receipts ───────────── */
interface RecvLine { qty: string; code: string; wFrom: string; wTo: string }
const blankHead = () => ({ received_date: today(), bill_no: '', bill_date: '', challan_no: '', challan_date: '', gatepass_no: '', cheque_no: '', bank_name: '', remarks: '' });

export function ReceiptScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-receipts'], queryFn: fetchReceiptPOs, enabled: ready });
  const rows = q.data ?? [];
  const [open, setOpen] = React.useState<string | null>(null);
  const detail = useQuery({ queryKey: ['live', 'inv-receipt-lines', open], queryFn: () => fetchReceiptLines(open!), enabled: ready && !!open });
  const [head, setHead] = React.useState(blankHead());
  const [recv, setRecv] = React.useState<Record<number, RecvLine>>({});
  const [saving, setSaving] = React.useState(false);
  const [undo, setUndo] = React.useState<number | null>(null);
  const x = detail.data;
  const get = (id: number): RecvLine => recv[id] ?? { qty: '', code: '', wFrom: '', wTo: '' };
  const set = (id: number, patch: Partial<RecvLine>) => setRecv((s) => ({ ...s, [id]: { ...get(id), ...patch } }));
  const h = (k: keyof ReturnType<typeof blankHead>, v: string) => setHead((s) => ({ ...s, [k]: v }));
  const keys = ['inv-receipts', 'inv-receipt-lines'];

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Approved purchase orders. Record each delivery as the goods arrive; partial deliveries are fine.</p>
      <TableCard loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No approved orders" emptyText="Approve a purchase order to receive goods against it.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>PO no</th><th className={th}>Vendor</th><th className={`${th} text-right`}>Ordered</th><th className={`${th} text-right`}>Received</th><th className={`${th} text-right`}>Pending</th><th className={th}>Delivery by</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.po_number} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.po_number}</td><td className="px-4 py-2.5">{dash(r.vendor)}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.ordered)}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.received)}</td><td className="px-4 py-2.5 text-right">{fmtInt(r.pending)}</td><td className="whitespace-nowrap px-4 py-2.5">{d(r.delivery_time)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.pending === 0 ? 'Delivered' : r.received > 0 ? 'Partial' : 'Pending'} /></td>
                  <td className="px-4 py-2.5 text-right"><Button size="sm" variant="outline" onClick={() => { setOpen(r.po_number); setRecv({}); setHead(blankHead()); }}>{r.pending === 0 ? 'View' : 'Receive'}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent title={`Goods receipt: ${open ?? ''}`} size="lg">
          {detail.isLoading || !x ? <p className="text-sm text-text-secondary">Loading...</p> : (
            <form className="space-y-3" onSubmit={async (e) => {
              e.preventDefault(); setSaving(true);
              const items = x.lines.filter((l) => Number(get(l.item_id).qty) > 0).map((l) => { const r = get(l.item_id); return { item_id: l.item_id, received_qty: Number(r.qty), item_code: r.code.trim(), warranty_start_date: r.wFrom || undefined, warranty_end_date: r.wTo || undefined }; });
              const ok = await run(() => receiveGoods({ po_number: x.po_number, ...head, bill_date: head.bill_date || null, challan_date: head.challan_date || null, items }), qc, keys, 'Goods receipt saved');
              setSaving(false); if (ok) setRecv({});
            }}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[44rem] text-left text-sm tabular">
                  <thead className={THEAD}><tr><th className={th}>Item</th><th className={`${th} text-right`}>Ordered</th><th className={`${th} text-right`}>Received</th><th className={`${th} text-right`}>Pending</th><th className={th}>Receive now</th><th className={th}>Item code</th><th className={th}>Warranty from</th><th className={th}>Warranty to</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {x.lines.map((l) => (
                      <tr key={l.item_id}>
                        <td className="px-3 py-2 font-medium">{l.item}</td><td className="px-3 py-2 text-right">{fmtInt(l.ordered)}</td><td className="px-3 py-2 text-right">{fmtInt(l.received)}</td><td className="px-3 py-2 text-right">{fmtInt(l.pending)}</td>
                        <td className="w-24 px-3 py-2"><Input aria-label={`Receive now: ${l.item}`} type="number" min={0} max={l.pending} disabled={l.pending === 0} value={get(l.item_id).qty} onChange={(e) => set(l.item_id, { qty: e.target.value })} /></td>
                        <td className="w-32 px-3 py-2"><Input aria-label={`Item code: ${l.item}`} maxLength={60} disabled={l.pending === 0} value={get(l.item_id).code} onChange={(e) => set(l.item_id, { code: e.target.value })} /></td>
                        <td className="w-36 px-3 py-2"><Input aria-label={`Warranty from: ${l.item}`} type="date" disabled={l.pending === 0} value={get(l.item_id).wFrom} onChange={(e) => set(l.item_id, { wFrom: e.target.value })} /></td>
                        <td className="w-36 px-3 py-2"><Input aria-label={`Warranty to: ${l.item}`} type="date" disabled={l.pending === 0} value={get(l.item_id).wTo} onChange={(e) => set(l.item_id, { wTo: e.target.value })} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {x.lines.some((l) => l.pending > 0) && (
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Received on" required>{(a) => <Input {...a} required type="date" max={today()} value={head.received_date} onChange={(e) => h('received_date', e.target.value)} />}</Field>
                  <Field label="Bill no">{(a) => <Input {...a} maxLength={50} value={head.bill_no} onChange={(e) => h('bill_no', e.target.value)} />}</Field>
                  <Field label="Bill date">{(a) => <Input {...a} type="date" value={head.bill_date} onChange={(e) => h('bill_date', e.target.value)} />}</Field>
                  <Field label="Gate pass no">{(a) => <Input {...a} maxLength={50} value={head.gatepass_no} onChange={(e) => h('gatepass_no', e.target.value)} />}</Field>
                  <Field label="Challan no">{(a) => <Input {...a} maxLength={50} value={head.challan_no} onChange={(e) => h('challan_no', e.target.value)} />}</Field>
                  <Field label="Challan date">{(a) => <Input {...a} type="date" value={head.challan_date} onChange={(e) => h('challan_date', e.target.value)} />}</Field>
                  <Field label="Cheque no">{(a) => <Input {...a} maxLength={50} value={head.cheque_no} onChange={(e) => h('cheque_no', e.target.value)} />}</Field>
                  <Field label="Bank">{(a) => <Input {...a} maxLength={100} value={head.bank_name} onChange={(e) => h('bank_name', e.target.value)} />}</Field>
                  <Field label="Remarks" className="sm:col-span-4">{(a) => <Input {...a} maxLength={500} value={head.remarks} onChange={(e) => h('remarks', e.target.value)} />}</Field>
                </div>
              )}
              {x.history.length > 0 && (
                <div className="border-t border-border pt-3">
                  <p className="mb-2 text-sm font-medium">Earlier receipts</p>
                  <ul className="divide-y divide-border text-sm">
                    {x.history.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span>{d(r.received_date)}: {fmtInt(r.qty)} x {r.item}{r.item_code ? ` (${r.item_code})` : ''}{r.bill_no ? `, bill ${r.bill_no}` : ''}</span>
                        <RowActions noun="receipt" onDelete={() => setUndo(r.id)} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setOpen(null)}>Close</Button>
                {x.lines.some((l) => l.pending > 0) && <Button type="submit" loading={saving}>Save receipt</Button>}
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDelete open={undo !== null} noun="receipt" onClose={() => setUndo(null)} onConfirm={async () => { if (undo !== null) await run(() => deleteReceipt(undo), qc, keys, 'Receipt removed'); }} />
    </div>
  );
}

/* ───────────── Direct purchases ───────────── */
export function DirectPurchaseScreen() {
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const q = useQuery({ queryKey: ['live', 'inv-direct'], queryFn: fetchDirectPurchases, enabled: ready });
  return (
    <MasterCrud<DirectPurchase>
      noun="direct purchase" note="Things bought without a purchase order. Saving adds the quantity to the item's stock; deleting takes it out again." addLabel="Add direct purchase" size="lg"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-direct', 'inv-items', 'inv-lookups']}
      emptyTitle="No direct purchases" emptyText="Record items bought straight from a vendor."
      blank={{ vendor_id: '', item_id: '', qty: '1', price: '', challan_no: '', challan_date: '', bill_no: '', bill_date: '', remarks: '' }}
      toForm={(r) => ({ vendor_id: String(r.vendor_id), item_id: String(r.item_id), qty: String(r.qty), price: String(Number(r.price)), challan_no: r.challan_no, challan_date: str(r.challan_date), bill_no: r.bill_no, bill_date: str(r.bill_date), remarks: r.remarks })}
      fields={[
        { key: 'vendor_id', label: 'Vendor', kind: 'select', required: true, options: opts(lk?.vendors, (v) => v.id, (v) => v.name) }, { key: 'item_id', label: 'Item', kind: 'select', required: true, options: opts(lk?.items, (i) => i.id, (i) => i.title) },
        { key: 'qty', label: 'Quantity', kind: 'number', required: true, min: 1 }, { key: 'price', label: 'Price per unit (₹)', kind: 'number', required: true, min: 0, step: '0.01' },
        { key: 'bill_no', label: 'Bill no', maxLength: 50 }, { key: 'bill_date', label: 'Bill date', kind: 'date' },
        { key: 'challan_no', label: 'Challan no', maxLength: 50 }, { key: 'challan_date', label: 'Challan date', kind: 'date' }, { key: 'remarks', label: 'Remarks', kind: 'textarea', maxLength: 250 },
      ]}
      columns={[
        { label: 'Item', render: (r) => <span className="font-medium text-navy">{r.item}</span> }, { label: 'Vendor', render: (r) => dash(r.vendor) }, { label: 'Qty', right: true, render: (r) => fmtInt(r.qty) },
        { label: 'Price', right: true, render: (r) => fmtMoney(Number(r.price)) }, { label: 'Amount', right: true, render: (r) => fmtMoney(Number(r.amount)) },
        { label: 'Bill', render: (r) => (r.bill_no ? `${r.bill_no}${r.bill_date ? `, ${fmtDate(r.bill_date)}` : ''}` : '-') },
      ]}
      save={saveDirectPurchase} remove={deleteDirectPurchase} minWidth="46rem"
    />
  );
}

/* ───────────── Defective items ───────────── */
export function DefectiveItemScreen() {
  const { ready } = useLive();
  const { lk } = useInvLookups();
  const q = useQuery({ queryKey: ['live', 'inv-defectives'], queryFn: fetchDefectives, enabled: ready });
  return (
    <MasterCrud<Defective>
      noun="defective item" note="Items sent for repair or replacement under warranty, and when they came back." addLabel="Add defective item" size="lg"
      rows={q.data ?? []} loading={!ready || q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} keys={['inv-defectives']}
      emptyTitle="No defective items" emptyText="Record an item that needs repair."
      blank={{ item_id: '', item_code: '', warranty_start: '', warranty_end: '', defect: '', given_to: '', expected_back: '', received_back: '', remarks: '' }}
      toForm={(r) => ({ item_id: String(r.item_id), item_code: r.item_code, warranty_start: str(r.warranty_start), warranty_end: str(r.warranty_end), defect: r.defect, given_to: r.given_to, expected_back: str(r.expected_back), received_back: str(r.received_back), remarks: r.remarks })}
      fields={[
        { key: 'item_id', label: 'Item', kind: 'select', required: true, options: opts(lk?.items, (i) => i.id, (i) => i.title) }, { key: 'item_code', label: 'Item code', maxLength: 60 },
        { key: 'warranty_start', label: 'Warranty from', kind: 'date' }, { key: 'warranty_end', label: 'Warranty to', kind: 'date' },
        { key: 'defect', label: 'Defect', kind: 'textarea', required: true, maxLength: 1000 }, { key: 'given_to', label: 'Given for repair to', maxLength: 200 },
        { key: 'expected_back', label: 'Expected back', kind: 'date' }, { key: 'received_back', label: 'Received back', kind: 'date' }, { key: 'remarks', label: 'Remarks', kind: 'textarea', maxLength: 500 },
      ]}
      columns={[
        { label: 'Item', render: (r) => <span className="font-medium text-navy">{dash(r.item ?? r.item_name)}</span> }, { label: 'Code', render: (r) => dash(r.item_code) }, { label: 'Defect', className: 'max-w-[16rem] truncate', render: (r) => r.defect },
        { label: 'Given to', render: (r) => dash(r.given_to) }, { label: 'Warranty to', render: (r) => d(r.warranty_end) }, { label: 'Expected back', render: (r) => d(r.expected_back) },
        { label: 'Status', render: (r) => <StatusBadge status={r.received_back ? 'Returned' : 'Pending'} /> },
      ]}
      save={saveDefective} remove={deleteDefective} minWidth="52rem"
    />
  );
}
