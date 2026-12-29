'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Download, IndianRupee, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { convertDoc, deleteDoc, fetchSales, payInvoice, saveDoc, type Doc, type Kind, type Line, type SalesList } from '@/services/sales';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { useRunAndReload } from '@/features/talent/use-run';

const WORDS = { quotes: ['quote', 'Valid till', 'sales order'], orders: ['sales order', 'Due date', 'invoice'], invoices: ['invoice', 'Due date', ''] } as const;
const money = (v: unknown) => Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toLocaleDateString('en-CA');

/** Sales & Marketing > Quotes, Sales Orders, Invoices: one screen, three kinds. */
export function DocumentsScreen({ kind }: { kind: Kind }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'sales', kind], queryFn: () => fetchSales(kind), enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <List kind={kind} data={q.data} />;
}

function List({ kind, data }: { kind: Kind; data: SalesList }) {
  const run = useRunAndReload(['sales']);
  const [one, , next] = WORDS[kind];
  const [edit, setEdit] = React.useState<Doc | 'new' | null>(null);
  const [paying, setPaying] = React.useState<Doc | null>(null);
  const [gone, setGone] = React.useState<Doc | null>(null);
  const [search, setSearch] = React.useState('');
  const company = new Map(data.organizations.map((o) => [o.id, o.name]));
  const rows = data.rows.filter((d) => `${d.number} ${d.subject} ${company.get(d.organization_id ?? 0) ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search" placeholder="Search number, subject, organisation" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(`${kind}.csv`, ['Number', 'Subject', 'Organisation', 'Date', 'Stage', 'Total', 'Paid'],
          rows.map((d) => [d.number, d.subject, company.get(d.organization_id ?? 0), d.issue_date, d.stage, d.total, d.paid]))}><Download />Export</Button>
        <Button onClick={() => setEdit('new')}><Plus />New {one}</Button>
      </div>
      {!rows.length ? <EmptyState title={`No ${one}s`} description="" /> : (
        <Table head={['Number', 'Subject', 'Organisation', 'Date', 'Total', ...(kind === 'invoices' ? ['Due'] : []), 'Stage', 'Actions']}>
          {rows.map((d) => (
            <tr key={d.id}>
              <Td><span className="font-medium text-navy">{d.number}</span></Td><Td>{d.subject}</Td><Td>{company.get(d.organization_id ?? 0) ?? '-'}</Td>
              <Td className="whitespace-nowrap">{fmtDate(d.issue_date)}</Td><Td className="tabular">{money(d.total)}</Td>
              {kind === 'invoices' && <Td className="tabular">{money(Number(d.total) - Number(d.paid))}</Td>}
              <Td><Badge variant={['Accepted', 'Completed', 'Paid'].includes(d.stage) ? 'success' : ['Rejected', 'Cancelled', 'Expired'].includes(d.stage) ? 'danger' : 'neutral'}>{d.stage}</Badge></Td>
              <Td className="whitespace-nowrap">
                {!Number(d.paid) && <Button variant="ghost" size="icon-sm" aria-label={`Edit ${d.number}`} onClick={() => setEdit(d)}><Pencil /></Button>}
                {next && <Button variant="ghost" size="icon-sm" aria-label={`Make a ${next} from ${d.number}`} title={`Make a ${next}`} onClick={() => run(() => convertDoc(kind, d.id))}><ArrowRight /></Button>}
                {kind === 'invoices' && Number(d.paid) < Number(d.total) && <Button variant="ghost" size="icon-sm" aria-label={`Record a payment on ${d.number}`} title="Record a payment" onClick={() => setPaying(d)}><IndianRupee /></Button>}
                {d.stage === 'Draft' && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${d.number}`} onClick={() => setGone(d)}><Trash2 /></Button>}
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {edit && <DocForm kind={kind} doc={edit === 'new' ? null : edit} data={data} onClose={() => setEdit(null)} />}
      {paying && <RecordForm title={`Payment on ${paying.number}`} description={`${money(Number(paying.total) - Number(paying.paid))} is due. This only records it.`} onClose={() => setPaying(null)}
        initial={{ paid_on: today(), amount: (Number(paying.total) - Number(paying.paid)).toFixed(2) }}
        fields={[{ key: 'amount', label: 'Amount', type: 'number', required: true }, { key: 'paid_on', label: 'Paid on', type: 'date', required: true }, { key: 'method', label: 'Method' }, { key: 'reference', label: 'Reference' }, { key: 'note', label: 'Note', type: 'area' }]}
        onSave={(values) => run(async () => payInvoice(paying.id, await values()))} />}
      <ConfirmDialog open={!!gone} onOpenChange={(o) => !o && setGone(null)} destructive title={`Delete this ${one}?`} description={gone?.number ?? ''} confirmLabel="Delete"
        onConfirm={async () => { if (gone && await run(() => deleteDoc(kind, gone.id))) setGone(null); }} />
    </Card>
  );
}

