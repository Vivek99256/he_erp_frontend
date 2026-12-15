'use client';
import * as React from 'react';
import { Download, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { fmtMoney } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { INSTITUTION, rupeesInWords } from '@/features/finance/data';
import type { PayEmployee } from './payroll-data';

const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  .payslip-print, .payslip-print * { visibility: visible !important; }
  .payslip-print { position: absolute !important; left: 0; top: 0; width: 100% !important; border: 0 !important; box-shadow: none !important; }
  [role="dialog"] { position: static !important; transform: none !important; max-height: none !important; overflow: visible !important; }
}`;

/** Printable payslip for one employee and month. */
export function PayslipSheet({ emp, month }: { emp: PayEmployee; month: string }) {
  const earnings: [string, number][] = [['Basic pay', emp.basic], ['House rent allowance', emp.hra], ['Conveyance allowance', emp.conveyance], ['Special allowance', emp.special]];
  const deductions: [string, number][] = [['Provident fund (employee)', emp.pf], ['ESI (employee)', emp.esi], ['Professional tax', emp.pt], ['Income tax (TDS)', emp.tds], [`Loss of pay (${emp.lopDays} days)`, emp.lop]];
  const rows = Math.max(earnings.length, deductions.length);
  return (
    <>
      <style>{PRINT_CSS}</style>
      <article className="payslip-print rounded-card border border-border bg-surface p-5 text-sm sm:p-6" aria-label={`Payslip for ${emp.name}, ${month}`}>
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div><p className="text-card-title text-navy">{INSTITUTION.name}</p><p className="text-support text-text-secondary">{INSTITUTION.address}</p></div>
          <div className="text-right"><p className="text-section text-navy">Payslip</p><p className="text-support text-text-secondary">For the month of {month}</p></div>
        </header>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 py-4 sm:grid-cols-2">
          <Meta label="Employee" value={emp.name} strong /><Meta label="Employee ID" value={emp.empId} />
          <Meta label="Designation" value={emp.designation} /><Meta label="Department" value={emp.dept} />
          <Meta label="PAN" value={emp.pan} /><Meta label="UAN" value={emp.uan} />
          <Meta label="Bank account" value={emp.account} /><Meta label="Days paid" value={`${emp.paidDays} of ${emp.daysInMonth}`} />
        </dl>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left">
            <thead><tr className="border-y border-border bg-background text-support text-text-secondary"><th className="px-3 py-2 font-medium">Earnings</th><th className="px-3 py-2 text-right font-medium">Amount</th><th className="border-l border-border px-3 py-2 font-medium">Deductions</th><th className="px-3 py-2 text-right font-medium">Amount</th></tr></thead>
            <tbody>
              {Array.from({ length: rows }, (_, i) => (
                <tr key={i} className="border-b border-border">
                  <td className="px-3 py-2">{earnings[i]?.[0] ?? ''}</td><td className="px-3 py-2 text-right tabular">{earnings[i] ? fmtMoney(earnings[i][1]) : ''}</td>
                  <td className="border-l border-border px-3 py-2">{deductions[i]?.[0] ?? ''}</td><td className="px-3 py-2 text-right tabular">{deductions[i] ? fmtMoney(deductions[i][1]) : ''}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold text-navy"><td className="px-3 py-2">Gross earnings</td><td className="px-3 py-2 text-right tabular">{fmtMoney(emp.gross)}</td><td className="border-l border-border px-3 py-2">Total deductions</td><td className="px-3 py-2 text-right tabular">{fmtMoney(emp.deductions)}</td></tr></tfoot>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-primary-soft px-4 py-3 text-navy"><span className="font-semibold">Net pay</span><span className="tabular text-xl font-bold">{fmtMoney(emp.net)}</span></div>
        <p className="mt-2 text-support text-text-secondary">In words: <span className="font-medium text-foreground">{rupeesInWords(emp.net)}</span></p>
        <p className="mt-2 text-support text-text-secondary">Employer contribution this month: provident fund {fmtMoney(emp.employerPf)}{emp.employerEsi ? `, ESI ${fmtMoney(emp.employerEsi)}` : ''}.</p>
        <p className="mt-6 text-support text-text-secondary">This is a computer-generated payslip and does not need a signature.</p>
      </article>
    </>
  );
}

function Meta({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex items-baseline justify-between gap-3 sm:block"><dt className="text-support text-text-secondary">{label}</dt><dd className={strong ? 'font-semibold' : 'tabular'}>{value}</dd></div>;
}

export function PayslipDialog({ emp, month, onClose }: { emp: PayEmployee | null; month: string; onClose: () => void }) {
  return (
    <Dialog open={!!emp} onOpenChange={(o) => { if (!o) onClose(); }}>
      {emp && (
        <DialogContent size="lg" title="Payslip preview" description={`${emp.name}, ${month}`}
          footer={<>
            <Button variant="outline" onClick={onClose}>Close</Button>
            <Button variant="outline" onClick={() => toast.success('Payslip downloaded', `${emp.empId} ${month} (sample)`)}><Download />Download</Button>
            <Button onClick={() => window.print()}><Printer />Print payslip</Button>
          </>}>
          <PayslipSheet emp={emp} month={month} />
        </DialogContent>
      )}
    </Dialog>
  );
}
