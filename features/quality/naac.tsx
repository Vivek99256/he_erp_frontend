'use client';
import * as React from 'react';
import { ChevronDown, ChevronUp, FileDown } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Timeline, type TimelineItem } from '@/components/ui/timeline';
import { fmtDate, MOCK_NOTICE, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { CRITERIA, CRITERIA_PROGRESS } from './naac-data';

const statusOf = (done: number, total: number) => (done >= total ? 'Completed' : done / total >= 0.6 ? 'In progress' : 'Needs attention');
const naacGrade = (cgpa: number) => (cgpa >= 3.51 ? 'A++' : cgpa >= 3.26 ? 'A+' : cgpa >= 3.01 ? 'A' : cgpa >= 2.76 ? 'B++' : cgpa >= 2.51 ? 'B+' : cgpa >= 2.26 ? 'B' : cgpa >= 2.01 ? 'C' : 'D');

export function NaacCriteria({ label }: CustomProps) {
  const [open, setOpen] = React.useState<number | null>(2);
  const score = CRITERIA_PROGRESS.reduce((a, p) => a + p.score, 0);
  const cgpa = (score / 1000) * 4;
  const done = CRITERIA_PROGRESS.reduce((a, p) => a + p.done, 0); const total = CRITERIA_PROGRESS.reduce((a, p) => a + p.total, 0);
  const sel = CRITERIA.find((c) => c.no === open);
  const rows = React.useMemo(() => (sel ? (() => { const r = rngFor(`ind|${sel.no}`); const p = CRITERIA_PROGRESS[sel.no - 1]; return sel.indicators.map((i) => ({ code: i[0], title: i[1], kind: i[2], docs: r.int(2, 14), status: r.chance(p.done / p.total) ? 'Completed' : r.chance(0.6) ? 'In progress' : 'Pending' })); })() : []), [sel]);
  return (
    <>
      <PageHeader title={label} description="Self study report criteria for the 2026-27 accreditation cycle, scored on the 1000 point affiliated college scale." actions={<Button variant="outline" onClick={() => toast.success('Criteria summary exported', 'Excel file prepared (sample)')}><FileDown />Export summary</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Provisional score" value={`${score} / 1000`} />
        <MetricCard label="Indicative CGPA" value={cgpa.toFixed(2)} hint={`Grade ${naacGrade(cgpa)}`} />
        <MetricCard label="Metrics with evidence" value={`${done} of ${total}`} hint={`${Math.round((done / total) * 100)}% complete`} />
        <MetricCard label="Criteria needing attention" value={String(CRITERIA_PROGRESS.filter((p) => p.done / p.total < 0.6).length)} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CRITERIA.map((cr, i) => {
          const p = CRITERIA_PROGRESS[i]; const pct = Math.round((p.done / p.total) * 100); const isOpen = open === cr.no;
          return (
            <Card key={cr.no} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="text-support font-medium text-primary">Criterion {cr.no}</p><h3 className="text-card-title text-navy">{cr.title}</h3></div>
                <StatusBadge status={statusOf(p.done, p.total)} />
              </div>
              <div className="mt-3 flex items-center gap-2"><Progress value={pct} tone={pct >= 80 ? 'success' : pct >= 60 ? 'primary' : 'warning'} label={`Criterion ${cr.no} evidence progress`} /><span className="tabular text-support text-text-secondary">{pct}%</span></div>
              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-sm">
                <div><dt className="text-support text-text-secondary">Weightage</dt><dd className="font-medium tabular">{cr.weight}</dd></div>
                <div><dt className="text-support text-text-secondary">Self score</dt><dd className="font-medium tabular">{p.score}</dd></div>
                <div><dt className="text-support text-text-secondary">Metrics</dt><dd className="font-medium tabular">{p.done}/{p.total}</dd></div>
              </dl>
              <div className="mt-auto pt-4"><Button variant="outline" size="sm" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : cr.no)}>{isOpen ? <ChevronUp /> : <ChevronDown />}{isOpen ? 'Hide key indicators' : 'View key indicators'}</Button></div>
            </Card>
          );
        })}
      </div>
      {sel && (
        <Card className="mt-4 overflow-hidden">
          <div className="border-b border-border p-4"><h2 className="text-card-title text-navy">Criterion {sel.no}: key indicators</h2><p className="text-support text-text-secondary">{sel.title}</p></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[35rem] border-collapse text-sm">
              <thead><tr className="border-b border-border bg-background text-left text-support text-text-secondary"><th scope="col" className="px-4 py-2.5 font-medium">Indicator</th><th scope="col" className="px-4 py-2.5 font-medium">Type</th><th scope="col" className="px-4 py-2.5 text-right font-medium">Documents</th><th scope="col" className="px-4 py-2.5 font-medium">Status</th></tr></thead>
              <tbody>{rows.map((r) => <tr key={r.code} className="border-b border-border last:border-0"><td className="px-4 py-2.5"><span className="font-semibold tabular text-navy">{r.code}</span> {r.title}</td><td className="px-4 py-2.5"><Badge variant="neutral">{r.kind}</Badge></td><td className="px-4 py-2.5 text-right tabular">{r.docs}</td><td className="px-4 py-2.5"><StatusBadge status={r.status} /></td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}

const SECTIONS = [
  { title: 'Executive summary', owner: 'Dr. Meera Iyer', pct: 100 },
  { title: 'Profile of the affiliated college', owner: 'Prof. Karan Das', pct: 100 },
  { title: 'Extended profile', owner: 'Ms. Pooja Nair', pct: 88 },
  { title: 'Criterion 1 inputs', owner: 'Dr. Arjun Reddy', pct: 82 },
  { title: 'Criterion 2 inputs', owner: 'Dr. Isha Menon', pct: 81 },
  { title: 'Criterion 3 inputs', owner: 'Dr. Rahul Joshi', pct: 59 },
  { title: 'Criterion 4 inputs', owner: 'Prof. Nisha Shah', pct: 82 },
  { title: 'Criterion 5 inputs', owner: 'Dr. Kavya Desai', pct: 83 },
  { title: 'Criterion 6 inputs', owner: 'Prof. Varun Mehta', pct: 79 },
  { title: 'Criterion 7 inputs', owner: 'Dr. Tara Bose', pct: 50 },
  { title: 'Evaluative reports of departments', owner: 'Heads of department', pct: 45 },
  { title: 'Post accreditation initiatives', owner: 'IQAC coordinator', pct: 20 },
  { title: 'Declaration', owner: 'Principal', pct: 0 },
];
const MILESTONES: TimelineItem[] = [
  { id: 1, title: 'AQAR 2025-26 submitted', detail: 'Annual quality assurance report filed on the NAAC portal', time: fmtDate('2026-08-12'), tone: 'success' },
  { id: 2, title: 'Institutional information for quality assessment', detail: 'IIQA accepted, eligibility confirmed', time: fmtDate('2026-09-20'), tone: 'success' },
  { id: 3, title: 'Data validation for qualitative metrics', detail: 'Departments upload evidence for criteria 3 and 7', time: fmtDate('2026-12-31'), tone: 'warning' },
  { id: 4, title: 'SSR submission window', detail: 'Self study report and supporting documents', time: fmtDate('2027-02-15'), tone: 'info' },
  { id: 5, title: 'Data verification and validation (DVV)', detail: 'Clarifications on quantitative metrics', time: fmtDate('2027-04-10'), tone: 'primary' },
  { id: 6, title: 'Peer team visit', detail: 'Three day on-site assessment', time: fmtDate('2027-06-02'), tone: 'primary' },
];

export function SsrProgress({ label }: CustomProps) {
  const overall = Math.round(SECTIONS.reduce((a, s) => a + s.pct, 0) / SECTIONS.length);
  const complete = SECTIONS.filter((s) => s.pct === 100).length;
  return (
    <>
      <PageHeader title={label} description="Section by section progress towards submitting the self study report." actions={<Button variant="outline" onClick={() => toast.success('SSR draft PDF prepared', 'Generated from current inputs (sample)')}><FileDown />Generate draft PDF</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Overall completion" value={`${overall}%`} />
        <MetricCard label="Sections complete" value={`${complete} of ${SECTIONS.length}`} />
        <MetricCard label="Days to submission" value="62" hint={`Window opens ${fmtDate('2027-02-15')}`} />
        <MetricCard label="Open review comments" value="14" />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4"><h2 className="text-card-title text-navy">SSR sections</h2></div>
          <ul className="divide-y divide-border">
            {SECTIONS.map((s) => (
              <li key={s.title} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-[12.5rem] flex-1"><p className="text-sm font-medium">{s.title}</p><p className="text-support text-subtle">{s.owner}</p></div>
                <div className="flex w-48 items-center gap-2"><Progress value={s.pct} tone={s.pct === 100 ? 'success' : s.pct >= 60 ? 'primary' : 'warning'} label={`${s.title} progress`} /><span className="tabular w-9 text-right text-support text-text-secondary">{s.pct}%</span></div>
                <StatusBadge status={s.pct === 100 ? 'Completed' : s.pct === 0 ? 'Not started' : s.pct >= 60 ? 'In progress' : 'Needs attention'} />
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4">
          <h2 className="mb-4 text-card-title text-navy">Milestones</h2>
          <Timeline items={MILESTONES} />
        </Card>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
