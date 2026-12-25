'use client';
import * as React from 'react';
import { Mail, Printer } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { fmtDate, fmtMoney } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { INSTITUTION, rupeesInWords, type ReceiptData } from './data';

/** Print rules: only the element with .receipt-print is visible on paper (the dialog chrome and page are hidden). */
const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  .receipt-print, .receipt-print * { visibility: visible !important; }
  .receipt-print { position: absolute !important; left: 0; top: 0; width: 100% !important; border: 0 !important; box-shadow: none !important; }
  [role="dialog"] { position: static !important; transform: none !important; max-height: none !important; overflow: visible !important; }
}`;

/** The printable fee receipt. Amounts shown here were calculated and validated by the server when the receipt was issued. */
export function ReceiptSheet({ receipt }: { receipt: ReceiptData }) {
  const cancelled = receipt.status === 'Cancelled';
  const gross = receipt.lines.reduce((a, l) => a + l.amount, 0) + receipt.fine;
  return (
    <>
      <style>{PRINT_CSS}</style>
      <article className="receipt-print rounded-card border border-border bg-surface p-5 text-sm text-foreground sm:p-6" aria-label={`Fee receipt ${receipt.no}`}>
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="text-card-title text-navy">{INSTITUTION.name}</p>
            <p className="text-support text-text-secondary">{INSTITUTION.address}</p>
            <p className="text-support text-text-secondary">{INSTITUTION.affiliation}</p>
          </div>
          <div className="text-right">
            <p className="text-section text-navy">Fee receipt</p>
            <p className="text-support text-text-secondary">Academic year {receipt.academicYear}</p>
            <div className="mt-1 flex justify-end"><StatusBadge status={receipt.status} /></div>
          </div>
        </header>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 py-4 sm:grid-cols-2">
          <Meta label="Receipt no" value={receipt.no} strong />
          <Meta label="Receipt date" value={fmtDate(receipt.date)} />
          <Meta label="Student" value={receipt.student.name} />
          <Meta label="Enrolment no" value={receipt.student.enrollment} />
          <Meta label="Programme" value={receipt.student.program} />
          <Meta label="Semester and division" value={`Semester ${receipt.student.semester}, division ${receipt.student.division}`} />
        </dl>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[26.25rem] border-collapse text-left">
            <thead><tr className="border-y border-border bg-background text-support text-text-secondary"><th className="px-3 py-2 font-medium">Sr</th><th className="px-3 py-2 font-medium">Fee head</th><th className="px-3 py-2 font-medium">Instalment</th><th className="px-3 py-2 text-right font-medium">Amount</th></tr></thead>
            <tbody>
              {receipt.lines.map((l, i) => <tr key={`${l.head}-${l.instalment}-${i}`} className="border-b border-border"><td className="px-3 py-2 tabular">{i + 1}</td><td className="px-3 py-2">{l.head}</td><td className="px-3 py-2">{l.instalment}</td><td className="px-3 py-2 text-right tabular">{fmtMoney(l.amount)}</td></tr>)}
              {receipt.fine > 0 && <tr className="border-b border-border"><td className="px-3 py-2 tabular">{receipt.lines.length + 1}</td><td className="px-3 py-2" colSpan={2}>Late fine</td><td className="px-3 py-2 text-right tabular">{fmtMoney(receipt.fine)}</td></tr>}
            </tbody>
            <tfoot>
              {(receipt.concession > 0 || receipt.fine > 0) && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-text-secondary">Sub-total</td><td className="px-3 py-1.5 text-right tabular">{fmtMoney(gross)}</td></tr>}
              {receipt.concession > 0 && <tr><td colSpan={3} className="px-3 py-1.5 text-right text-text-secondary">Concession{receipt.concessionReason ? ` (${receipt.concessionReason})` : ''}</td><td className="px-3 py-1.5 text-right tabular">- {fmtMoney(receipt.concession)}</td></tr>}
              <tr className="border-t border-border"><td colSpan={3} className="px-3 py-2 text-right font-semibold text-navy">Amount received</td><td className="px-3 py-2 text-right font-semibold tabular text-navy">{fmtMoney(receipt.total)}</td></tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-3 text-support text-text-secondary">Amount in words: <span className="font-medium text-foreground">{rupeesInWords(receipt.total)}</span></p>

        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-border pt-3 sm:grid-cols-2">
          <Meta label="Payment mode" value={receipt.mode} />
          {receipt.reference && <Meta label={receipt.mode === 'UPI' ? 'UPI reference (UTR)' : receipt.mode === 'POS' ? 'Approval code' : `${receipt.mode} no`} value={receipt.reference} />}
          {receipt.bank && <Meta label="Bank" value={receipt.bank} />}
          <Meta label="Collected by" value={receipt.collectedBy} />
          {receipt.balanceAfter !== undefined && <Meta label="Balance after this receipt" value={fmtMoney(receipt.balanceAfter)} />}
          {receipt.remarks && <Meta label="Remarks" value={receipt.remarks} />}
        </dl>

        {cancelled && <p className="mt-3 rounded-control border border-danger/30 bg-danger/5 px-3 py-2 text-support text-danger-fg">This receipt has been cancelled. It is not valid proof of payment.</p>}

        <footer className="mt-8 flex items-end justify-between gap-4 text-support text-text-secondary">
          <p>Cheque and DD receipts are subject to realisation. Fees once paid are non-transferable.</p>
          <p className="shrink-0 border-t border-border pt-1 text-center">Authorised signatory</p>
        </footer>
      </article>
    </>
  );
}

function Meta({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-support text-text-secondary">{label}</dt><dd className={strong ? 'font-semibold tabular text-primary' : 'tabular'}>{value}</dd></div>;
}

/** Receipt preview dialog with Print and Email actions. */
export function ReceiptDialog({ receipt, onClose }: { receipt: ReceiptData | null; onClose: () => void }) {
  return (
    <Dialog open={!!receipt} onOpenChange={(o) => { if (!o) onClose(); }}>
      {receipt && (
        <DialogContent size="lg" title="Receipt preview" description={`${receipt.no} for ${receipt.student.name}`}
          footer={<>
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button variant="outline" onClick={() => toast.success('Receipt emailed', `Sent to the guardian of ${receipt.student.name} (sample)`)}><Mail />Email receipt</Button>
            <Button onClick={() => window.print()}><Printer />Print receipt</Button>
          </>}>
          <ReceiptSheet receipt={receipt} />
        </DialogContent>
      )}
    </Dialog>
  );
}
