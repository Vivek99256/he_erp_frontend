'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Download, Pencil, Play, Plus, Send, Square, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { plural } from './records-card';
import {
  advanceReview, assignReviewer, cycleAction, decideAppraisal, deletePerf, fetchPerformance, fetchReview, savePerf, saveReview,
  type Cycle, type PerfKind, type PerformanceData, type Review,
} from '@/services/performance';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { nice } from './journey-dialog';
import { NONE, picks } from './posting-form';
import { RecordForm, type FormField } from './record-form';
import { useRunAndReload } from './use-run';

const choices = (values: string[]) => values.map((value) => ({ value, label: nice(value) }));
const opts = (list: { id: number; name: string }[]) => list.map((x) => ({ value: String(x.id), label: x.name }));
const text = (value: unknown) => (value === null || value === undefined || value === '' ? '-' : String(value));
const day = (value: unknown) => (value ? fmtDate(String(value)) : '-');
const tone = (status: string) => (['completed', 'approved', 'achieved', 'active'].includes(status) ? 'success' : ['rejected', 'missed', 'cancelled'].includes(status) ? 'danger' : 'neutral');

/** People & Competency > Talent Management > Performance Reviews & Appraisals. */
export function PerformanceScreen() {
  const { ready } = useLive();
  const [tab, setTab] = React.useState('reviews');
  const q = useQuery({ queryKey: ['live', 'performance'], queryFn: fetchPerformance, enabled: ready });
  const run = useRunAndReload(['performance', 'review']);

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Performance sections">
          <TabsTrigger value="reviews">Reviews</TabsTrigger>
          <TabsTrigger value="cycles">Cycles</TabsTrigger>
          <TabsTrigger value="goals">Goals</TabsTrigger>
          <TabsTrigger value="appraisals">Appraisals</TabsTrigger>
          <TabsTrigger value="calibrations">Calibration</TabsTrigger>
          <TabsTrigger value="grid">9-Box</TabsTrigger>
        </TabsList>
      </Tabs>
      {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        : !q.data ? <Loading />
        : tab === 'reviews' ? <Reviews data={q.data} run={run} />
        : tab === 'grid' ? <NineBox data={q.data} />
        : <Records key={tab} kind={tab as PerfKind} data={q.data} run={run} />}
    </div>
  );
}

function useCyclePick(data: PerformanceData) {
  const [cycle, setCycle] = React.useState(() => String(data.cycles[0]?.id ?? NONE));
  const select = <Select className="w-48" aria-label="Cycle" value={cycle} onValueChange={setCycle} options={[{ value: NONE, label: 'Cycle: all' }, ...data.cycles.map((c) => ({ value: String(c.id), label: c.name }))]} />;
  return { select, within: (id: unknown) => cycle === NONE || String(id) === cycle };
}

