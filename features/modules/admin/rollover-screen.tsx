'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { EMPTY_ACADEMIC_SCOPE, AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchRollover, fetchRolloverPreview, fetchRolloverStudents, moveStudents, runRollover, type RolloverInfo } from '@/services/admin-year';
import { toast } from '@/stores/toast-store';
import { ConfirmPhrase } from './common';

const yearLabel = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** Rollover: copy the year's set-up into the next academic year and move students to their next semester. */
export function RolloverScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'rollover', institute_id, syear, term_id], queryFn: fetchRollover, enabled: ready, staleTime: 0, retry: false });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const d = q.data;
  const dest = d.destination;
  return (
    <div className="space-y-4">
      <Alert variant="warning" title={`From ${yearLabel(d.from_year)}${d.term ? ` ${d.term}` : ''}`}>
        Set-up is copied into {yearLabel(d.to_year)}.{dest ? ` Students move to ${dest.title} of ${yearLabel(dest.syear)}.` : ''} A rollover cannot be undone from this screen, so check the preview before running it.
      </Alert>
      <Tabs key={`${institute_id}:${syear}:${term_id}`} defaultValue="all">
        <TabsList aria-label="Rollover mode">
          <TabsTrigger value="all">All data</TabsTrigger>
          <TabsTrigger value="selected">Chosen students</TabsTrigger>
        </TabsList>
        <TabsContent value="all"><AllData info={d} /></TabsContent>
        <TabsContent value="selected"><Chosen info={d} /></TabsContent>
      </Tabs>
    </div>
  );
}

function Unmapped({ rows }: { rows: { standard: string; students: number }[] }) {
  if (!rows.length) return null;
  const total = rows.reduce((t, r) => t + Number(r.students), 0);
  return (
    <Alert variant="warning" title={`${total} students have no next semester set`}>
      They will not be moved. Set the next semester of these classes first, or move them under Chosen students.
      <details className="mt-1">
        <summary className="cursor-pointer">Show the {rows.length} classes</summary>
        <ul className="mt-1 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">{rows.map((r) => <li key={r.standard}>{r.standard}: {r.students}</li>)}</ul>
      </details>
    </Alert>
  );
}

