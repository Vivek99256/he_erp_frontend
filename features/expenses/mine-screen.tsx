'use client';
import * as React from 'react';
import { Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate } from '@/lib/mock/gen';
import { expenseDelete, expensePost, expenseSave, type Claim, type Expenses, type Line } from '@/services/expenses';
import { Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { Loaded, money, Status, unclaimed, useExpenseRun } from './shared';

/** HRIT Management > My Expenses. */
export function MyExpensesScreen() {
  return <Loaded mine>{(d) => <Mine data={d} />}</Loaded>;
}

function Mine({ data }: { data: Expenses }) {
  const run = useExpenseRun();
  const [edit, setEdit] = React.useState<Claim | 'new' | null>(null);
  const [asking, setAsking] = React.useState(false);

  return (
    <Tabs defaultValue="claims">
      <TabsList><TabsTrigger value="claims">My claims</TabsTrigger><TabsTrigger value="advances">My advances</TabsTrigger></TabsList>
      <TabsContent value="claims">
        <Card className="overflow-hidden">
          <div className="flex justify-end border-b border-border p-3"><Button onClick={() => setEdit('new')}><Plus />New claim</Button></div>
          {!data.claims.length ? <EmptyState title="No claims" description="Claim what you spent for work." /> : (
            <Table head={['Claim', 'Created', 'Lines', 'Amount', 'Status', 'Actions']}>
              {data.claims.map((c) => (
                <tr key={c.id}>
                  <Td><span className="font-medium text-navy">{c.title}</span>{c.decision_note && <span className="block text-support text-text-secondary">{c.decision_note}</span>}</Td>
                  <Td>{fmtDate(c.created_at)}</Td><Td>{c.items.length}</Td><Td className="tabular">{money(c.total_amount)}</Td><Td><Status value={c.status} /></Td>
                  <Td className="whitespace-nowrap">
                    {['draft', 'rejected'].includes(c.status) && <>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.title}`} onClick={() => setEdit(c)}><Pencil /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Submit ${c.title}`} onClick={() => run(() => expensePost(`mine/claims/${c.id}/submit`))}><Send /></Button>
                    </>}
                    {['draft', 'submitted'].includes(c.status) && <Button variant="ghost" size="icon-sm" aria-label={`Cancel ${c.title}`} onClick={() => run(() => expensePost(`mine/claims/${c.id}/cancel`))}><X /></Button>}
                    {c.status === 'draft' && <Button variant="ghost" size="icon-sm" aria-label={`Delete ${c.title}`} onClick={() => run(() => expensePost(`mine/claims/${c.id}/delete`))}><Trash2 /></Button>}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </TabsContent>
      <TabsContent value="advances">
        <Card className="overflow-hidden">
          <div className="flex justify-end border-b border-border p-3"><Button onClick={() => setAsking(true)}><Plus />Request advance</Button></div>
          {!data.advances.length ? <EmptyState title="No advances" description="" /> : (
            <Table head={['Purpose', 'Requested', 'Amount', 'Unclaimed', 'Status', 'Actions']}>
              {data.advances.map((a) => (
                <tr key={a.id}>
                  <Td><span className="font-medium text-navy">{a.purpose}</span>{a.decision_note && <span className="block text-support text-text-secondary">{a.decision_note}</span>}</Td>
                  <Td>{fmtDate(a.created_at)}</Td><Td className="tabular">{money(a.advance_amount)}</Td><Td className="tabular">{money(unclaimed(a))}</Td><Td><Status value={a.status} /></Td>
                  <Td>{a.status === 'requested' && <Button variant="ghost" size="icon-sm" aria-label={`Cancel ${a.purpose}`} onClick={() => run(() => expenseDelete(`mine/advances/${a.id}`))}><X /></Button>}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </TabsContent>
      {edit && <ClaimForm claim={edit === 'new' ? null : edit} data={data} onClose={() => setEdit(null)} />}
      {asking && <RecordForm title="Request an advance" onClose={() => setAsking(false)} onSave={(values) => run(async () => expensePost('mine/advances', await values()))}
        fields={[{ key: 'purpose', label: 'Purpose', required: true }, { key: 'advance_amount', label: 'Amount', type: 'number', required: true }, { key: 'needed_by', label: 'Needed by', type: 'date' }, { key: 'note', label: 'Notes', type: 'area' }]} />}
    </Tabs>
  );
}

const blank = { category_id: 0, expense_date: '', amount: '', description: '', receipt_ref: '' };

function ClaimForm({ claim, data, onClose }: { claim: Claim | null; data: Expenses; onClose: () => void }) {
  const run = useExpenseRun();
  const [title, setTitle] = React.useState(claim?.title ?? '');
  const [notes, setNotes] = React.useState(claim?.description ?? '');
  const [lines, setLines] = React.useState<Line[]>(claim ? claim.items.map((i) => ({ ...i })) : [{ ...blank }]);
  const [advance, setAdvance] = React.useState(claim?.advance_id ? String(claim.advance_id) : '0');
  const [adjusted, setAdjusted] = React.useState(claim?.advance_id ? claim.advance_adjusted : '');
  const [busy, setBusy] = React.useState(false);
  const set = (i: number, patch: Partial<Line>) => setLines((all) => all.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((n, l) => n + Number(l.amount || 0), 0);
  const usable = data.advances.filter((a) => unclaimed(a) > 0);
  const incomplete = !title.trim() || lines.some((l) => !l.category_id || !l.expense_date || !Number(l.amount));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => expenseSave('mine/claims', claim?.id ?? null, {
      title: title.trim(), description: notes || null, advance_id: advance === '0' ? null : Number(advance), advance_adjusted: advance === '0' ? null : Number(adjusted || 0),
      items: lines.map((l) => ({ ...l, description: l.description || null, receipt_ref: l.receipt_ref || null })),
    }));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={claim ? 'Edit claim' : 'New claim'} description="Saved as a draft. Submit it when it is complete.">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <Field label="Title" required>{(f) => <Input {...f} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
          <Field label="Notes">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
          {lines.map((l, i) => (
            <fieldset key={i} className="grid gap-2 rounded-control border border-border p-3 sm:grid-cols-3">
              <legend className="px-1 text-support text-text-secondary">Line {i + 1}</legend>
              <Select aria-label={`Category of line ${i + 1}`} value={String(l.category_id)} onValueChange={(v) => set(i, { category_id: Number(v) })}
                options={[{ value: '0', label: 'Category' }, ...data.categories.filter((c) => Number(c.status) || c.id === l.category_id).map((c) => ({ value: String(c.id), label: c.name }))]} />
              <Input aria-label={`Date of line ${i + 1}`} type="date" value={l.expense_date} onChange={(e) => set(i, { expense_date: e.target.value })} />
              <Input aria-label={`Amount of line ${i + 1}`} type="number" min="0" step="0.01" placeholder="Amount" value={l.amount} onChange={(e) => set(i, { amount: e.target.value })} />
              <Input aria-label={`Description of line ${i + 1}`} placeholder="Description" value={l.description ?? ''} onChange={(e) => set(i, { description: e.target.value })} />
              <Input aria-label={`Bill reference of line ${i + 1}`} placeholder="Bill reference" value={l.receipt_ref ?? ''} onChange={(e) => set(i, { receipt_ref: e.target.value })} />
              {lines.length > 1 && <Button variant="ghost" onClick={() => setLines((all) => all.filter((_, n) => n !== i))}><Trash2 />Remove</Button>}
            </fieldset>
          ))}
          <Button variant="outline" disabled={lines.length >= 100} onClick={() => setLines((all) => [...all, { ...blank }])}><Plus />Add line</Button>
          {usable.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Settle against an advance">{(f) => <Select {...f} value={advance} onValueChange={setAdvance}
                options={[{ value: '0', label: 'None' }, ...usable.map((a) => ({ value: String(a.id), label: `${a.purpose} (${money(unclaimed(a))} left)` }))]} />}</Field>
              {advance !== '0' && <Field label="Amount to use">{(f) => <Input {...f} type="number" min="0" step="0.01" value={adjusted} onChange={(e) => setAdjusted(e.target.value)} />}</Field>}
            </div>
          )}
          <p className="font-semibold text-navy">Total {money(total)}</p>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={incomplete} onClick={save}>Save claim</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