const blank: Line = { product_id: null, description: '', quantity: '1', unit_price: '', discount_percent: '', tax_percent: '' };

function DocForm({ kind, doc, data, onClose }: { kind: Kind; doc: Doc | null; data: SalesList; onClose: () => void }) {
  const run = useRunAndReload(['sales']);
  const [one, dueLabel] = WORDS[kind];
  const [v, setV] = React.useState({
    subject: doc?.subject ?? '', stage: doc && doc.stage !== 'Paid' ? doc.stage : data.stages[0], organization_id: String(doc?.organization_id ?? 0), contact_id: String(doc?.contact_id ?? 0),
    opportunity_id: String(doc?.opportunity_id ?? 0), issue_date: doc?.issue_date ?? today(), due_date: doc?.due_date ?? '', billing_address: doc?.billing_address ?? '', terms: doc?.terms ?? '',
    description: doc?.description ?? '', discount: doc?.discount ?? '', shipping: doc?.shipping ?? '', adjustment: doc?.adjustment ?? '',
  });
  const [lines, setLines] = React.useState<Line[]>(doc ? doc.lines.map(({ total: _total, ...l }) => l) : [{ ...blank }]);
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const line = (i: number, patch: Partial<Line>) => setLines((all) => all.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const net = (l: Line) => Number(l.quantity || 0) * Number(l.unit_price || 0) * (1 - Number(l.discount_percent || 0) / 100);
  const total = lines.reduce((n, l) => n + net(l) * (1 + Number(l.tax_percent || 0) / 100), 0) - Number(v.discount || 0) + Number(v.shipping || 0) + Number(v.adjustment || 0);
  const id = (x: string) => (x === '0' ? null : Number(x));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveDoc(kind, doc?.id ?? null, {
      ...v, organization_id: id(v.organization_id), contact_id: id(v.contact_id), opportunity_id: id(v.opportunity_id), due_date: v.due_date || null,
      discount: v.discount || 0, shipping: v.shipping || 0, adjustment: v.adjustment || 0,
      lines: lines.map((l) => ({ ...l, discount_percent: l.discount_percent || 0, tax_percent: l.tax_percent || 0 })),
    }));
    setBusy(false);
    if (ok) onClose();
  };
  const pick = (label: string, key: 'organization_id' | 'contact_id' | 'opportunity_id', rows: { id: number; name: string }[]) => (
    <Field label={label}>{(f) => <Select {...f} value={v[key]} onValueChange={(x) => set({ [key]: x })} options={[{ value: '0', label: 'Not set' }, ...rows.map((r) => ({ value: String(r.id), label: r.name }))]} />}</Field>
  );
  const input = (label: string, key: keyof typeof v, type = 'text', required = false) => (
    <Field label={label} required={required}>{(f) => <Input {...f} type={type} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={doc ? `Edit ${doc.number}` : `New ${one}`} description="">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {input('Subject', 'subject', 'text', true)}
            <Field label="Stage">{(f) => <Select {...f} value={v.stage} onValueChange={(stage) => set({ stage })} options={data.stages.filter((s) => s !== 'Paid').map((s) => ({ value: s, label: s }))} />}</Field>
            {pick('Organisation', 'organization_id', data.organizations)}
            {pick('Contact', 'contact_id', data.contacts.map((c) => ({ id: c.id, name: `${c.first_name ?? ''} ${c.name}`.trim() })))}
            {pick('Opportunity', 'opportunity_id', data.opportunities)}
            {input('Date', 'issue_date', 'date', true)}
            {input(dueLabel, 'due_date', 'date')}
          </div>
          {lines.map((l, i) => (
            <fieldset key={i} className="grid gap-2 rounded-control border border-border p-3 sm:grid-cols-4">
              <legend className="px-1 text-support text-text-secondary">Line {i + 1}: {money(net(l) * (1 + Number(l.tax_percent || 0) / 100))}</legend>
              <Select aria-label={`Product of line ${i + 1}`} value={String(l.product_id ?? 0)}
                onValueChange={(x) => { const p = data.products.find((r) => String(r.id) === x); line(i, { product_id: p?.id ?? null, ...(p ? { description: l.description || p.name, unit_price: l.unit_price || String(p.unit_price ?? '') } : {}) }); }}
                options={[{ value: '0', label: 'Product' }, ...data.products.map((p) => ({ value: String(p.id), label: p.name }))]} />
              <div className="sm:col-span-3"><Input aria-label={`Description of line ${i + 1}`} placeholder="Description" value={l.description} onChange={(e) => line(i, { description: e.target.value })} /></div>
              <Input aria-label={`Quantity of line ${i + 1}`} type="number" min="0" placeholder="Quantity" value={l.quantity} onChange={(e) => line(i, { quantity: e.target.value })} />
              <Input aria-label={`Unit price of line ${i + 1}`} type="number" min="0" placeholder="Unit price" value={l.unit_price} onChange={(e) => line(i, { unit_price: e.target.value })} />
              <Input aria-label={`Discount percent of line ${i + 1}`} type="number" min="0" max="100" placeholder="Discount %" value={l.discount_percent} onChange={(e) => line(i, { discount_percent: e.target.value })} />
              <Input aria-label={`Tax percent of line ${i + 1}`} type="number" min="0" max="100" placeholder="Tax %" value={l.tax_percent} onChange={(e) => line(i, { tax_percent: e.target.value })} />
              {lines.length > 1 && <Button variant="ghost" onClick={() => setLines((all) => all.filter((_, n) => n !== i))}><Trash2 />Remove</Button>}
            </fieldset>
          ))}
          <Button variant="outline" onClick={() => setLines((all) => [...all, { ...blank }])}><Plus />Add line</Button>
          <div className="grid gap-3 sm:grid-cols-3">{input('Discount (amount)', 'discount', 'number')}{input('Shipping', 'shipping', 'number')}{input('Adjustment', 'adjustment', 'number')}</div>
          <Field label="Billing address">{(f) => <Textarea {...f} rows={2} value={v.billing_address} onChange={(e) => set({ billing_address: e.target.value })} />}</Field>
          <Field label="Terms">{(f) => <Textarea {...f} rows={2} value={v.terms} onChange={(e) => set({ terms: e.target.value })} />}</Field>
          <Field label="Description">{(f) => <Textarea {...f} rows={2} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
          {doc && doc.payments.length > 0 && <div><p className="font-semibold text-navy">Payments</p>{doc.payments.map((p) => <p key={p.id} className="text-support">{fmtDate(p.paid_on)} · {money(p.amount)} {p.method} {p.reference}</p>)}</div>}
          <p className="font-semibold text-navy">Total {money(total)}</p>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!v.subject.trim() || !v.issue_date || lines.some((l) => !l.description.trim() || !Number(l.quantity) || l.unit_price === '')} onClick={save}>Save {one}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