function AllData({ info }: { info: RolloverInfo }) {
  const qc = useQueryClient();
  const { institute_id, syear, term_id } = useLive();
  const [tables, setTables] = React.useState<string[]>([]);
  const [students, setStudents] = React.useState(false);
  const [preview, setPreview] = React.useState<{ tables: string[]; students: boolean } | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const open = info.tables.filter((t) => t.next === 0 && t.current > 0).map((t) => t.key);
  const plan = useQuery({
    queryKey: ['live', 'rollover-preview', institute_id, syear, term_id, preview],
    queryFn: () => fetchRolloverPreview(preview!.tables, preview!.students), enabled: !!preview, staleTime: 0, gcTime: 0, retry: false,
  });
  const toggle = (key: string, on: boolean) => { setPreview(null); setTables((s) => (on ? [...s, key] : s.filter((k) => k !== key))); };
  const summary = info.students;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[36rem]`}>
            <thead className={HEAD}>
              <tr>
                <th className={`${TH} w-10`}><Checkbox aria-label="Select everything that can be copied" checked={open.length > 0 && open.every((k) => tables.includes(k)) ? true : tables.length ? 'indeterminate' : false} disabled={!open.length} onCheckedChange={(v) => { setPreview(null); setTables(v === true ? open : []); }} /></th>
                <th className={TH}>What to copy</th><th className={`${TH} text-right`}>{yearLabel(info.from_year)}</th><th className={`${TH} text-right`}>{yearLabel(info.to_year)}</th><th className={TH}>State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {info.tables.map((t) => (
                <tr key={t.key}>
                  <td className={TD}><Checkbox id={`ro-${t.key}`} aria-label={t.label} checked={tables.includes(t.key)} disabled={!open.includes(t.key)} onCheckedChange={(v) => toggle(t.key, v === true)} /></td>
                  <td className={TD}><label htmlFor={`ro-${t.key}`}>{t.label}</label></td>
                  <td className={`${TD} text-right`}>{t.current}</td>
                  <td className={`${TD} text-right`}>{t.next}</td>
                  <td className={TD}>{t.next > 0 ? <Badge variant="success">Already there</Badge> : t.current === 0 ? <Badge variant="neutral">Nothing to copy</Badge> : <Badge variant="info">Can be copied</Badge>}</td>
                </tr>
              ))}
              <tr>
                <td className={TD}><Checkbox id="ro-students" aria-label="Move students" checked={students} disabled={!summary.will_move} onCheckedChange={(v) => { setPreview(null); setStudents(v === true); }} /></td>
                <td className={TD}><label htmlFor="ro-students">Move students to the next semester</label></td>
                <td className={`${TD} text-right`}>{summary.active} active</td>
                <td className={`${TD} text-right`}>{summary.already_there}</td>
                <td className={TD}>{summary.will_move ? <Badge variant="info">{summary.will_move} can move</Badge> : <Badge variant="neutral">No one to move</Badge>}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
      <Unmapped rows={summary.unmapped} />
      <div className="flex justify-end"><Button disabled={!tables.length && !students} loading={plan.isFetching} onClick={() => setPreview({ tables, students })}>Preview</Button></div>

      {preview && plan.error && <ErrorState description={(plan.error as Error).message} onRetry={() => plan.refetch()} />}
      {preview && plan.data && (
        <Card className="space-y-3 p-4">
          <h3 className="text-sm font-semibold text-navy">Preview: {plan.data.total} rows will be added</h3>
          <ul className="space-y-1 text-sm">
            {plan.data.tables.map((t) => (
              <li key={t.key}>
                <span className="font-medium">{t.label}:</span> {t.existing ? `skipped, ${t.existing} rows already exist` : `${t.rows} rows`}
                {t.warning && <span className="block text-support text-warning-fg">{t.warning}</span>}
              </li>
            ))}
            {plan.data.students && <li><span className="font-medium">Students:</span> {plan.data.students.will_move} move to {plan.data.destination?.title}</li>}
          </ul>
          {plan.data.blocked && <Alert variant="danger">{plan.data.blocked}</Alert>}
          <div className="flex justify-end"><Button variant="destructive" disabled={!!plan.data.blocked || !plan.data.total || plan.isFetching} onClick={() => setConfirming(true)}>Run rollover</Button></div>
        </Card>
      )}
      <ConfirmPhrase open={confirming} title="Run the rollover?" phrase={plan.data?.confirm ?? ''} confirmLabel="Run rollover" onClose={() => setConfirming(false)}
        onConfirm={async (typed) => {
          try {
            toast.success('Done', (await runRollover(preview!.tables, preview!.students, typed)).message);
            setConfirming(false); setPreview(null); setTables([]); setStudents(false);
            qc.invalidateQueries({ queryKey: ['live', 'rollover'] });
          } catch (err) { toast.error('Not run', (err as Error).message); setConfirming(false); plan.refetch(); }
        }}>
        <p>{plan.data?.total} rows will be added to the database for {yearLabel(info.to_year)}. This cannot be undone here.</p>
      </ConfirmPhrase>
    </div>
  );
}

function Chosen({ info }: { info: RolloverInfo }) {
  const qc = useQueryClient();
  const { institute_id, syear, term_id } = useLive();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [section, setSection] = React.useState('');
  const [standard, setStandard] = React.useState('');
  const [division, setDivision] = React.useState('');
  const [confirming, setConfirming] = React.useState(false);
  const q = useQuery({
    queryKey: ['live', 'rollover-students', institute_id, syear, term_id, scope.standardId, scope.divisionId],
    queryFn: () => fetchRolloverStudents(scope.standardId, scope.divisionId), enabled: !!scope.standardId, staleTime: 0, retry: false,
  });
  React.useEffect(() => { setPicked([]); }, [scope.standardId, scope.divisionId]);
  const rows = q.data ?? [];
  const free = rows.filter((r) => !r.moved);
  const moving = free.filter((r) => picked.includes(r.id));
  const semesters = info.standards.filter((s) => String(s.grade_id) === section);
  const divisions = info.divisions.filter((s) => String(s.standard_id) === standard);
  const ready = !!(moving.length && standard && division && info.destination?.ready);
  const target = info.standards.find((s) => String(s.id) === standard);

  return (
    <div className="space-y-4">
      {!info.destination?.ready && <Alert variant="info">{yearLabel(info.to_year)} has no semesters yet. Copy the academic year under All data first.</Alert>}
      <Card className="grid gap-3 p-3.5 sm:grid-cols-3">
        <AcademicScopeSelects value={scope} onChange={setScope} requireSemesterOption />
      </Card>
      {!scope.standardId ? <Card><EmptyState title="Choose a semester" description="Pick the section and semester whose students you want to move." /></Card>
        : q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        : !rows.length ? <Card><EmptyState title="No active students" description="No active student is enrolled in this class for the semester in the header." /></Card> : (
          <>
            <Card className="overflow-hidden">
              <div className="max-h-[26rem] overflow-auto">
                <table className={`${TABLE} min-w-[36rem]`}>
                  <thead className={`${HEAD} sticky top-0`}>
                    <tr>
                      <th className={`${TH} w-10`}><Checkbox aria-label="Select all students" disabled={!free.length} checked={free.length > 0 && moving.length === free.length ? true : moving.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? free.map((r) => r.id) : [])} /></th>
                      <th className={TH}>Roll no.</th><th className={TH}>Enrollment no.</th><th className={TH}>Student</th><th className={TH}>Division</th><th className={TH}>State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td className={TD}><Checkbox aria-label={r.name} disabled={r.moved} checked={picked.includes(r.id)} onCheckedChange={(v) => setPicked((s) => (v === true ? [...s, r.id] : s.filter((x) => x !== r.id)))} /></td>
                        <td className={TD}>{r.roll_no || '-'}</td><td className={TD}>{r.enrollment_no || '-'}</td><td className={TD}>{r.name}</td><td className={TD}>{r.division || '-'}</td>
                        <td className={TD}>{r.moved ? <Badge variant="success">Already moved</Badge> : <Badge variant="neutral">Not moved</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="flex flex-wrap items-end gap-3 p-3.5">
              <div className="w-52"><Field label="To section">{(a) => <Select {...a} value={section} onValueChange={(v) => { setSection(v); setStandard(''); setDivision(''); }} placeholder="Choose section" options={info.sections.map((s) => ({ value: String(s.id), label: s.title }))} />}</Field></div>
              <div className="w-60"><Field label="To semester">{(a) => <Select {...a} value={standard} disabled={!section} onValueChange={(v) => { setStandard(v); setDivision(''); }} placeholder="Choose semester" options={semesters.map((s) => ({ value: String(s.id), label: s.name }))} />}</Field></div>
              <div className="w-40"><Field label="To division">{(a) => <Select {...a} value={division} disabled={!standard} onValueChange={setDivision} placeholder="Choose division" options={divisions.map((s) => ({ value: String(s.id), label: s.name }))} />}</Field></div>
              <Button variant="destructive" disabled={!ready} onClick={() => setConfirming(true)}>Move {moving.length || ''} students</Button>
            </Card>
          </>
        )}
      <ConfirmPhrase open={confirming} title="Move these students?" phrase={`MOVE ${moving.length}`} confirmLabel="Move students" onClose={() => setConfirming(false)}
        onConfirm={async (typed) => {
          try {
            toast.success('Done', (await moveStudents({ student_ids: moving.map((r) => r.id), standard_id: Number(standard), division_id: Number(division), confirm: typed })).message);
            setPicked([]);
            qc.invalidateQueries({ queryKey: ['live', 'rollover-students'] });
            qc.invalidateQueries({ queryKey: ['live', 'rollover'] });
          } catch (err) { toast.error('Not moved', (err as Error).message); }
          setConfirming(false);
        }}>
        <p>{moving.length} students will be enrolled in {target?.name} for {info.destination?.title} of {info.destination ? yearLabel(info.destination.syear) : ''}.</p>
      </ConfirmPhrase>
    </div>
  );
}
