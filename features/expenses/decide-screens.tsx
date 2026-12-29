'use client';
import * as React from 'react';
import { Check, IndianRupee, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import { expensePost, type Claim, type Expenses } from '@/services/expenses';
import { Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { Loaded, money, Status, unclaimed, useExpenseRun } from './shared';

type Step = { kind: 'claims' | 'advances'; id: number; action: 'approve' | 'reject' | 'pay'; who: string };

/** The approve, reject and pay buttons of one row, with the note or payment reference they ask for. */
function useDecision() {
  const run = useExpenseRun();
  const [step, setStep] = React.useState<Step | null>(null);
  const buttons = (kind: Step['kind'], id: number, who: string, status: string, waiting: string, own?: boolean) => {
    if (own) return <span className="text-support text-text-secondary">Your own</span>;
    const button = (action: Step['action'], label: string, icon: React.ReactNode) => <Button variant="ghost" size="icon-sm" aria-label={`${label} ${who}`} onClick={() => setStep({ kind, id, action, who })}>{icon}</Button>;
    return <>{status === waiting && <>{button('approve', 'Approve', <Check />)}{button('reject', 'Reject', <X />)}</>}{status === 'approved' && button('pay', 'Mark as paid', <IndianRupee />)}</>;
  };
  const dialog = step && <RecordForm title={`${step.action === 'pay' ? 'Mark as paid' : step.action === 'approve' ? 'Approve' : 'Reject'}: ${step.who}`} onClose={() => setStep(null)}
    fields={step.action === 'pay' ? [{ key: 'payment_reference', label: 'Payment reference' }] : [{ key: 'note', label: 'Note', type: 'area' }]}
    onSave={(values) => run(async () => expensePost(`${step.kind}/${step.id}/decision`, { ...(await values()), action: step.action }))} />;
  return { buttons, dialog };
}

/** HRIT Management > Expense Approvals. */
export function ExpenseApprovalsScreen() {
  return <Loaded>{(d) => <Approvals claims={d.claims} categories={d.categories} />}</Loaded>;
}

function Approvals({ claims, categories }: { claims: Claim[]; categories: Expenses['categories'] }) {
  const { buttons, dialog } = useDecision();
  const name = new Map(categories.map((c) => [c.id, c.name]));
  return (
    <Card className="overflow-hidden">
      {!claims.length ? <EmptyState title="No claims" description="Submitted claims show here." /> : (
        <Table head={['Employee', 'Claim', 'Submitted', 'Amount', 'Status', 'Actions']}>
          {claims.map((c) => (
            <tr key={c.id}>
              <Td><span className="font-medium text-navy">{c.employee}</span></Td>
              <Td>{c.title}
                <details className="text-support text-text-secondary"><summary className="cursor-pointer">{c.items.length} line(s)</summary>
                  {c.items.map((i, n) => <p key={n}>{fmtDate(i.expense_date)} · {name.get(i.category_id) ?? '-'} · {money(i.amount)}{i.receipt_ref ? ` · bill ${i.receipt_ref}` : ''}{i.description ? ` · ${i.description}` : ''}</p>)}
                  {Number(c.advance_adjusted) > 0 && <p>From advance: {money(c.advance_adjusted)}</p>}
                </details>
              </Td>
              <Td>{c.submitted_at ? fmtDate(c.submitted_at) : '-'}</Td><Td className="tabular">{money(c.total_amount)}</Td><Td><Status value={c.status} /></Td>
              <Td className="whitespace-nowrap">{buttons('claims', c.id, `${c.employee}, ${c.title}`, c.status, 'submitted', c.own)}</Td>
            </tr>
          ))}
        </Table>
      )}
      {dialog}
    </Card>
  );
}

/** HRIT Management > Employee Advances. */
export function AdvancesScreen() {
  return <Loaded>{(d) => <Advances data={d} />}</Loaded>;
}

function Advances({ data }: { data: Expenses }) {
  const { buttons, dialog } = useDecision();
  return (
    <Card className="overflow-hidden">
      {!data.advances.length ? <EmptyState title="No advances" description="Requests made from My Expenses show here." /> : (
        <Table head={['Employee', 'Advance', 'Requested', 'Amount', 'Unclaimed', 'Status', 'Actions']}>
          {data.advances.map((a) => (
            <tr key={a.id}>
              <Td><span className="font-medium text-navy">{a.employee}</span></Td>
              <Td>{a.purpose}<span className="block text-support text-text-secondary">{[a.needed_by ? `needed by ${fmtDate(a.needed_by)}` : '', a.note].filter(Boolean).join(' · ')}</span></Td>
              <Td>{fmtDate(a.created_at)}</Td><Td className="tabular">{money(a.advance_amount)}</Td><Td className="tabular">{money(unclaimed(a))}</Td><Td><Status value={a.status} /></Td>
              <Td className="whitespace-nowrap">{buttons('advances', a.id, `${a.employee}, ${a.purpose}`, a.status, 'requested', a.own)}</Td>
            </tr>
          ))}
        </Table>
      )}
      {dialog}
    </Card>
  );
}