function Reviews({ data, run }: { data: PerformanceData; run: Run }) {
  const { select, within } = useCyclePick(data);
  const [stage, setStage] = React.useState(NONE);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [open, setOpen] = React.useState<number | null>(null);
  const rows = data.reviews.filter((r) => within(r.cycle_id) && (stage === NONE || r.stage === stage));
  const stages = ['self_review', 'manager_review', 'calibration', 'final_review', 'completed'];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stages.map((s) => <Card key={s} className="p-3"><p className="text-support text-text-secondary">{nice(s)}</p><p className="text-lg font-semibold tabular text-navy">{data.reviews.filter((r) => within(r.cycle_id) && r.stage === s).length}</p></Card>)}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          {select}
          <Select className="w-48" aria-label="Stage" value={stage} onValueChange={setStage} options={[{ value: NONE, label: 'Stage: all' }, ...choices(stages)]} />
          {picked.length > 0 && <Select className="w-48" aria-label="Assign reviewer" value={NONE} onValueChange={async (v) => { if (v !== NONE && await run(() => assignReviewer(picked, Number(v)))) setPicked([]); }} options={picks(data.options.staff, `Assign reviewer to ${picked.length}`)} />}
          <Button className="ml-auto" variant="outline" disabled={!rows.length} onClick={() => downloadCsv('reviews.csv', ['Employee', 'Department', 'Role', 'Reviewer', 'Stage', 'Self', 'Manager', 'Calibrated', 'Rating'],
            rows.map((r) => [r.employee, r.department, r.jobrole, r.manager, nice(r.stage), r.self_rating, r.manager_rating, r.calibrated_rating, r.overall_rating_label]))}><Download />Export</Button>
        </div>
        {rows.length === 0 ? <EmptyState title="No reviews" description="Create a cycle and launch it." />
          : (
            <Table head={['', 'Employee', 'Reviewer', 'Stage', 'Self', 'Manager', 'Rating']}>
              {rows.slice(0, 500).map((r) => (
                <tr key={r.id}>
                  <Td><input type="checkbox" aria-label={`Select ${r.employee}`} checked={picked.includes(r.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, r.id] : s.filter((i) => i !== r.id)))} /></Td>
                  <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.employee}</button><span className="block text-support text-text-secondary">{[r.jobrole, r.department].filter(Boolean).join(' · ')}</span></Td>
                  <Td>{r.manager ?? 'Not assigned'}</Td>
                  <Td><Badge variant={tone(r.stage)}>{nice(r.stage)}</Badge></Td>
                  <Td className="tabular">{text(r.self_rating)}</Td>
                  <Td className="tabular">{text(r.manager_rating)}</Td>
                  <Td>{r.overall_rating === null ? '-' : `${r.overall_rating} of ${r.scale} · ${r.overall_rating_label}`}</Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
      {open !== null && <ReviewDialog id={open} data={data} run={run} onClose={() => setOpen(null)} />}
    </>
  );
}

function ReviewDialog({ id, data, run, onClose }: { id: number; data: PerformanceData; run: Run; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'review', id], queryFn: () => fetchReview(id) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={q.data?.employee ?? 'Review'} description={q.data ? `${nice(q.data.stage)} · rated out of ${q.data.scale}` : ''}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading />
          : <ReviewBody key={q.dataUpdatedAt} review={q.data} data={data} run={run} />}
      </DialogContent>
    </Dialog>
  );
}

