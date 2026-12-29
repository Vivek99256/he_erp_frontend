'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, CheckCheck, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { decideMove, deleteMobility, fetchMobility, saveMobility, type MobilityKind, type Row } from '@/services/mobility';
import { Loading } from '@/features/competency/shared';
import { nice } from './journey-dialog';
import type { FormField } from './record-form';
import { RecordsCard } from './records-card';
import { useRunAndReload } from './use-run';

const choices = (values: string[]) => values.map((value) => ({ value, label: nice(value) }));
const opts = (list: { id: number; name: string }[]) => list.map((x) => ({ value: String(x.id), label: x.name }));
type Column = [string, (r: Row) => React.ReactNode, (r: Row) => string];
const col = (head: string, text: (r: Row) => unknown): Column => { const t = (r: Row) => String(text(r) ?? '-'); return [head, t, t]; };
const badge = (head: string, key: string, good: string[], bad: string[]): Column => [head,
  (r) => <Badge variant={good.includes(String(r[key])) ? 'success' : bad.includes(String(r[key])) ? 'danger' : 'neutral'}>{nice(r[key])}</Badge>, (r) => nice(r[key])];
const day = (head: string, key: string) => col(head, (r) => (r[key] ? fmtDate(String(r[key])) : '-'));

/** People & Competency > Talent Management > Mobility & Succession. */
export function MobilityScreen() {
  const { ready } = useLive();
  const [tab, setTab] = React.useState<MobilityKind>('jobs');
  const q = useQuery({ queryKey: ['live', 'mobility'], queryFn: fetchMobility, enabled: ready });
  const run = useRunAndReload(['mobility']);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  const staff = opts(d.options.staff);
  const departments = opts(d.options.departments);
  const title = (list: Row[], id: unknown, key: string) => String(list.find((x) => x.id === Number(id))?.[key] ?? '-');

  const config: Record<MobilityKind, { one: string; columns: Column[]; fields: FormField[] }> = {
    jobs: {
      one: 'internal job',
      columns: [col('Title', (r) => r.title), col('Department', (r) => r.department), col('Location', (r) => r.location), col('Positions', (r) => r.positions), day('Closing date', 'closing_date'), badge('Status', 'status', ['open'], [])],
      fields: [{ key: 'title', label: 'Title', required: true }, { key: 'department_id', label: 'Department', type: 'select', options: departments }, { key: 'location', label: 'Location' }, { key: 'grade', label: 'Grade' },
        { key: 'positions', label: 'Positions', type: 'number' }, { key: 'hiring_manager_id', label: 'Hiring manager', type: 'select', options: staff }, { key: 'posted_on', label: 'Posted on', type: 'date' },
        { key: 'closing_date', label: 'Closing date', type: 'date' }, { key: 'status', label: 'Status', type: 'select', options: choices(['open', 'on_hold', 'closed']) },
        { key: 'eligibility', label: 'Eligibility', type: 'area' }, { key: 'description', label: 'Description', type: 'area' }],
    },
    moves: {
      one: 'move',
      columns: [col('Employee', (r) => r.employee), col('Type', (r) => nice(r.request_type)), col('To', (r) => [r.to_jobrole, r.department, r.to_location].filter(Boolean).join(' · ') || '-'), day('Effective', 'effective_date'), badge('Status', 'status', ['approved', 'completed'], ['rejected'])],
      fields: [{ key: 'employee_id', label: 'Employee', type: 'select', required: true, options: staff },
        { key: 'request_type', label: 'Type', type: 'select', required: true, options: choices(['transfer', 'promotion', 'internal_application', 'lateral_move']) },
        { key: 'internal_job_id', label: 'For the internal job', type: 'select', options: d.jobs.map((j) => ({ value: String(j.id), label: String(j.title) })) },
        { key: 'to_department_id', label: 'To department', type: 'select', options: departments }, { key: 'from_jobrole', label: 'From role' }, { key: 'to_jobrole', label: 'To role' },
        { key: 'from_location', label: 'From location' }, { key: 'to_location', label: 'To location' }, { key: 'requested_on', label: 'Requested on', type: 'date' },
        { key: 'effective_date', label: 'Effective date', type: 'date' }, { key: 'reason', label: 'Reason', type: 'area' }],
    },
    plans: {
      one: 'succession plan',
      columns: [col('Position', (r) => r.position_title), col('Department', (r) => r.department), col('Incumbent', (r) => r.incumbent), col('Criticality', (r) => nice(r.criticality)), col('Successors', (r) => r.successors), badge('Coverage', 'coverage_status', ['covered'], ['gap'])],
      fields: [{ key: 'position_title', label: 'Position', required: true }, { key: 'department_id', label: 'Department', type: 'select', options: departments }, { key: 'incumbent_id', label: 'Incumbent', type: 'select', options: staff },
        { key: 'grade', label: 'Grade' }, { key: 'location', label: 'Location' }, { key: 'criticality', label: 'Criticality', type: 'select', options: choices(['low', 'medium', 'high', 'critical']) },
        { key: 'risk_of_loss', label: 'Risk of loss', type: 'select', options: choices(['low', 'medium', 'high']) }, { key: 'notes', label: 'Notes', type: 'area' }],
    },
    candidates: {
      one: 'successor',
      columns: [col('Employee', (r) => r.employee), col('For position', (r) => title(d.plans, r.plan_id, 'position_title')), col('Readiness', (r) => nice(r.readiness)), col('Potential', (r) => r.potential_score), col('Performance', (r) => r.performance_score)],
      fields: [{ key: 'plan_id', label: 'Position', type: 'select', required: true, options: d.plans.map((p) => ({ value: String(p.id), label: String(p.position_title) })) },
        { key: 'employee_id', label: 'Employee', type: 'select', required: true, options: staff },
        { key: 'readiness', label: 'Readiness', type: 'select', required: true, options: [{ value: 'ready-now', label: 'Ready now' }, { value: 'ready-1-2-years', label: 'Ready in 1-2 years' }, { value: 'ready-2-plus-years', label: 'Ready in 2+ years' }] },
        { key: 'potential_score', label: 'Potential (1-10)', type: 'number' }, { key: 'performance_score', label: 'Performance (1-10)', type: 'number' }, { key: 'development_notes', label: 'Development notes', type: 'area' }],
    },
    pools: {
      one: 'talent pool',
      columns: [col('Name', (r) => r.name), col('Description', (r) => r.description), col('Members', (r) => d.members.filter((m) => m.pool_id === r.id).length), badge('Status', 'status', ['Active'], [])],
      fields: [{ key: 'name', label: 'Name', required: true }, { key: 'status', label: 'Status', type: 'select', options: choices(['Active', 'Inactive']) }, { key: 'description', label: 'Description', type: 'area' }],
    },
    members: {
      one: 'pool member',
      columns: [col('Employee', (r) => r.employee), col('Pool', (r) => title(d.pools, r.pool_id, 'name')), day('Added on', 'added_on')],
      fields: [{ key: 'pool_id', label: 'Pool', type: 'select', required: true, options: d.pools.map((p) => ({ value: String(p.id), label: String(p.name) })) },
        { key: 'user_id', label: 'Employee', type: 'select', required: true, options: staff }, { key: 'added_on', label: 'Added on', type: 'date' }],
    },
  };
  const c = config[tab];
  const act = (r: Row) => (tab !== 'moves' ? null : r.status === 'pending' ? <>
    <Button variant="ghost" size="icon-sm" aria-label="Approve" onClick={() => run(() => decideMove(r.id, 'approve'))}><Check /></Button>
    <Button variant="ghost" size="icon-sm" aria-label="Reject" onClick={() => run(() => decideMove(r.id, 'reject'))}><X /></Button>
  </> : r.status === 'approved' ? <Button variant="ghost" size="icon-sm" aria-label="Mark completed" onClick={() => run(() => decideMove(r.id, 'complete'))}><CheckCheck /></Button> : null);

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(t) => setTab(t as MobilityKind)}>
        <TabsList aria-label="Mobility sections">
          <TabsTrigger value="jobs">Internal jobs</TabsTrigger>
          <TabsTrigger value="moves">Moves</TabsTrigger>
          <TabsTrigger value="plans">Succession plans</TabsTrigger>
          <TabsTrigger value="candidates">Successors</TabsTrigger>
          <TabsTrigger value="pools">Talent pools</TabsTrigger>
          <TabsTrigger value="members">Pool members</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === 'moves' && <p className="text-support text-text-secondary">A move is recorded here. The staff record is not changed.</p>}
      <RecordsCard key={tab} one={c.one} rows={d[tab]} columns={c.columns} fields={c.fields} run={run} actions={act}
        save={(id, body) => saveMobility(tab, id, body)} remove={(id) => deleteMobility(tab, id)} />
    </div>
  );
}
