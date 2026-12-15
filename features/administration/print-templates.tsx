'use client';
import * as React from 'react';
import { Code2, Eye, Printer } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { StatusBadge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { fmtDate, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';

type Kind = 'receipt' | 'hallticket' | 'marksheet' | 'idcard';
const TEMPLATES: { kind: Kind; title: string; module: string; legacy: string; updated: string; status: string; use: string }[] = [
  { kind: 'receipt', title: 'Fee receipt', module: 'Fees', legacy: 'fees receipt blade, tbltemplate_master', updated: '2026-06-02', status: 'Active', use: 'Printed on every fee collection and duplicate receipt.' },
  { kind: 'hallticket', title: 'Hall ticket', module: 'Examination', legacy: 'exam hall ticket (no template table)', updated: '2026-07-18', status: 'Draft', use: 'Issued before each exam. A proposed layout, hall tickets are a gap in he_erp.' },
  { kind: 'marksheet', title: 'Marksheet', module: 'Examination', legacy: 'template_result/, result/new_result', updated: '2026-05-21', status: 'Active', use: 'Semester marksheet with grade and credit totals.' },
  { kind: 'idcard', title: 'ID card', module: 'Students and staff', legacy: 'teacher_icard/, student ID card views', updated: '2026-06-24', status: 'Active', use: 'CR80 card, printed in batches from the student list.' },
];

const Line = ({ w = 'w-full', strong }: { w?: string; strong?: boolean }) => <span className={`block h-1.5 rounded-full ${strong ? 'bg-text-secondary/60' : 'bg-border'} ${w}`} />;

/** Wireframe used for the small thumbnails. */
function Thumb({ kind }: { kind: Kind }) {
  if (kind === 'idcard') return (
    <div className="mx-auto flex h-36 w-24 flex-col items-center gap-1.5 rounded-control border border-border bg-surface p-2">
      <span className="h-3 w-full rounded-sm bg-primary" aria-hidden />
      <span className="size-9 rounded-full bg-primary-soft" aria-hidden /><Line w="w-14" strong /><Line w="w-10" />
      <span className="mt-auto flex w-full items-end justify-between"><span className="size-7 rounded-sm border border-border bg-background" aria-hidden /><Line w="w-8" /></span>
    </div>
  );
  return (
    <div className="mx-auto flex h-36 w-28 flex-col gap-1.5 rounded-control border border-border bg-surface p-2.5">
      <div className="flex items-center gap-1.5"><span className="size-5 rounded-sm bg-primary" aria-hidden /><span className="flex-1 space-y-1"><Line strong /><Line w="w-2/3" /></span></div>
      <span className="h-px w-full bg-border" aria-hidden />
      <Line w="w-3/4" /><Line w="w-1/2" />
      <div className="mt-1 space-y-1 rounded-sm bg-background p-1.5">{[0, 1, 2, 3].map((i) => <Line key={i} w={i % 2 ? 'w-4/5' : 'w-full'} />)}</div>
      <span className="mt-auto flex justify-between"><Line w="w-8" /><Line w="w-8" strong /></span>
    </div>
  );
}

const INSTITUTE = 'EduVanta Institute of Technology';
const ADDRESS = 'Campus Road, Near Vastrapur Lake, Ahmedabad 380015';
function Header({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-border pb-3">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-control bg-primary text-sm font-bold text-primary-foreground" aria-hidden>EIT</span>
      <div className="min-w-0 flex-1"><p className="font-bold text-navy">{INSTITUTE}</p><p className="text-support text-text-secondary">{ADDRESS}</p></div>
      <p className="text-right text-sm font-semibold uppercase tracking-wide text-primary">{title}</p>
    </div>
  );
}
const Row = ({ l, v }: { l: string; v: string }) => <div className="flex gap-2 text-sm"><dt className="w-32 shrink-0 text-text-secondary">{l}</dt><dd className="font-medium">{v}</dd></div>;

/** Full sample layouts shown in the preview dialog. Static markup, replace values come from the template variables. */
function Sheet({ kind }: { kind: Kind }) {
  if (kind === 'receipt') {
    const lines: [string, number][] = [['Tuition fee, Term 1', 62500], ['Examination fee', 2500], ['Library fee', 1500], ['Development fund', 5000]];
    const total = lines.reduce((a, [, v]) => a + v, 0);
    return (
      <div className="space-y-4 rounded-card border border-border bg-surface p-5">
        <Header title="Fee receipt" />
        <dl className="grid gap-1.5 sm:grid-cols-2"><Row l="Receipt no" v="RCP-26412" /><Row l="Date" v={fmtDate('2026-08-12')} /><Row l="Student" v="Aarav Sharma" /><Row l="Enrolment no" v="EIT269001" /><Row l="Program" v="B.Tech CSE, Semester 3" /><Row l="Payment mode" v="UPI" /></dl>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-secondary"><th className="py-1.5 font-medium">Fee head</th><th className="py-1.5 text-right font-medium">Amount</th></tr></thead>
          <tbody>{lines.map(([h, v]) => <tr key={h} className="border-b border-border"><td className="py-1.5">{h}</td><td className="tabular py-1.5 text-right">{fmtMoney(v)}</td></tr>)}<tr><td className="py-2 font-semibold">Total received</td><td className="tabular py-2 text-right font-semibold">{fmtMoney(total)}</td></tr></tbody></table>
        <p className="text-support text-text-secondary">Received with thanks. Fees once paid are not refundable except as per the institute policy.</p>
        <div className="flex justify-between pt-6 text-support text-text-secondary"><span>Cashier</span><span>Authorised signatory</span></div>
      </div>
    );
  }
  if (kind === 'hallticket') {
    const rows = [['CS301', 'Data Structures', '2026-09-14', '10:00 to 13:00', 'Block A - 204'], ['CS303', 'Operating Systems', '2026-09-16', '10:00 to 13:00', 'Block A - 204'], ['MA301', 'Engineering Mathematics', '2026-09-18', '10:00 to 13:00', 'Block B - 12']];
    return (
      <div className="space-y-4 rounded-card border border-border bg-surface p-5">
        <Header title="Hall ticket" />
        <div className="flex items-start gap-4"><dl className="flex-1 space-y-1.5"><Row l="Exam" v="Mid-term examination, September 2026" /><Row l="Student" v="Aarav Sharma" /><Row l="Enrolment no" v="EIT269001" /><Row l="Seat no" v="S-30417" /></dl><Avatar name="Aarav Sharma" size="lg" /></div>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-secondary"><th className="py-1.5 font-medium">Code</th><th className="py-1.5 font-medium">Subject</th><th className="py-1.5 font-medium">Date</th><th className="py-1.5 font-medium">Time</th><th className="py-1.5 font-medium">Room</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-b border-border"><td className="py-1.5 tabular">{r[0]}</td><td className="py-1.5">{r[1]}</td><td className="py-1.5 tabular">{fmtDate(r[2])}</td><td className="py-1.5 tabular">{r[3]}</td><td className="py-1.5">{r[4]}</td></tr>)}</tbody></table>
        <p className="text-support text-text-secondary">Carry this ticket and your college ID card. Mobile phones are not allowed in the hall.</p>
        <div className="flex justify-between pt-6 text-support text-text-secondary"><span>Student signature</span><span>Controller of examinations</span></div>
      </div>
    );
  }
  if (kind === 'marksheet') {
    const rows: [string, number, number, string, number][] = [['Data Structures', 82, 100, 'A', 4], ['Operating Systems', 74, 100, 'B+', 4], ['Engineering Mathematics', 68, 100, 'B', 3], ['Digital Electronics', 79, 100, 'B+', 3], ['Database Systems', 88, 100, 'A+', 4]];
    return (
      <div className="space-y-4 rounded-card border border-border bg-surface p-5">
        <Header title="Marksheet" />
        <dl className="grid gap-1.5 sm:grid-cols-2"><Row l="Student" v="Aarav Sharma" /><Row l="Enrolment no" v="EIT269001" /><Row l="Program" v="B.Tech CSE" /><Row l="Semester" v="3, April 2026 examination" /></dl>
        <table className="w-full text-sm"><thead><tr className="border-b border-border text-left text-text-secondary"><th className="py-1.5 font-medium">Subject</th><th className="py-1.5 text-right font-medium">Marks</th><th className="py-1.5 text-right font-medium">Out of</th><th className="py-1.5 text-center font-medium">Grade</th><th className="py-1.5 text-right font-medium">Credits</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]} className="border-b border-border"><td className="py-1.5">{r[0]}</td><td className="tabular py-1.5 text-right">{r[1]}</td><td className="tabular py-1.5 text-right">{r[2]}</td><td className="py-1.5 text-center font-medium">{r[3]}</td><td className="tabular py-1.5 text-right">{r[4]}</td></tr>)}</tbody></table>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-primary-soft px-3 py-2 text-sm"><span>SGPA <span className="tabular font-semibold text-primary">8.1</span></span><span>Result <StatusBadge status="Passed" /></span><span>Issued {fmtDate('2026-08-12')}</span></div>
        <div className="flex justify-between pt-6 text-support text-text-secondary"><span>Class teacher</span><span>Controller of examinations</span></div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-[240px] overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="bg-primary px-3 py-2 text-center text-primary-foreground"><p className="text-sm font-bold">{INSTITUTE}</p><p className="text-support opacity-90">Student identity card</p></div>
      <div className="flex flex-col items-center gap-2 px-4 py-4"><Avatar name="Aarav Sharma" size="lg" className="size-20 text-lg" /><p className="font-semibold text-navy">Aarav Sharma</p><p className="text-support text-text-secondary">B.Tech CSE, Semester 3</p>
        <dl className="w-full space-y-1 border-t border-border pt-2 text-support"><div className="flex justify-between"><dt className="text-text-secondary">Enrolment</dt><dd className="tabular font-medium">EIT269001</dd></div><div className="flex justify-between"><dt className="text-text-secondary">Blood group</dt><dd className="font-medium">B+</dd></div><div className="flex justify-between"><dt className="text-text-secondary">Valid till</dt><dd className="tabular font-medium">{fmtDate('2027-05-31')}</dd></div></dl>
        <span className="mt-1 flex h-10 w-full items-center justify-center rounded-sm border border-border bg-background text-support text-text-secondary">QR code and barcode</span></div>
    </div>
  );
}