function ReviewBody({ review: r, data, run }: { review: Awaited<ReturnType<typeof fetchReview>>; data: PerformanceData; run: Run }) {
  const [v, setV] = React.useState({
    manager_id: r.manager_id ? String(r.manager_id) : NONE, manager_rating: r.manager_rating ?? '', manager_comments: r.manager_comments ?? '', calibrated_rating: r.calibrated_rating ?? '',
    potential_rating: r.potential_rating ?? '', calibration_session_id: r.calibration_session_id ? String(r.calibration_session_id) : NONE, note: '',
  });
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const done = r.stage === 'completed';
  const num = (x: string) => (x === '' ? null : Number(x));
  const save = () => run(() => saveReview(r.id, {
    manager_id: v.manager_id === NONE ? null : Number(v.manager_id), manager_rating: num(v.manager_rating), manager_comments: v.manager_comments || null,
    calibrated_rating: num(v.calibrated_rating), potential_rating: num(v.potential_rating), calibration_session_id: v.calibration_session_id === NONE ? null : Number(v.calibration_session_id), note: v.note || null,
  }));
  const rating = (label: string, key: 'manager_rating' | 'calibrated_rating' | 'potential_rating') => (
    <Field label={label}>{(f) => <Input {...f} type="number" min={0} max={r.scale} step={0.5} disabled={done} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <div className="max-h-[70vh] space-y-3 overflow-y-auto px-0.5 text-sm">
      <p className="text-navy"><span className="font-medium">Self rating:</span> {text(r.self_rating)} <span className="block whitespace-pre-line text-text-secondary">{r.self_comments}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Reviewer">{(f) => <Select {...f} disabled={done} value={v.manager_id} onValueChange={(manager_id) => set({ manager_id })} options={picks(data.options.staff, 'Not assigned')} />}</Field>
        <Field label="Calibration session">{(f) => <Select {...f} disabled={done} value={v.calibration_session_id} onValueChange={(calibration_session_id) => set({ calibration_session_id })}
          options={picks(data.calibrations.filter((c) => c.cycle_id === r.cycle_id), 'Not in a session')} />}</Field>
        {rating('Manager rating', 'manager_rating')}
        {rating('Calibrated rating', 'calibrated_rating')}
        {rating('Potential', 'potential_rating')}
      </div>
      <Field label="Manager comments">{(f) => <Textarea {...f} rows={2} disabled={done} value={v.manager_comments} onChange={(e) => set({ manager_comments: e.target.value })} />}</Field>
      {!done && <Field label="Add a note (HR only)">{(f) => <Textarea {...f} rows={2} value={v.note} onChange={(e) => set({ note: e.target.value })} />}</Field>}
      {r.goals.length > 0 && <ul className="divide-y divide-border">{r.goals.map((g) => <li key={g.id} className="flex justify-between gap-2 py-1.5 text-navy"><span>{g.title}</span><span className="tabular">{g.progress}%</span></li>)}</ul>}
      {r.notes.map((n) => <p key={n.id} className="text-navy">{n.body}<span className="block text-support text-text-secondary">{[n.author, fmtDate(n.created_at)].filter(Boolean).join(' · ')}</span></p>)}
      <div className="flex flex-wrap justify-end gap-2">
        {r.stage !== 'self_review' && <Button variant="outline" onClick={() => run(() => advanceReview(r.id, 'back'))}>Send back a stage</Button>}
        {!done && <Button variant="outline" onClick={() => run(() => advanceReview(r.id, 'next'))}>Advance stage</Button>}
        {!done && <Button onClick={save}>Save</Button>}
      </div>
    </div>
  );
}

/** Cycles, goals, appraisals and calibration sessions: a table and one form each. */
function Records({ kind, data, run }: { kind: PerfKind; data: PerformanceData; run: Run }) {
  const [edit, setEdit] = React.useState<Record<string, string | number | null> | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<number | null>(null);
  const [launching, setLaunching] = React.useState<Cycle | null>(null);
  const staff = opts(data.options.staff);
  const cycles = opts(data.cycles);
  const fields: Record<PerfKind, FormField[]> = {
    cycles: [
      { key: 'name', label: 'Name', required: true }, { key: 'cycle_type', label: 'Cycle type', type: 'select', required: true, options: choices(['annual', 'half_yearly', 'quarterly', 'probation', 'project']) },
      { key: 'rating_scale_max', label: 'Rated out of', type: 'number', required: true }, { key: 'period_start', label: 'Period from', type: 'date' }, { key: 'period_end', label: 'Period to', type: 'date' },
      { key: 'self_review_due', label: 'Self review due', type: 'date' }, { key: 'manager_review_due', label: 'Manager review due', type: 'date' }, { key: 'calibration_due', label: 'Calibration due', type: 'date' },
      { key: 'final_review_due', label: 'Final review due', type: 'date' }, { key: 'description', label: 'Description', type: 'area' },
    ],
    goals: [
      { key: 'user_id', label: 'Employee', type: 'select', required: true, options: staff }, { key: 'title', label: 'Goal', required: true }, { key: 'cycle_id', label: 'Cycle', type: 'select', options: cycles },
      { key: 'category', label: 'Category', type: 'select', options: choices(['kra', 'kpi', 'okr', 'competency', 'project']) }, { key: 'weightage', label: 'Weight (%)', type: 'number' }, { key: 'metric', label: 'Measure' },
      { key: 'target_value', label: 'Target' }, { key: 'achieved_value', label: 'Achieved' }, { key: 'start_date', label: 'Start date', type: 'date' }, { key: 'due_date', label: 'Due date', type: 'date' },
      { key: 'progress', label: 'Progress (%)', type: 'number' }, { key: 'status', label: 'Goal status', type: 'select', options: choices(['draft', 'active', 'achieved', 'partially_achieved', 'missed', 'cancelled']) },
      { key: 'description', label: 'Description', type: 'area' },
    ],
    appraisals: [
      { key: 'user_id', label: 'Employee', type: 'select', required: true, options: staff }, { key: 'cycle_id', label: 'Cycle', type: 'select', options: cycles }, { key: 'final_rating', label: 'Final rating', type: 'number' },
      { key: 'recommendation', label: 'Recommendation', type: 'select', options: [{ value: 'promote', label: 'Promote' }, { value: 'retain', label: 'Retain' }, { value: 'pip', label: 'Improvement plan' }, { value: 'exit', label: 'Exit' }, { value: 'lateral_move', label: 'Lateral move' }] },
      { key: 'current_designation', label: 'Current designation' }, { key: 'proposed_designation', label: 'Proposed designation' }, { key: 'current_grade', label: 'Current grade' }, { key: 'proposed_grade', label: 'New grade' },
      { key: 'effective_date', label: 'Effective date', type: 'date' }, { key: 'remarks', label: 'Comments', type: 'area' },
    ],
    calibrations: [
      { key: 'name', label: 'Name', required: true }, { key: 'cycle_id', label: 'Cycle', type: 'select', required: true, options: cycles }, { key: 'department_id', label: 'Department', type: 'select', options: opts(data.options.departments) },
      { key: 'facilitator_id', label: 'Facilitator', type: 'select', options: staff }, { key: 'scheduled_at', label: 'Date', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: choices(['scheduled', 'in_progress', 'completed', 'locked']) }, { key: 'notes', label: 'Notes', type: 'area' },
    ],
  };
  const one = { cycles: 'cycle', goals: 'goal', appraisals: 'appraisal', calibrations: 'session' }[kind];
  const head = {
    cycles: ['Name', 'Type', 'Period', 'Reviews', 'Status'], goals: ['Employee', 'Goal', 'Due date', 'Progress', 'Status'],
    appraisals: ['Employee', 'Final rating', 'Recommendation', 'Proposed', 'Status'], calibrations: ['Name', 'Department', 'Facilitator', 'Participants', 'Status'],
  }[kind];
  const rows = data[kind] as unknown as Record<string, string | number | null>[];
  const cells = (r: Record<string, string | number | null>): React.ReactNode[] => ({
    cycles: [r.name, nice(r.cycle_type), `${day(r.period_start)} to ${day(r.period_end)}`, `${r.completed} of ${r.reviews} done`],
    goals: [r.employee, r.title, day(r.due_date), `${r.progress}%`],
    appraisals: [r.employee, r.final_rating ? `${r.final_rating} · ${r.final_rating_label}` : '-', r.recommendation ? nice(r.recommendation) : '-', [r.proposed_designation, r.proposed_grade].filter(Boolean).join(' · ') || '-'],
    calibrations: [r.name, text(r.department), text(r.facilitator), r.participants],
  })[kind];

  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end gap-2 border-b border-border p-3"><Button onClick={() => setEdit('new')}><Plus />New {one}</Button></div>
      {rows.length === 0 ? <EmptyState title={`No ${plural(one)} yet`} description="" />
        : (
          <Table head={[...head, 'Actions']}>
            {rows.map((r) => {
              const id = Number(r.id);
              const status = String(r.status);
              return (
                <tr key={id}>
                  {cells(r).map((c, i) => <Td key={i} className={i === 0 ? 'font-medium text-navy' : ''}>{c}</Td>)}
                  <Td><Badge variant={tone(status)}>{nice(status)}</Badge></Td>
                  <Td className="whitespace-nowrap">
                    {kind === 'cycles' && (status === 'draft' || status === 'active') && <Button variant="ghost" size="icon-sm" aria-label={`Launch ${r.name}`} onClick={() => setLaunching(r as unknown as Cycle)}><Play /></Button>}
                    {kind === 'cycles' && status === 'active' && <Button variant="ghost" size="icon-sm" aria-label={`Close ${r.name}`} onClick={() => run(() => cycleAction(id, { action: 'close' }))}><Square /></Button>}
                    {kind === 'cycles' && status === 'closed' && <Button variant="ghost" size="sm" onClick={() => run(() => cycleAction(id, { action: 'reopen' }))}>Reopen</Button>}
                    {kind === 'appraisals' && (status === 'draft' || status === 'rejected') && <Button variant="ghost" size="icon-sm" aria-label="Send for approval" onClick={() => run(() => decideAppraisal(id, 'submit'))}><Send /></Button>}
                    {kind === 'appraisals' && status === 'pending_approval' && <>
                      <Button variant="ghost" size="icon-sm" aria-label="Approve" onClick={() => run(() => decideAppraisal(id, 'approve'))}><Check /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Reject" onClick={() => run(() => decideAppraisal(id, 'reject'))}><X /></Button>
                    </>}
                    <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setEdit(r)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Delete" onClick={() => setRemoving(id)}><Trash2 /></Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      {edit && <RecordForm title={`${edit === 'new' ? 'New' : 'Edit'} ${one}`} fields={fields[kind]}
        initial={edit === 'new' ? (kind === 'cycles' ? { rating_scale_max: 5, cycle_type: 'annual' } : undefined) : { ...edit, scheduled_at: edit.scheduled_at ? String(edit.scheduled_at).slice(0, 10) : null }}
        onClose={() => setEdit(null)} onSave={(values) => run(async () => savePerf(kind, edit === 'new' ? null : Number(edit.id), await values()))} />}
      {launching && <RecordForm title={`Launch ${launching.name}`} description="A review is made for every active employee who does not have one yet."
        fields={[{ key: 'department_id', label: 'Only this department', type: 'select', options: opts(data.options.departments) }, { key: 'manager_id', label: 'Reviewer for all of them', type: 'select', options: staff }]}
        onClose={() => setLaunching(null)} onSave={(values) => run(async () => cycleAction(launching.id, { ...(await values()), action: 'launch' }))} />}
      <ConfirmDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)} title={`Delete this ${one}?`} description="" confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing !== null && await run(() => deletePerf(kind, removing))) setRemoving(null); }} />
    </Card>
  );
}

