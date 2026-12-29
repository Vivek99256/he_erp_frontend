'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Trash2, UserPlus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import {
  addCyclePeople, fetchCycle, fetchCycleOptions, fetchCycles, fetchQueue, removeCyclePerson, reviewAssessment, saveCycle,
  type AssessmentRow, type Cycle, type CycleDetail, type CycleOptions, type CycleRow, type Queue,
} from '@/services/competency-assessments';
import { toast } from '@/stores/toast-store';
import { Loading, PeoplePicker, Table, Td } from './shared';
import { WrittenTests } from './written-tests';

const ALL = 'all';
const NONE = 'none';
const TABS = [
  { id: 'cycles', label: 'Review cycles', help: 'Rounds in which managers rate their team against a framework over a set period. Select one to see its people and ratings.' },
  { id: 'assessments', label: 'Assessments', help: 'Written tests that people sit themselves. Create one, publish it, assign it and decide what each result means for a rating.' },
  { id: 'ratings', label: 'Ratings', help: 'Every rating from every review cycle, newest first.' },
  { id: 'rating-review', label: 'Rating review', help: 'Completed assessments flagged for a second look. Mark one as reviewed once its rating has been checked. This records the decision only; it does not change anyone’s proficiency level.' },
  { id: 'approvals', label: 'Approvals', help: 'Completed assessments waiting for a manager’s sign-off. Approving records the decision only; it does not change anyone’s proficiency level.' },
  { id: 'closed', label: 'Closed cycles', help: 'Review cycles that have ended, and how many people finished.' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const TYPE_LABEL: Record<string, string> = { self: 'Self + Manager', '360': '360 Degree Review' };
const STATUS_LABEL = { scheduled: 'Scheduled', active: 'In progress', closed: 'Closed' };
const typeLabel = (t: string | null) => (t ? TYPE_LABEL[t] ?? t : 'Not set');
const cycleBadge = (s: Cycle['status']) => <Badge variant={s === 'closed' ? 'success' : s === 'scheduled' ? 'neutral' : 'warning'}>{STATUS_LABEL[s]}</Badge>;
const period = (c: Cycle) => `${c.start_date ? fmtDate(c.start_date) : '-'} to ${c.end_date ? fmtDate(c.end_date) : '-'}`;

function personState(r: AssessmentRow) {
  if (r.review_status === 'reviewed') return <Badge variant="success">Reviewed</Badge>;
  if (r.review_status === 'pending_review') return <Badge variant="warning">Awaiting review</Badge>;
  if (r.status === 'completed') return <Badge variant="warning">Awaiting sign-off</Badge>;
  if (r.status === 'overdue') return <Badge variant="danger">Overdue</Badge>;
  return <Badge variant="neutral">{r.status === 'in_progress' ? 'In progress' : 'Not started'}</Badge>;
}

const Person = ({ r }: { r: AssessmentRow }) => (
  <div><p className="font-medium text-navy">{r.name}</p>{r.employee_no && <p className="text-support text-text-secondary">{r.employee_no}</p>}</div>
);
/** People & Competency > Capability Intelligence > Competency Assessments. */
export function CompetencyAssessmentsScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const [tab, setTab] = React.useState<TabId>('cycles');
  const [selected, setSelected] = React.useState<number | null>(null);
  const [editing, setEditing] = React.useState<Cycle | 'new' | null>(null);
  const cycles = useQuery({ queryKey: ['live', 'assessment-cycles'], queryFn: fetchCycles, enabled: ready });
  const options = useQuery({ queryKey: ['live', 'assessment-cycle-options'], queryFn: fetchCycleOptions, enabled: ready });
  const refresh = () => {
    for (const key of ['assessment-cycles', 'assessment-cycle', 'assessment-queue']) qc.invalidateQueries({ queryKey: ['live', key] });
  };
  const m = cycles.data?.meta;
  const stats: [string, string][] = [
    ['Active review cycles', m ? String(m.active_cycles) : '-'],
    ['Completion', m ? `${m.completion_percent}% (${m.completed} of ${m.total})` : '-'],
    ['Awaiting sign-off', m ? String(m.awaiting_sign_off) : '-'],
    ['Awaiting rating review', m ? String(m.awaiting_review) : '-'],
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value]) => <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="mt-1 text-lg font-semibold tabular text-navy">{value}</p></Card>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)}>
          <TabsList className="max-w-full overflow-x-auto" aria-label="Sections">
            {TABS.map((t) => <TabsTrigger key={t.id} value={t.id} className="shrink-0 whitespace-nowrap">{t.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        {tab === 'cycles' && <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />New review cycle</Button>}
      </div>
      <p className="text-sm text-text-secondary">{TABS.find((t) => t.id === tab)?.help}</p>

      {tab === 'cycles' || tab === 'closed' ? (
        cycles.isError ? <Card><ErrorState description={(cycles.error as Error).message} onRetry={() => cycles.refetch()} /></Card>
          : !cycles.data ? <Card><Loading /></Card>
          : <CycleList key={tab} closedOnly={tab === 'closed'} rows={cycles.data.data} selected={selected} onSelect={setSelected} />
      ) : tab === 'assessments' ? <WrittenTests ready={ready} /> : <QueueList key={tab} queue={tab} ready={ready} onChanged={refresh} />}

      {tab === 'cycles' && selected !== null && (
        <CycleDetailCard key={selected} id={selected} ready={ready} options={options.data} onClose={() => setSelected(null)} onEdit={setEditing} onChanged={refresh} />
      )}
      {editing !== null && (
        <CycleDialog cycle={editing === 'new' ? null : editing} options={options.data} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
    </div>
  );
}

function CycleList({ rows, closedOnly, selected, onSelect }: { rows: CycleRow[]; closedOnly: boolean; selected: number | null; onSelect: (id: number) => void }) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState(ALL);
  const [type, setType] = React.useState(ALL);
  const base = closedOnly ? rows.filter((r) => r.status === 'closed') : rows;
  const types = Array.from(new Set(base.map((r) => r.type ?? NONE)));
  const shown = base.filter((r) => r.name.toLowerCase().includes(search.trim().toLowerCase())
    && (status === ALL || r.status === status) && (type === ALL || (r.type ?? NONE) === type));

  return (
    <Card className="overflow-hidden">
      {!closedOnly && (
        <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3">
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Review cycle name" />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'All statuses' }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))]} />}</Field>
          <Field label="Type">{(a) => <Select {...a} value={type} onValueChange={setType} options={[{ value: ALL, label: 'All types' }, ...types.map((t) => ({ value: t, label: typeLabel(t === NONE ? null : t) }))]} />}</Field>
        </div>
      )}
      {shown.length === 0 ? (
        <EmptyState title={closedOnly ? 'No review cycle has closed yet' : 'No review cycles'} description={closedOnly ? '' : base.length ? 'No review cycle matches these filters.' : 'Start one with New review cycle.'} />
      ) : (
        <Table head={['Review cycle', 'Framework', 'Type', 'People', 'Completion', 'Period', 'Status']}>
          {shown.map((c) => (
            <tr key={c.id} className={!closedOnly && selected === c.id ? 'bg-primary-soft' : 'hover:bg-background/60'}>
              <Td>{closedOnly ? <span className="font-medium text-navy">{c.name}</span>
                : <button type="button" className="text-left font-medium text-navy hover:underline" aria-pressed={selected === c.id} onClick={() => onSelect(c.id)}>{c.name}</button>}</Td>
              <Td>{c.framework_name ?? '-'}</Td><Td>{typeLabel(c.type)}</Td><Td className="tabular">{c.participants}</Td><Td className="tabular">{c.completion}%</Td>
              <Td>{period(c)}</Td><Td>{cycleBadge(c.status)}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function QueueList({ queue, ready, onChanged }: { queue: Queue; ready: boolean; onChanged: () => void }) {
  const list = useQuery({ queryKey: ['live', 'assessment-queue', queue], queryFn: () => fetchQueue(queue), enabled: ready });
  const [busy, setBusy] = React.useState<number | null>(null);
  const decide = async (r: AssessmentRow) => {
    setBusy(r.id);
    try { const res = await reviewAssessment(r.id, queue === 'rating-review' ? 'calibrate' : 'approve'); toast.success('Done', res.message); onChanged(); }
    catch (err) { toast.error('Not done', (err as Error).message); } finally { setBusy(null); }
  };
  const acts = queue !== 'ratings';

  return (
    <Card className="overflow-hidden">
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : list.data.length === 0 ? <EmptyState title={queue === 'rating-review' ? 'Nothing is waiting for a rating review' : queue === 'approvals' ? 'Nothing is waiting for sign-off' : 'No ratings yet'} description="" />
        : (
          <Table head={['Employee', 'Role', 'Review cycle', 'Score', 'Status', ...(acts ? ['Decision'] : [])]}>
            {list.data.map((r) => (
              <tr key={r.id}>
                <Td><Person r={r} /></Td><Td>{r.jobrole ?? '-'}</Td><Td>{r.cycle ?? '-'}</Td><Td className="tabular">{r.score === null ? '-' : `${r.score.toFixed(1)}%`}</Td><Td>{personState(r)}</Td>
                {acts && <Td><Button size="sm" variant="outline" loading={busy === r.id} disabled={busy !== null} onClick={() => decide(r)}>{queue === 'rating-review' ? 'Mark reviewed' : 'Approve'}</Button></Td>}
              </tr>
            ))}
          </Table>
        )}
    </Card>
  );
}

const SECTIONS = [['overview', 'Overview'], ['people', 'People'], ['ratings', 'Ratings'], ['review', 'Rating review'], ['audit', 'Audit trail']] as const;

function CycleDetailCard({ id, ready, options, onClose, onEdit, onChanged }: {
  id: number; ready: boolean; options?: CycleOptions; onClose: () => void; onEdit: (c: Cycle) => void; onChanged: () => void;
}) {
  const record = useQuery({ queryKey: ['live', 'assessment-cycle', id], queryFn: () => fetchCycle(id), enabled: ready });
  const [section, setSection] = React.useState<(typeof SECTIONS)[number][0]>('overview');
  const [search, setSearch] = React.useState('');
  const [adding, setAdding] = React.useState(false);
  const d = record.data;

  const remove = async (r: AssessmentRow) => {
    try { const res = await removeCyclePerson(r.id); toast.success('Removed', res.message); onChanged(); } catch (err) { toast.error('Not removed', (err as Error).message); }
  };

  if (record.isError) return <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>;
  if (!d) return <Card><Loading /></Card>;
  const people = d.people.filter((r) => `${r.name} ${r.employee_no ?? ''} ${r.jobrole ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const rated = d.people.filter((r) => r.score !== null);
  const waiting = d.people.filter((r) => r.review_status === 'pending_review');

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-4">
        <div>
          <h2 className="font-semibold text-navy">{d.cycle.name} {cycleBadge(d.cycle.status)}</h2>
          <p className="text-support text-text-secondary">{d.cycle.framework_name ?? 'No framework (ad-hoc)'} · {typeLabel(d.cycle.type)} · {period(d.cycle)}</p>
        </div>
        <div className="flex gap-2">
          {d.cycle.status !== 'closed' && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><UserPlus className="size-3.5" />Add people</Button>}
          <Button size="sm" variant="outline" onClick={() => onEdit(d.cycle)}><Pencil className="size-3.5" />Edit</Button>
          <Button size="icon-sm" variant="ghost" aria-label="Close review cycle details" onClick={onClose}><X /></Button>
        </div>
      </div>
      <div className="border-b border-border p-3">
        <Tabs value={section} onValueChange={(v) => setSection(v as typeof section)}>
          <TabsList className="max-w-full overflow-x-auto" aria-label="Review cycle sections">
            {SECTIONS.map(([value, label]) => <TabsTrigger key={value} value={value} className="shrink-0 whitespace-nowrap">{label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>

      {section === 'overview' && <Overview d={d} />}

      {section === 'people' && (
        <>
          <div className="p-3"><Input aria-label="Search people in this review cycle" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search people…" /></div>
          {people.length === 0 ? <EmptyState title={d.people.length ? 'Nobody matches that search' : 'Nobody is part of this review cycle yet'} description="" /> : (
            <Table head={['Employee', 'Role', 'Self', 'Manager', 'Status', '']}>
              {people.map((r) => (
                <tr key={r.id}>
                  <Td><Person r={r} /></Td><Td>{r.jobrole ?? '-'}</Td>
                  <Td>{r.status === 'completed' || r.status === 'overdue' ? 'Done' : '-'}</Td><Td>{r.review_status === 'reviewed' ? 'Done' : '-'}</Td><Td>{personState(r)}</Td>
                  <Td>{r.status !== 'completed' && !r.review_status && <Button size="icon-sm" variant="ghost" aria-label={`Remove ${r.name}`} onClick={() => remove(r)}><Trash2 /></Button>}</Td>
                </tr>
              ))}
            </Table>
          )}
        </>
      )}

      {section === 'ratings' && (rated.length === 0 ? <EmptyState title="Nobody has a score yet" description="" /> : (
        <Table head={['Employee', 'Role', 'Score', `Target ${d.scores.target}%`, 'Status']}>
          {rated.map((r) => (
            <tr key={r.id}>
              <Td><Person r={r} /></Td><Td>{r.jobrole ?? '-'}</Td><Td className="tabular">{(r.score as number).toFixed(1)}%</Td>
              <Td>{(r.score as number) >= d.scores.target ? <Badge variant="success">Meets</Badge> : <Badge variant="warning">Below</Badge>}</Td><Td>{personState(r)}</Td>
            </tr>
          ))}
        </Table>
      ))}

      {section === 'review' && (waiting.length === 0 ? <EmptyState title="Nothing is waiting for a rating review" description="" /> : (
        <Table head={['Employee', 'Role', 'Department', 'Score']}>
          {waiting.map((r) => <tr key={r.id}><Td><Person r={r} /></Td><Td>{r.jobrole ?? '-'}</Td><Td>{r.department ?? '-'}</Td><Td className="tabular">{r.score === null ? '-' : `${r.score.toFixed(1)}%`}</Td></tr>)}
        </Table>
      ))}

      {section === 'audit' && (d.audit.length === 0 ? <EmptyState title="No activity yet" description="" /> : (
        <ul className="divide-y divide-border text-sm">
          {d.audit.map((e) => <li key={e.id} className="px-4 py-2.5"><p className="text-navy">{e.description}</p><p className="text-support text-text-secondary">{e.by}{e.at ? ` · ${fmtDate(e.at)}` : ''}</p></li>)}
        </ul>
      ))}

      {adding && <AddPeopleDialog cycleId={id} already={d.people} options={options} onClose={() => setAdding(false)} onSaved={onChanged} />}
    </Card>
  );
}

function Overview({ d }: { d: CycleDetail }) {
  const p = d.progress;
  const facts: [string, string | number][] = [
    ['People', p.total], ['Completed', `${p.completed} (${p.completion_percent}%)`], ['In progress', p.in_progress], ['Not started', p.not_started], ['Overdue', p.overdue],
    ['Reviewed', p.reviewed], ['Waiting for rating review', p.pending_review], ['Average score', d.scores.average === null ? '-' : `${d.scores.average}%`], ['Meeting target', `${d.scores.meeting} of ${d.scores.rated}`],
  ];
  return (
    <div className="space-y-4 p-4 text-sm">
      {d.cycle.description && <p className="whitespace-pre-wrap text-navy">{d.cycle.description}</p>}
      <dl className="grid gap-3 sm:grid-cols-3">{facts.map(([label, value]) => <div key={label}><dt className="text-support text-text-secondary">{label}</dt><dd className="font-medium tabular text-navy">{value}</dd></div>)}</dl>
      {d.scores.rated > 0 && (
        <div><h3 className="font-semibold text-navy">Score spread</h3><ul className="mt-1 flex flex-wrap gap-2">{d.scores.bands.map((b) => <li key={b.range}><Badge variant="neutral">{b.range}: {b.count}</Badge></li>)}</ul></div>
      )}
      {d.departments.length > 0 && (
        <div><h3 className="font-semibold text-navy">By department</h3><ul className="mt-1 space-y-1">{d.departments.map((x) => <li key={x.department}>{x.department}: {x.completed} of {x.total} completed</li>)}</ul></div>
      )}
    </div>
  );
}

function AddPeopleDialog({ cycleId, already, options, onClose, onSaved }: { cycleId: number; already: AssessmentRow[]; options?: CycleOptions; onClose: () => void; onSaved: () => void }) {
  const inCycle = new Set(already.map((r) => r.user_id));
  return (
    <PeoplePicker title="Add people" description="Choose the staff to be assessed in this review cycle." loading={!options} onClose={onClose}
      people={(options?.people ?? []).filter((p) => !inCycle.has(p.id))}
      onSave={async (ids) => {
        try { const res = await addCyclePeople(cycleId, ids); toast.success('People added', res.message); onSaved(); onClose(); } catch (err) { toast.error('Not added', (err as Error).message); }
      }} />
  );
}

function CycleDialog({ cycle, options, onClose, onSaved }: { cycle: Cycle | null; options?: CycleOptions; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({
    name: cycle?.name ?? '', type: cycle ? cycle.type ?? NONE : 'self', framework_id: NONE, test_id: cycle?.test_id ? String(cycle.test_id) : NONE, description: cycle?.description ?? '',
    status: cycle?.status ?? 'active', start_date: cycle?.start_date ?? '', end_date: cycle?.end_date ?? '',
  });
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const backwards = Boolean(v.start_date && v.end_date && v.end_date < v.start_date);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.name.trim()) return setError('Name is required.');
    setSaving(true); setError('');
    try {
      const res = await saveCycle(cycle?.id ?? null, {
        name: v.name.trim(), type: v.type === NONE ? '' : v.type, test_id: v.test_id === NONE ? '' : Number(v.test_id), start_date: v.start_date, end_date: v.end_date,
        ...(cycle ? { description: v.description, status: v.status } : { framework_id: v.framework_id === NONE ? '' : Number(v.framework_id) }),
      });
      toast.success('Saved', res.message); onSaved(); onClose();
    } catch (err) { setError((err as Error).message); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={cycle ? 'Edit review cycle' : 'New review cycle'} description="Managers rate their team against a framework over a set period.">
        <form onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Name" required>{(a) => <Input {...a} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Q3 2026 performance review" />}</Field>
          <Field label="Type">{(a) => <Select {...a} value={v.type} onValueChange={(type) => set({ type })} options={[...(v.type === NONE ? [{ value: NONE, label: 'Not set' }] : []), ...Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))]} />}</Field>
          {!cycle && <Field label="Framework" helper="Sets which competencies the cycle rates against. Leave empty for an ad-hoc cycle.">{(a) => <Select {...a} value={v.framework_id} onValueChange={(framework_id) => set({ framework_id })} options={[{ value: NONE, label: 'No framework (ad-hoc)' }, ...(options?.frameworks ?? []).map((f) => ({ value: String(f.id), label: f.name }))]} />}</Field>}
          <Field label="Written test" helper="The score of this test completes each person in the cycle.">{(a) => <Select {...a} value={v.test_id} onValueChange={(test_id) => set({ test_id })} options={[{ value: NONE, label: 'None' }, ...(options?.tests ?? []).map((t) => ({ value: String(t.id), label: t.title }))]} />}</Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Start date">{(a) => <Input {...a} type="date" value={v.start_date} onChange={(e) => set({ start_date: e.target.value })} />}</Field>
            <Field label="End date" error={backwards ? 'The end date is before the start date.' : undefined}>{(a) => <Input {...a} type="date" value={v.end_date} onChange={(e) => set({ end_date: e.target.value })} />}</Field>
          </div>
          {cycle && (
            <>
              <Field label="Status">{(a) => <Select {...a} value={v.status} onValueChange={(status) => set({ status: status as Cycle['status'] })} options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))} />}</Field>
              <Field label="Description">{(a) => <Textarea {...a} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
            </>
          )}
          {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={backwards}>{cycle ? 'Save' : 'Create review cycle'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
