'use client';
import * as React from 'react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Card } from '@/components/ui/card';
import { Timeline, type TimelineItem } from '@/components/ui/timeline';
import { facultyName, fmtDate, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { BASE_DATE, Page, addDays, hhmm } from './shared';

const AREAS = ['All', 'Academic', 'Finance', 'Administration', 'Security'] as const;
const EVENTS: { area: Exclude<(typeof AREAS)[number], 'All'>; verb: string; detail: string; tone: TimelineItem['tone'] }[] = [
  { area: 'Finance', verb: 'collected a fee receipt', detail: 'Receipt RCP-26114, Rs 42,500 by UPI', tone: 'success' },
  { area: 'Finance', verb: 'approved a fee concession', detail: 'Merit concession, 10 percent, semester 5', tone: 'success' },
  { area: 'Academic', verb: 'published exam results', detail: 'B.Tech semester 3, 118 students', tone: 'primary' },
  { area: 'Academic', verb: 'marked attendance', detail: 'Data Structures, division A, 54 present', tone: 'primary' },
  { area: 'Administration', verb: 'created a notice', detail: 'Annual day schedule, visible to all students', tone: 'primary' },
  { area: 'Administration', verb: 'changed a workflow', detail: 'Purchase requisition, added a registrar step', tone: 'warning' },
  { area: 'Security', verb: 'reset a user password', detail: 'Account of a faculty member', tone: 'warning' },
  { area: 'Security', verb: 'failed to sign in 3 times', detail: 'Account locked for 15 minutes', tone: 'danger' },
  { area: 'Academic', verb: 'approved a student leave', detail: 'Medical leave, 3 days', tone: 'success' },
];

export function ActivityScreen({ label }: CustomProps) {
  const [area, setArea] = React.useState<(typeof AREAS)[number]>('All');
  const groups = React.useMemo(() => {
    const r = rngFor('platform|activity');
    const evs = Array.from({ length: 36 }, (_, i) => { const e = r.pick(EVENTS); return { id: i, date: addDays(BASE_DATE, -Math.floor(i / 9)), time: hhmm(r.int(8, 19), r.int(0, 59)), who: facultyName(r), ...e }; });
    return evs;
  }, []);
  const shown = groups.filter((g) => area === 'All' || g.area === area);
  const days = Array.from(new Set(shown.map((g) => g.date)));
  return (
    <Page title={label} description="What people did across the ERP, newest first.">
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by area">
        {AREAS.map((a) => <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(a)} className={cn('rounded-full border px-3 py-1.5 text-sm font-medium transition-colors', area === a ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface text-text-secondary hover:border-sky')}>{a}</button>)}
      </div>
      <div className="space-y-4">
        {days.map((d) => (
          <Card key={d} className="p-5">
            <h2 className="mb-4 text-card-title text-navy">{d === BASE_DATE ? 'Today' : d === addDays(BASE_DATE, -1) ? 'Yesterday' : fmtDate(d)}<span className="ml-2 text-support font-normal text-text-secondary">{fmtDate(d)}</span></h2>
            <Timeline items={shown.filter((g) => g.date === d).map((g) => ({ id: g.id, title: `${g.who} ${g.verb}`, detail: `${g.area}: ${g.detail}`, time: g.time, tone: g.tone }))} />
          </Card>
        ))}
      </div>
    </Page>
  );
}

interface Release { v: string; date: string; status: string; summary: string; changes: { kind: 'New' | 'Improved' | 'Fixed'; text: string }[] }
const RELEASES: Release[] = [
  { v: '2.4.0', date: '2026-12-10', status: 'Published', summary: 'Deposit v2 and other fees report', changes: [{ kind: 'New', text: 'Other fees report with head-wise totals' }, { kind: 'Improved', text: 'Deposit entry keeps the last selected head' }, { kind: 'Fixed', text: 'Receipt number gap after a cancelled deposit' }] },
  { v: '2.3.0', date: '2026-11-30', status: 'Published', summary: 'Deposit v4 and exam edit fixes', changes: [{ kind: 'New', text: 'Deposit v4 with instalment preview' }, { kind: 'Improved', text: 'Exam edit page validates marks range' }, { kind: 'Fixed', text: 'Edit exam page lost the selected section' }] },
  { v: '2.2.0', date: '2026-10-18', status: 'Published', summary: 'Hostel and transport updates', changes: [{ kind: 'New', text: 'Bus route stop reordering' }, { kind: 'Improved', text: 'Hostel allotment shows vacant beds first' }, { kind: 'Fixed', text: 'Mess bill rounding on part months' }] },
  { v: '2.5.0', date: '2027-01-15', status: 'Scheduled', summary: 'Next planned release', changes: [{ kind: 'New', text: 'Next.js front end for the administration module' }, { kind: 'Improved', text: 'Single audit log across modules' }] },
];
const kindVariant = { New: 'success', Improved: 'info', Fixed: 'warning' } as const;

export function VersionDocsScreen({ label }: CustomProps) {
  return (
    <Page title={label} description="Release notes for each version of the platform.">
      <Card className="px-5">
        <Accordion type="single" collapsible defaultValue={RELEASES[0].v}>
          {RELEASES.map((r) => (
            <AccordionItem key={r.v} value={r.v}>
              <AccordionTrigger>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="tabular text-card-title text-navy">Version {r.v}</span><StatusBadge status={r.status} /><span className="text-support font-normal text-text-secondary">{fmtDate(r.date)} - {r.summary}</span></span>
              </AccordionTrigger>
              <AccordionContent>
                <ul className="space-y-2">{r.changes.map((c) => <li key={c.text} className="flex items-start gap-3"><Badge variant={kindVariant[c.kind]} className="mt-0.5 w-20 shrink-0 justify-center">{c.kind}</Badge><span className="text-sm text-foreground">{c.text}</span></li>)}</ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>
    </Page>
  );
}
