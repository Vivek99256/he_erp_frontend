'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { deleteJourney, fetchOnboarding, probationAction, saveJourney, type Journey, type OnboardingData } from '@/services/onboarding';
import { toast } from '@/stores/toast-store';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { JourneyDialog, STAGE_OPTIONS, nice } from './journey-dialog';
import { NONE } from './posting-form';
import { RecordForm, type FormField } from './record-form';

const stageName = (value: string) => STAGE_OPTIONS.find((s) => s.value === value)?.label ?? value;
const day = (value: string | null) => (value ? fmtDate(value) : '-');

/** People & Competency > Talent Management > Onboarding. */
export function OnboardingScreen() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState('journeys');
  const [open, setOpen] = React.useState<number | null>(null);
  const q = useQuery({ queryKey: ['live', 'onboarding'], queryFn: fetchOnboarding, enabled: ready });
  const run: Run = async (action) => {
    try {
      toast.success((await action()).message);
      ['onboarding', 'journey'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
      return true;
    } catch (e) { toast.error((e as Error).message); return false; }
  };

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Onboarding sections">
          <TabsTrigger value="journeys">Journeys</TabsTrigger>
          <TabsTrigger value="tasks">Preboarding tasks</TabsTrigger>
          <TabsTrigger value="probation">Probation and confirmation</TabsTrigger>
        </TabsList>
      </Tabs>
      {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        : !q.data ? <Loading />
        : tab === 'tasks' ? <Tasks data={q.data} onOpen={setOpen} />
        : tab === 'probation' ? <Probation data={q.data} run={run} />
        : <Journeys data={q.data} run={run} onOpen={setOpen} />}
      {open !== null && q.data && <JourneyDialog id={open} data={q.data} run={run} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Journeys({ data, run, onOpen }: { data: OnboardingData; run: Run; onOpen: (id: number) => void }) {
  const [search, setSearch] = React.useState('');
  const [stage, setStage] = React.useState(NONE);
  const [edit, setEdit] = React.useState<Journey | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Journey | null>(null);
  const rows = data.journeys.filter((j) => (stage === NONE || j.stage === stage) && `${j.candidate_name} ${j.position ?? ''} ${j.department ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const opts = (list: { id: number; name: string }[]) => list.map((x) => ({ value: String(x.id), label: x.name }));
  const fields: FormField[] = [
    ...(edit === 'new' ? [
      { key: 'offer_id', label: 'From an accepted offer', type: 'select' as const, options: opts(data.options.offers) },
      { key: 'employee_id', label: 'Or an existing employee', type: 'select' as const, options: opts(data.options.staff) },
    ] : []),
    { key: 'candidate_name', label: edit === 'new' ? 'Or write the name' : 'Name' }, { key: 'candidate_email', label: 'E-mail', type: 'email' }, { key: 'candidate_phone', label: 'Phone' },
    { key: 'position', label: 'Position' }, { key: 'department_id', label: 'Department', type: 'select', options: opts(data.options.departments) }, { key: 'location', label: 'Work location' },
    { key: 'joining_date', label: 'Joining date', type: 'date' }, { key: 'manager_id', label: 'Manager', type: 'select', options: opts(data.options.staff) },
    { key: 'buddy_id', label: 'Buddy', type: 'select', options: opts(data.options.staff) }, { key: 'notes', label: 'Notes', type: 'area' },
  ];
  const count = (test: (j: Journey) => boolean) => data.journeys.filter(test).length;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['All journeys', data.journeys.length], ['Preboarding', count((j) => ['offer_accepted', 'preboarding'].includes(j.stage))],
          ['Settling in', count((j) => ['first_day', 'orientation', 'team_integration', 'probation'].includes(j.stage) && j.status !== 'completed')], ['Completed', count((j) => j.status === 'completed')]] as const)
          .map(([label, n]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{n}</p></Card>)}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search journeys" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, position or department…" /></div>
          <Select className="w-48" aria-label="Stage" value={stage} onValueChange={setStage} options={[{ value: NONE, label: 'Stage: all' }, ...STAGE_OPTIONS]} />
          <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('onboarding.csv', ['Hire', 'Position', 'Department', 'Joining', 'Stage', 'Status', 'Tasks done', 'Manager', 'Buddy'],
            rows.map((j) => [j.candidate_name, j.position, j.department, j.joining_date, stageName(j.stage), nice(j.status), `${j.tasks_done}/${j.tasks_total}`, j.manager, j.buddy]))}><Download />Export</Button>
          <Button onClick={() => setEdit('new')}><Plus />Start onboarding</Button>
        </div>
        {rows.length === 0 ? <EmptyState title="No onboarding journeys" description="Start one from an accepted offer, an employee or a name." />
          : (
            <Table head={['Hire', 'Position', 'Joining', 'Stage', 'Progress', 'Status', 'Actions']}>
              {rows.map((j) => (
                <tr key={j.id}>
                  <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => onOpen(j.id)}>{j.candidate_name}</button><span className="block text-support text-text-secondary">{j.department}</span></Td>
                  <Td>{j.position ?? '-'}</Td>
                  <Td className="whitespace-nowrap">{day(j.joining_date)}</Td>
                  <Td>{stageName(j.stage)}</Td>
                  <Td className="tabular">{j.tasks_done} of {j.tasks_total} tasks</Td>
                  <Td><Badge variant={j.status === 'completed' ? 'success' : j.status === 'cancelled' ? 'danger' : 'neutral'}>{nice(j.status)}</Badge></Td>
                  <Td className="whitespace-nowrap">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${j.candidate_name}`} onClick={() => setEdit(j)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${j.candidate_name}`} onClick={() => setRemoving(j)}><Trash2 /></Button>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        {edit && <RecordForm title={edit === 'new' ? 'Start onboarding' : `Edit ${edit.candidate_name}`} fields={fields} initial={edit === 'new' ? undefined : (edit as unknown as Record<string, unknown>)} onClose={() => setEdit(null)}
          onSave={(values) => run(async () => saveJourney(edit === 'new' ? null : edit.id, await values()))} />}
        <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Remove this onboarding?" description={removing?.candidate_name ?? ''} confirmLabel="Remove" destructive
          onConfirm={async () => { if (removing && await run(() => deleteJourney(removing.id))) setRemoving(null); }} />
      </Card>
    </>
  );
}

function Tasks({ data, onOpen }: { data: OnboardingData; onOpen: (id: number) => void }) {
  const [status, setStatus] = React.useState('open');
  const who = new Map(data.journeys.map((j) => [j.id, j.candidate_name]));
  const rows = data.tasks.filter((t) => status === NONE || (status === 'open' ? t.status !== 'completed' : t.status === status))
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));

  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3">
        <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: 'open', label: 'Not completed' }, { value: 'completed', label: 'Completed' }, { value: 'blocked', label: 'Blocked' }, { value: NONE, label: 'All' }]} />
      </div>
      {rows.length === 0 ? <EmptyState title="No tasks" description="Every new journey gets the standard checklist." />
        : (
          <Table head={['Task', 'Hire', 'Category', 'Owner', 'Due date', 'Status']}>
            {rows.slice(0, 500).map((t) => (
              <tr key={t.id}>
                <Td className="text-navy">{t.title}</Td>
                <Td><button type="button" className="text-primary hover:underline" onClick={() => onOpen(t.journey_id)}>{who.get(t.journey_id)}</button></Td>
                <Td>{t.category ? nice(t.category) : '-'}</Td>
                <Td>{t.owner ?? '-'}</Td>
                <Td className="whitespace-nowrap">{day(t.due_date)}</Td>
                <Td><Badge variant={t.status === 'completed' ? 'success' : t.status === 'blocked' ? 'danger' : 'neutral'}>{nice(t.status)}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
    </Card>
  );
}

function Probation({ data, run }: { data: OnboardingData; run: Run }) {
  const [act, setAct] = React.useState<{ journey: Journey; action: 'set' | 'confirm' | 'extend' | 'terminate' } | null>(null);
  const rows = data.journeys.filter((j) => j.status !== 'cancelled' || j.confirmation_status === 'terminated');
  const TITLE = { set: 'Probation dates', confirm: 'Confirm', extend: 'Extend probation', terminate: 'End employment at probation' };
  const fields: Record<string, FormField[]> = {
    set: [{ key: 'probation_start', label: 'Probation starts', type: 'date', required: true }, { key: 'probation_end', label: 'Probation ends', type: 'date', required: true }],
    confirm: [{ key: 'effective_date', label: 'Confirmed on', type: 'date' }, { key: 'notes', label: 'Notes', type: 'area' }],
    extend: [{ key: 'extension_end', label: 'New end date', type: 'date', required: true }, { key: 'notes', label: 'Notes', type: 'area' }],
    terminate: [{ key: 'effective_date', label: 'Last day', type: 'date' }, { key: 'notes', label: 'Reason', type: 'area', required: true }],
  };

  return (
    <Card className="overflow-hidden">
      {rows.length === 0 ? <EmptyState title="No probation records" description="Start a journey, then set its probation dates." />
        : (
          <Table head={['Employee', 'Position', 'Probation', 'Days left', 'Decision', 'Actions']}>
            {rows.map((j) => {
              const end = j.extension_end ?? j.probation_end;
              const decided = j.confirmation_status === 'confirmed' || j.confirmation_status === 'terminated';
              const left = end && !decided ? Math.ceil((new Date(end).getTime() - Date.now()) / 86400000) : null;
              return (
                <tr key={j.id}>
                  <Td className="font-medium text-navy">{j.candidate_name}</Td>
                  <Td>{j.position ?? '-'}</Td>
                  <Td className="whitespace-nowrap">{j.probation_start ? `${day(j.probation_start)} to ${day(end)}` : 'Not set'}</Td>
                  <Td className={`tabular ${left !== null && left < 0 ? 'text-danger' : ''}`}>{left === null ? '-' : left < 0 ? `${-left} overdue` : left}</Td>
                  <Td><Badge variant={j.confirmation_status === 'confirmed' ? 'success' : j.confirmation_status === 'terminated' ? 'danger' : 'neutral'}>{nice(j.confirmation_status)}</Badge>
                    {j.confirmation_notes && <span className="block text-support text-text-secondary">{j.confirmation_notes}</span>}</Td>
                  <Td className="whitespace-nowrap">
                    {!decided && <>
                      <Button variant="ghost" size="sm" onClick={() => setAct({ journey: j, action: 'set' })}>Dates</Button>
                      {j.probation_end && <>
                        <Button variant="ghost" size="sm" onClick={() => setAct({ journey: j, action: 'confirm' })}>Confirm</Button>
                        <Button variant="ghost" size="sm" onClick={() => setAct({ journey: j, action: 'extend' })}>Extend</Button>
                        <Button variant="ghost" size="sm" onClick={() => setAct({ journey: j, action: 'terminate' })}>End</Button>
                      </>}
                    </>}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      {act && <RecordForm title={`${TITLE[act.action]}: ${act.journey.candidate_name}`} description={act.action === 'set' ? '' : 'Recorded in onboarding only. The staff record is not changed.'}
        fields={fields[act.action]} initial={act.journey as unknown as Record<string, unknown>} onClose={() => setAct(null)}
        onSave={(values) => run(async () => probationAction(act.journey.id, { ...(await values()), action: act.action }))} />}
    </Card>
  );
}
