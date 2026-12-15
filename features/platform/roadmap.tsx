'use client';
import * as React from 'react';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CustomProps } from '@/features/engine/types';
import { Page } from './shared';

interface Item { title: string; text: string; status: 'Planned' | 'In progress' | 'Coming soon'; when: string }
const GROUPS: { module: string; items: Item[] }[] = [
  { module: 'Learning and academics', items: [
    { title: 'Outcome-based attainment', text: 'Map course outcomes to program outcomes and report attainment per cohort.', status: 'In progress', when: 'Q1 2027' },
    { title: 'Question bank with blueprints', text: 'Build papers from tagged questions and a marks blueprint.', status: 'Planned', when: 'Q2 2027' },
  ] },
  { module: 'Finance', items: [
    { title: 'Fees intelligence', text: 'Forecast collections and flag likely defaulters early.', status: 'In progress', when: 'Q1 2027' },
    { title: 'Bank reconciliation', text: 'Match bank statements with receipts automatically.', status: 'Coming soon', when: 'Q2 2027' },
  ] },
  { module: 'Communication', items: [
    { title: 'WhatsApp templates', text: 'Approved template messages for fees, exams and notices.', status: 'In progress', when: 'Q1 2027' },
    { title: 'Parent mobile app', text: 'Fees, attendance and notices for guardians in one app.', status: 'Planned', when: 'Q3 2027' },
  ] },
  { module: 'Platform', items: [
    { title: 'Workflow designer', text: 'Drag-and-drop editor for approval flows.', status: 'Planned', when: 'Q2 2027' },
    { title: 'Single sign-on', text: 'Sign in with the institute Google or Microsoft account.', status: 'Coming soon', when: 'Q2 2027' },
    { title: 'AI assistant', text: 'Ask questions about records in plain language, with role-based access.', status: 'Planned', when: 'Later' },
  ] },
];
const FILTERS = ['In progress', 'Planned', 'Coming soon'] as const;

export function RoadmapScreen({ label }: CustomProps) {
  const [f, setF] = React.useState('__all');
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => f === '__all' || i.status === f) })).filter((g) => g.items.length);
  return (
    <Page title={label} description="What we are building next. Dates are targets and may change.">
      <Tabs value={f} onValueChange={setF} className="mb-4">
        <TabsList className="max-w-full overflow-x-auto no-scrollbar" aria-label="Filter by status"><TabsTrigger value="__all">Everything</TabsTrigger>{FILTERS.map((s) => <TabsTrigger key={s} value={s}>{s}</TabsTrigger>)}</TabsList>
      </Tabs>
      <div className="space-y-6">
        {groups.map((g) => (
          <section key={g.module} aria-labelledby={`rm-${g.module}`}>
            <h2 id={`rm-${g.module}`} className="mb-3 text-section text-navy">{g.module}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {g.items.map((i) => (
                <Card key={i.title} className="p-5">
                  <div className="flex items-start justify-between gap-3"><h3 className="text-card-title text-navy">{i.title}</h3><StatusBadge status={i.status} /></div>
                  <p className="mt-1 text-sm text-text-secondary">{i.text}</p>
                  <p className="mt-3 text-support text-subtle">Target: {i.when}</p>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}