/** Performance against potential, each in three equal bands of the cycle's scale. */
function NineBox({ data }: { data: PerformanceData }) {
  const { select, within } = useCyclePick(data);
  const band = (value: number, scale: number) => Math.min(2, Math.floor((value / scale) * 3));
  const placed = data.reviews.filter((r) => within(r.cycle_id) && r.overall_rating !== null && r.potential_rating !== null);
  const cell = (perf: number, potential: number) => placed.filter((r: Review) => band(r.overall_rating!, r.scale) === perf && band(Number(r.potential_rating), r.scale) === potential);
  const names = ['Low', 'Medium', 'High'];

  return (
    <Card className="space-y-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">{select}<p className="text-support text-text-secondary">{placed.length} people with both a rating and a potential mark</p></div>
      <div className="grid grid-cols-3 gap-2">
        {[2, 1, 0].flatMap((potential) => [0, 1, 2].map((perf) => (
          <div key={`${potential}-${perf}`} className="min-h-28 rounded-control border border-border bg-background p-2 text-sm">
            <p className="text-support font-semibold text-text-secondary">{names[potential]} potential · {names[perf]} performance</p>
            <ul className="mt-1 text-navy">{cell(perf, potential).slice(0, 12).map((r) => <li key={r.id}>{r.employee}</li>)}</ul>
            {cell(perf, potential).length > 12 && <p className="text-support text-text-secondary">and {cell(perf, potential).length - 12} more</p>}
          </div>
        )))}
      </div>
    </Card>
  );
}
