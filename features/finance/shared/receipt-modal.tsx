'use client';
import * as React from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { FeeReceiptPrintData } from '@/services/fees';

/** Removes anything that could run before the backend-supplied receipt HTML is rendered or printed. */
function safeHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,iframe,object,embed,form,input,button,link,meta,base,svg,math').forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => Array.from(el.attributes).forEach((a) => {
    const value = a.value.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
    if (a.name.startsWith('on') || /^(javascript|vbscript|data:text)/.test(value)) el.removeAttribute(a.name);
  }));
  return doc.body.innerHTML;
}

/** Exact legacy Fee Receipt format (matching college_fees_collect_controller.php). */
export function LegacyFeeReceiptModal({
  receipt,
  onClose,
}: {
  receipt: FeeReceiptPrintData | null;
  onClose: () => void;
}) {
  const receiptRef = React.useRef<HTMLDivElement>(null);
  const formattedDate = receipt?.receiptdate
    ? receipt.receiptdate.split('-').reverse().join('-')
    : '-';

  const handlePrint = () => {
    if (!receipt) return;
    const html = receipt.receipt_html ? safeHtml(receipt.receipt_html) : receiptRef.current?.innerHTML;
    if (!html) return;
    const frame = document.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.right = '0';
    frame.style.bottom = '0';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    document.body.appendChild(frame);

    const doc = frame.contentDocument || frame.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(frame);
      return;
    }

    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Fee Receipt #${receipt.receipt_no}</title>
  <style>
    @page { size: A5 landscape; margin: 8mm; }
    body { margin: 0; padding: 0; background: #fff; font-family: Arial, Helvetica, sans-serif; }
    ${receipt.receipt_css ?? ''}
  </style>
</head>
<body>${html}</body>
</html>`);
    doc.close();
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(frame)) document.body.removeChild(frame);
    }, 1000);
  };

  return (
    <Dialog open={receipt !== null} onOpenChange={(o) => !o && onClose()}>
      {receipt && (
        <DialogContent title={`Fee Receipt #${receipt.receipt_no}`} size="lg">
          <div className="space-y-4">
            {receipt.receipt_html ? (
              <div className="theme-paper overflow-x-auto bg-white p-2">
                {receipt.receipt_css && <style dangerouslySetInnerHTML={{ __html: receipt.receipt_css }} />}
                <div ref={receiptRef} dangerouslySetInnerHTML={{ __html: safeHtml(receipt.receipt_html) }} />
              </div>
            ) : (
              <div ref={receiptRef} className="theme-paper rounded-control border-2 border-navy/30 bg-white p-5 text-[0.8125rem] text-foreground">
                <div className="border-b-2 border-double border-border pb-3 text-center">
                  {receipt.header.line_1 && <p className="text-base font-bold uppercase text-navy">{receipt.header.line_1}</p>}
                  {receipt.header.line_2 && <p className="text-xs font-semibold text-foreground">{receipt.header.line_2}</p>}
                  {receipt.header.line_3 && <p className="text-xs text-text-secondary">{receipt.header.line_3}</p>}
                  {receipt.header.line_4 && <p className="text-xs text-text-secondary">{receipt.header.line_4}</p>}
                  <p className="mt-2 inline-block border border-border bg-background px-4 py-0.5 text-xs font-bold uppercase tracking-wider text-navy">
                    Fee Receipt
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-y-1.5 text-xs">
                  <div>Edu Year : <strong>{receipt.edu_year}</strong></div>
                  <div className="text-right">Receipt No. : <strong>{receipt.receipt_no}</strong></div>
                  <div>
                    Std/Div. :{' '}
                    <strong>
                      {receipt.standard_name || '-'}
                      {receipt.division_name ? ` / ${receipt.division_name}` : ''}
                    </strong>
                  </div>
                  <div className="text-right">Date : <strong>{formattedDate}</strong></div>
                  <div>Name : <strong>{receipt.student_name}</strong></div>
                  <div className="text-right">Enrolment No. : <strong>{receipt.enrollment_no || '-'}</strong></div>
                </div>

                <table className="mt-3 w-full border-collapse border border-border text-xs tabular">
                  <thead>
                    <tr className="bg-background">
                      <th className="border border-border px-3 py-1.5 text-left font-semibold text-navy">Fee Description</th>
                      <th className="w-36 border border-border px-3 py-1.5 text-right font-semibold text-navy">Received (Rs.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-border px-3 py-1.5">Tuition Fees</td>
                      <td className="border border-border px-3 py-1.5 text-right">{receipt.amount.toLocaleString()}</td>
                    </tr>
                    {receipt.fine > 0 && (
                      <tr>
                        <td className="border border-border px-3 py-1.5">Fine / Late Fee</td>
                        <td className="border border-border px-3 py-1.5 text-right">{receipt.fine.toLocaleString()}</td>
                      </tr>
                    )}
                    {receipt.discount > 0 && (
                      <tr>
                        <td className="border border-border px-3 py-1.5">Discount</td>
                        <td className="border border-border px-3 py-1.5 text-right">-{receipt.discount.toLocaleString()}</td>
                      </tr>
                    )}
                    <tr className="bg-background/60 font-bold">
                      <td className="border border-border px-3 py-1.5 text-right">Total</td>
                      <td className="border border-border px-3 py-1.5 text-right">₹{receipt.net_total.toLocaleString()}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="mt-3 space-y-1 text-xs">
                  <p>
                    <strong>In Words : </strong>
                    <span>{receipt.in_words}</span>
                  </p>
                  <p>
                    <strong>Payment By : </strong>
                    <span className="underline">{receipt.payment_mode}</span>
                    {receipt.bank_name ? ` ${receipt.bank_name.toUpperCase()}` : ''}
                    {receipt.cheque_no ? ` - ${receipt.cheque_no}` : ''}
                  </p>
                  {receipt.remarks && (
                    <p>
                      <strong>Remarks : </strong>
                      <span>{receipt.remarks}</span>
                    </p>
                  )}
                </div>

                <div className="mt-6 flex items-end justify-between border-t border-border pt-3 text-[0.6875rem]">
                  <span className="font-semibold text-text-secondary">THIS IS COMPUTER GENERATED RECEIPT.</span>
                  <span className="border-t border-foreground/40 px-4 pt-1 font-medium">Signature</span>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 print:hidden">
              <Button type="button" variant="outline" onClick={onClose}>Close</Button>
              <Button type="button" onClick={handlePrint}>
                <Printer className="size-3.5" />
                Print Receipt
              </Button>
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
