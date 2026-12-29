'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { useMenu } from '@/hooks/use-menu';
import { dismissGap, fetchCourses, fetchGaps, linkCourse, unlinkCourse, type Gap } from '@/services/competency-gaps';
import { toast } from '@/stores/toast-store';
import { Loading, Table, Td } from './shared';

const ALL = 'all';

/** People & Competency > Capability Intelligence > Gap Inbox. */
export function GapInboxScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const { items } = useMenu();
  const record = useQuery({ queryKey: ['live', 'gaps'], queryFn: fetchGaps, enabled: ready });
  const [tab, setTab] = React.useState<'course' | 'assessment'>('course');
  const [state, setState] = React.useState('open');
  const [severity, setSeverity] = React.useState(ALL);
  const [search, setSearch] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  const d = record.data;
  const source = (tab === 'course' ? d?.gaps : d?.unrated) ?? [];
  const rows = source.filter((g) => g.state === state && g.name.toLowerCase().includes(search.trim().toLowerCase())
    && (severity === ALL || (severity === 'mandatory' ? g.mandatory : severity === 'severe' ? g.severe : !g.severe)));
  const selected = source.find((g) => g.competency_id === open) ?? null;
  const count = (list: Gap[] | undefined) => list?.filter((g) => g.state === 'open').length ?? 0;
  const assessments = items.find((i) => i.legacy === 'competency_assessments.index')?.href;

  const run = async (action: () => Promise<{ message: string }>) => {
    try { toast.success((await action()).message); await qc.invalidateQueries({ queryKey: ['live', 'gaps'] }); return true; }
    catch (e) { toast.error((e as Error).message); return false; }
  };

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => { setTab(v as 'course' | 'assessment'); setState('open'); setSeverity(ALL); }}>
        <TabsList aria-label="Gap lists">
          <TabsTrigger value="course">Needs a course ({count(d?.gaps)})</TabsTrigger>
          <TabsTrigger value="assessment">Needs an assessment ({count(d?.unrated)})</TabsTrigger>
        </TabsList>
      </Tabs>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search competencies" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search competencies…" /></div>
          <Select className="w-48" aria-label="State" value={state} onValueChange={setState} options={[{ value: 'open', label: tab === 'course' ? 'Needs a course' : 'Needs an assessment' }, { value: 'resolved', label: 'Resolved' }, { value: 'dismissed', label: 'Dismissed' }]} />
          <Select className="w-48" aria-label="Severity" value={severity} onValueChange={setSeverity} options={[{ value: ALL, label: 'All gaps' }, { value: 'mandatory', label: 'Mandatory only' },
            ...(tab === 'course' ? [{ value: 'severe', label: 'Severe (mandatory, 5+ affected)' }, { value: 'moderate', label: 'Moderate' }] : [])]} />
        </div>
        {record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} />
          : !d ? <Loading />
          : rows.length === 0 ? <EmptyState title="Nothing here" description="No competency matches this list." />
          : (
            <Table head={['Competency', 'People affected', tab === 'course' ? 'Courses' : 'State', '']}>
              {rows.map((g) => (
                <tr key={g.competency_id}>
                  <Td><span className="font-medium text-navy">{g.name}</span> {g.mandatory && <Badge variant="warning">Mandatory</Badge>} {g.severe && <Badge variant="danger">Severe</Badge>}<span className="block text-support text-text-secondary">{g.code}</span></Td>
                  <Td className="tabular">{g.affected}</Td>
                  <Td>
                    {g.state === 'dismissed' ? <span className="text-text-secondary">Dismissed: {g.reason}</span>
                      : tab === 'course' ? (g.courses?.length ? g.courses.map((c) => c.name).join(', ') : <span className="text-text-secondary">No course linked</span>)
                      : g.state === 'resolved' ? 'A published assessment covers it' : <span className="text-text-secondary">No published assessment</span>}
                  </Td>
                  <Td><Button size="sm" variant="outline" onClick={() => setOpen(g.competency_id)}>Open</Button></Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      {selected && <GapDetail key={`${tab}-${selected.competency_id}`} gap={selected} kind={tab} assessments={assessments} run={run} onClose={() => setOpen(null)} />}
    </div>
  );
}

function GapDetail({ gap, kind, assessments, run, onClose }: {
  gap: Gap; kind: 'course' | 'assessment'; assessments?: string; run: (a: () => Promise<{ message: string }>) => Promise<boolean>; onClose: () => void;
}) {
  const { ready } = useLive();
  const courses = useQuery({ queryKey: ['live', 'gap-courses'], queryFn: fetchCourses, enabled: ready && kind === 'course' });
  const [search, setSearch] = React.useState('');
  const [reason, setReason] = React.useState('');
  const matches = (courses.data ?? []).filter((c) => !gap.courses?.some((l) => l.id === c.id) && c.name.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 30);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={gap.name} description={`${gap.affected} ${kind === 'course' ? 'below the required level' : 'never rated'}`}>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto">
          <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
            {gap.people.map((p, i) => <li key={i} className="flex justify-between gap-2 px-3 py-1.5 text-navy"><span>{p.name}</span>{p.level !== undefined && <span className="tabular text-text-secondary">level {p.level} of {p.required}</span>}</li>)}
          </ul>
          {kind === 'course' ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-navy">Map an existing course</p>
              {gap.courses?.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 text-sm text-navy">{c.name}<Button variant="ghost" size="icon-sm" aria-label={`Remove ${c.name}`} onClick={() => run(() => unlinkCourse(gap.competency_id, c.id))}><X /></Button></div>
              ))}
              <Input aria-label="Search courses" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses…" />
              {courses.isError ? <p className="text-sm text-text-secondary">{(courses.error as Error).message}</p> : !courses.data ? <Loading /> : matches.length === 0 ? <p className="text-sm text-text-secondary">No course matches.</p> : (
                <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-control border border-border text-sm">
                  {matches.map((c) => <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-navy">{c.name}<Button size="sm" variant="outline" onClick={() => run(() => linkCourse(gap.competency_id, c.id))}>Link</Button></li>)}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-sm text-navy">An assessment is written on Competency Assessments, in the Written tests tab. {assessments && <Link href={assessments} className="font-medium text-primary hover:underline">Go there</Link>}</p>
          )}
          {gap.state === 'dismissed' ? (
            <Button variant="outline" onClick={() => run(() => dismissGap(gap.competency_id, kind, ''))}>Bring back</Button>
          ) : (
            <div className="space-y-2">
              <Field label="Dismiss with a reason">{(p) => <Textarea {...p} rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="E.g. handled outside this system" />}</Field>
              <Button variant="outline" disabled={!reason.trim()} onClick={async () => { if (await run(() => dismissGap(gap.competency_id, kind, reason.trim()))) onClose(); }}>Dismiss</Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
