'use client';
import * as React from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { StudentRecord } from '@/services/career';
import { CertaintyCard, WithStudent, certaintyLabel } from './student';

/**
 * Career Counseling > Career Intelligence. The K12 ERP works out alignment, matching occupations and evidence from its
 * knowledge graph and online exam results. HE ERP has neither, so those parts say so instead of showing a result.
 */
const NOT_AVAILABLE = 'This needs the K12 knowledge graph and online exam evidence, which HE ERP does not have yet.';

export function IntelligenceScreen({ label }: { label: string }) {
  return (
    <div className="space-y-4">
      <PageHeader title={label} description="Explore pathways, understand your interests, and turn career ideas into a practical education plan." />
      <WithStudent>{(record) => (
        <Tabs defaultValue="plan">
          <TabsList>
            <TabsTrigger value="plan">Career plan</TabsTrigger>
            <TabsTrigger value="match">Matching profile</TabsTrigger>
            <TabsTrigger value="intelligence">Career intelligence</TabsTrigger>
          </TabsList>
          <TabsContent value="plan"><Plan record={record} /></TabsContent>
          <TabsContent value="match"><Card><EmptyState title="Matching occupations are not available" description={NOT_AVAILABLE} /></Card></TabsContent>
          <TabsContent value="intelligence" forceMount className="data-[state=inactive]:hidden"><Evidence record={record} /></TabsContent>
        </Tabs>
      )}</WithStudent>
    </div>
  );
}

function Step({ title, step, text }: { title: string; step: number; text: string }) {
  return (
    <Card>
      <CardHeader className="flex-col gap-0.5"><CardTitle>{title}</CardTitle><CardDescription>Step {step} of 4</CardDescription></CardHeader>
      <CardContent><p className="text-sm leading-6 text-text-secondary">{text}</p></CardContent>
    </Card>
  );
}

function Plan({ record }: { record: StudentRecord }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <CertaintyCard record={record} />
      <Step step={2} title="Career ambition" text="Connect your interests and strengths to an occupational goal, then define specific education and skill milestones." />
      <Step step={3} title="Career alignment" text={record.aspiration ? `The alignment check is not available. ${NOT_AVAILABLE}` : 'Tell us what you want to be first (Career certainty).'} />
      <Step step={4} title="Career originality" text="Challenge assumptions and compare a broad range of pathways before committing to a familiar or expected choice." />
    </div>
  );
}

function Overview({ label, value, note }: { label: string; value: string; note?: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-support text-text-secondary">{label}</p>
      <p className="mt-1 text-card-title text-navy">{value}</p>
      {note && <div className="mt-2 flex flex-wrap gap-1">{note}</div>}
    </Card>
  );
}

const ACTIONS = [
  { value: 'discuss_pathway', label: 'Discuss pathway' },
  { value: 'review_subjects', label: 'Review subjects' },
  { value: 'parent_discussion', label: 'Parent discussion' },
  { value: 'explore_adjacent', label: 'Best fit careers' },
  { value: 'action_plan', label: 'Set action plan' },
  { value: 'other', label: 'Other' },
];
const OUTCOMES = [
  { value: 'positive', label: 'Positive engagement' },
  { value: 'follow_up', label: 'Needs follow-up' },
  { value: 'escalated', label: 'Escalated to parent' },
  { value: 'no_change', label: 'No change' },
];

function Evidence({ record }: { record: StudentRecord }) {
  const a = record.aspiration;
  return (
    <div className="space-y-4">
      <Alert variant="warning" title="Alignment status: insufficient data">{NOT_AVAILABLE}</Alert>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Overview label="Stated aspiration" value={a?.occupation_name || a?.expectation_age_30 || 'Not set'} note={a?.certainty != null && <Badge variant="neutral">Certainty: {certaintyLabel(a.certainty)}</Badge>} />
        <Overview label="Parent aspiration" value={a?.parent_occupation_name || 'Not shared'} />
        <Overview label="Current plan" value={[record.student.standard, record.student.division].filter(Boolean).join(' · ')} note={record.subjects.map((s) => <Badge key={s} variant="neutral">{s}</Badge>)} />
        <Overview label="Evidence confidence" value="No evidence" />
      </div>
      <Log />
    </div>
  );
}

/** As in the K12 ERP, intervention notes are not stored: they stay only while this page is open. */
function Log() {
  const [type, setType] = React.useState('');
  const [note, setNote] = React.useState('');
  const [outcome, setOutcome] = React.useState('');
  const [error, setError] = React.useState('');
  const [entries, setEntries] = React.useState<{ type: string; note: string; outcome: string }[]>([]);
  const name = (list: typeof ACTIONS, value: string) => list.find((o) => o.value === value)?.label ?? value;

  function add() {
    if (!type) return setError('Select an intervention type.');
    if (!note.trim()) return setError('Enter a note describing the intervention.');
    if (!outcome) return setError('Select an outcome.');
    setError('');
    setEntries((e) => [{ type, note: note.trim(), outcome }, ...e]);
    setNote('');
    setOutcome('');
  }

  return (
    <Card>
      <CardHeader className="flex-col gap-0.5">
        <CardTitle>Log intervention</CardTitle>
        <CardDescription>These notes are not saved. They are cleared when you leave this student or page, as in the K12 ERP.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
        <div className="grid items-end gap-3 md:grid-cols-[1fr_2fr_1fr_auto]">
          <Field label="Type">{(a) => <Select {...a} value={type} onValueChange={setType} options={ACTIONS} placeholder="Select type" />}</Field>
          <Field label="Note">{(a) => <Input {...a} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Enter note" />}</Field>
          <Field label="Outcome">{(a) => <Select key={entries.length} {...a} value={outcome} onValueChange={setOutcome} options={OUTCOMES} placeholder="Select outcome" />}</Field>
          <Button onClick={add}>Add</Button>
        </div>
        {entries.length > 0 && (
          <ul className="space-y-2 border-t border-border pt-3">
            {entries.map((e, i) => <li key={i} className="flex flex-wrap items-center gap-2 text-sm"><Badge variant="neutral">{name(ACTIONS, e.type)}</Badge><span className="text-text-secondary">{e.note}</span><Badge variant="info">{name(OUTCOMES, e.outcome)}</Badge></li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