export function PrintTemplates({ label }: CustomProps) {
  const [open, setOpen] = React.useState<Kind | null>(null);
  const t = TEMPLATES.find((x) => x.kind === open);
  return (
    <>
      <PageHeader title={label} description="Layouts used when receipts, hall tickets, marksheets and ID cards are printed." />
      <Alert variant="warning" title="Layout designer is a known gap" className="mb-4">
        In he_erp these layouts are raw HTML saved in the template master (module name, title, html_content) and edited by hand. The migration plan lists a visual layout designer as a gap. Until then Edit HTML opens the stored markup.
      </Alert>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATES.map((tp) => (
          <Card key={tp.kind} className="flex flex-col p-5">
            <div className="rounded-card bg-background p-4" aria-hidden><Thumb kind={tp.kind} /></div>
            <div className="mt-4 flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="text-card-title text-navy">{tp.title}</h2><p className="text-support text-text-secondary">{tp.module}</p></div><StatusBadge status={tp.status} /></div>
            <p className="mt-2 text-support text-text-secondary">{tp.use}</p>
            <p className="mt-2 text-support text-subtle">Legacy: {tp.legacy}. Updated {fmtDate(tp.updated)}</p>
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <Button size="sm" variant="outline" onClick={() => setOpen(tp.kind)}><Eye />Preview</Button>
              <Button size="sm" variant="ghost" onClick={() => toast.info(`Edit HTML: ${tp.title}`, 'Sample screen: no server is connected')}><Code2 />Edit HTML</Button>
            </div>
          </Card>
        ))}
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent size="lg" title={t ? `${t.title} preview` : 'Preview'} description="Sample data. Variables such as {student_name} are replaced when printing."
          footer={<div className="no-print flex gap-2"><Button variant="outline" onClick={() => setOpen(null)}>Close</Button><Button onClick={() => window.print()}><Printer />Print</Button></div>}>
          {open && <Sheet kind={open} />}
        </DialogContent>
      </Dialog>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
