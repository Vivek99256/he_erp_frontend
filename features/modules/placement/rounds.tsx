'use client';
import * as React from 'react';
import { ArrowLeft, Bell, Plus, Send, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/states';
import { HEAD, Pair, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { post, remove, view, type Can, type RoundShow, type Round } from '@/services/placement';
import { SimpleForm } from './companies-screen';
import { day, Gate, Panel, stamp, Status, time, toOptions, useAct, usePlacementQuery, words } from './common';

interface RoundList { drive: { id: number }; rounds: Round[]; round_types: { value: string; label: string }[] }

export function RoundsTab({ driveId, can }: { driveId: number; can: Can }) {
  const [open, setOpen] = React.useState<number | null>(null);
  const q = usePlacementQuery(['rounds', driveId], () => view<RoundList>(`drives/${driveId}/rounds`));
  const [adding, setAdding] = React.useState(false);
  if (open) return <RoundDetail id={open} can={can} onBack={() => setOpen(null)} />;

  return (
    <Gate q={q}>
      {({ data }) => (
        <Panel title="Selection rounds" action={can.write && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus />Add round</Button>}>
          {data.rounds.length === 0 ? <EmptyState title="No rounds yet" description="Add the aptitude test, interviews and other stages in order." /> : (
            <ol className="space-y-2">
              {data.rounds.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-control border border-border px-3 py-2 text-sm">
                  <span className="tabular text-text-secondary">{r.sequence}</span>
                  <button type="button" className="font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.name}</button>
                  <span className="text-text-secondary">{words(r.mode)}{r.round_date ? ` · ${day(r.round_date)} ${time(r.start_time)}` : ''}</span>
                  {r.is_final ? <span className="text-support text-text-secondary">Final round</span> : null}
                  <span className="ml-auto text-support text-text-secondary">{r.results_count ?? 0} participants</span>
                  <Status value={r.status} />
                </li>
              ))}
            </ol>
          )}
          {adding && (
            <SimpleForm title="Add round" path={`drives/${driveId}/rounds`} size="lg" record={{ mode: 'offline' }} onClose={() => setAdding(false)} fields={[
              { name: 'name', label: 'Round name', type: 'text', required: true },
              { name: 'round_type_id', label: 'Type', type: 'select', options: data.round_types },
              { name: 'mode', label: 'Mode', type: 'select', required: true, options: [{ value: 'offline', label: 'Offline' }, { value: 'online', label: 'Online' }] },
              { name: 'round_date', label: 'Date', type: 'date' },
              { name: 'start_time', label: 'Starts', type: 'time' },
              { name: 'end_time', label: 'Ends', type: 'time' },
              { name: 'venue', label: 'Venue or link', type: 'text' },
              { name: 'is_final', label: 'This is the final round', type: 'check' },
            ]} />
          )}
        </Panel>
      )}
    </Gate>
  );
}

type Draft = Record<number, { attendance: string; result: string; score: string; remarks: string }>;

function RoundDetail({ id, can, onBack }: { id: number; can: Can; onBack: () => void }) {
  const q = usePlacementQuery(['round', id], () => view<RoundShow>(`rounds/${id}`));
  return (
    <div className="space-y-3">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All rounds</Button>
      <Gate q={q}>{({ data }) => <RoundBody key={JSON.stringify(data.rows)} id={id} data={data} can={can} onDeleted={onBack} />}</Gate>
    </div>
  );
}

function RoundBody({ id, data, can, onDeleted }: { id: number; data: RoundShow; can: Can; onDeleted: () => void }) {
  const [draft, setDraft] = React.useState<Draft>(() => Object.fromEntries(data.rows.map((r) => [r.application_id, { attendance: r.attendance, result: r.result, score: r.score ?? '', remarks: r.remarks ?? '' }])));
  const [dirty, setDirty] = React.useState(false);
  const [dialog, setDialog] = React.useState<'auto' | 'slot' | 'delete' | null>(null);
  const [slotFor, setSlotFor] = React.useState<number | null>(null);
  const act = useAct();
  const r = data.round;
  const set = (app: number, key: keyof Draft[number], value: string) => { setDraft((d) => ({ ...d, [app]: { ...d[app], [key]: value } })); setDirty(true); };
  const run = (path: string, done: string) => void act.run(() => post(`rounds/${id}/${path}`), done);

  return (
    <>
      <Panel title={r.name} action={<Status value={r.status} />}>
        <dl className="grid gap-4 sm:grid-cols-4">
          <Pair label="When">{r.round_date ? `${day(r.round_date)} ${time(r.start_time)}` : ''}</Pair>
          <Pair label="Where">{r.venue}</Pair>
          <Pair label="Participants">{`${data.summary.participants} · ${data.summary.present} present · ${data.summary.cleared} cleared`}</Pair>
          <Pair label="Results published">{r.results_published_at ? stamp(r.results_published_at) : 'Not yet'}</Pair>
          {data.qr_url && <div className="sm:col-span-4"><Pair label="Student check-in link"><span className="break-all">{data.qr_url}</span></Pair></div>}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {can.write && <Button size="sm" variant="outline" loading={act.busy} onClick={() => run('seed', 'Participants added')}><UserPlus />Bring in participants</Button>}
          {can.write && data.rows.length > 0 && <Button size="sm" variant="outline" onClick={() => setDialog('auto')}>Assign slots automatically</Button>}
          {can.write && <Button size="sm" variant="outline" onClick={() => run('notify', 'Schedule sent')}><Bell />Notify schedule</Button>}
          {can.write && data.rows.length > 0 && <Button size="sm" variant="secondary" disabled={dirty} title={dirty ? 'Save the results first' : undefined} onClick={() => run('publish', 'Results published')}><Send />Publish results</Button>}
          {can.write && <Button size="sm" variant="ghost" onClick={() => setDialog('delete')}><Trash2 className="text-danger-fg" />Delete round</Button>}
        </div>
      </Panel>

      <Panel title="Attendance and results" action={can.act && data.rows.length > 0 && <Button size="sm" loading={act.busy} disabled={!dirty} onClick={async () => { if (await act.run(() => post(`rounds/${id}/save`, { rows: draft }))) setDirty(false); }}>Save results</Button>}>
        {data.rows.length === 0 ? <p className="text-sm text-text-secondary">No participants yet. Bring them in from the shortlist or the previous round.</p> : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[60rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Slot</th><th className={TH}>Attendance</th><th className={TH}>Result</th><th className={TH}>Score</th><th className={TH}>Remarks</th></tr></thead>
              <tbody className="divide-y divide-border">
                {data.rows.map((row) => {
                  const d = draft[row.application_id];
                  return (
                    <tr key={row.application_id}>
                      <td className={TD}><p className="font-medium">{row.student}</p><p className="text-support text-text-secondary">{row.enrollment_no} · {row.course}</p></td>
                      <td className={TD}>
                        {row.slot_start ? <>{stamp(row.slot_start)}{row.panel ? ` · ${row.panel}` : ''}</> : <span className="text-text-secondary">-</span>}
                        {can.write && <button type="button" className="block text-support font-medium text-primary hover:underline" onClick={() => { setSlotFor(row.application_id); setDialog('slot'); }}>{row.slot_start ? 'Change slot' : 'Set slot'}</button>}
                      </td>
                      <td className={`${TD} w-40`}><Select aria-label={`Attendance of ${row.student}`} disabled={!can.act} value={d.attendance} onValueChange={(v) => set(row.application_id, 'attendance', v)} options={toOptions(data.attendance)} /></td>
                      <td className={`${TD} w-40`}><Select aria-label={`Result of ${row.student}`} disabled={!can.act} value={d.result} onValueChange={(v) => set(row.application_id, 'result', v)} options={toOptions(data.results)} /></td>
                      <td className={`${TD} w-28`}><Input aria-label={`Score of ${row.student}`} type="number" disabled={!can.act} value={d.score} onChange={(e) => set(row.application_id, 'score', e.target.value)} /></td>
                      <td className={TD}><Input aria-label={`Remarks for ${row.student}`} disabled={!can.act} value={d.remarks} onChange={(e) => set(row.application_id, 'remarks', e.target.value)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {dialog === 'auto' && (
        <SimpleForm title="Assign slots automatically" path={`rounds/${id}/slots/auto`} record={{ minutes: '20', panels: 'P1' }} onClose={() => setDialog(null)} fields={[
          { name: 'first_start', label: 'First slot starts', type: 'datetime-local', required: true },
          { name: 'minutes', label: 'Minutes per student', type: 'number', required: true },
          { name: 'panels', label: 'Panels', type: 'text', required: true, help: 'Separate panels with commas, e.g. P1, P2.' },
        ]} />
      )}
      {dialog === 'slot' && slotFor !== null && (
        <SimpleForm title="Set slot" path={`rounds/${id}/slots`} record={{ application_id: String(slotFor) }} onClose={() => setDialog(null)} fields={[
          { name: 'application_id', label: 'Student', type: 'select', required: true, options: data.rows.map((x) => ({ value: String(x.application_id), label: `${x.student} (${x.enrollment_no})` })) },
          { name: 'slot_start', label: 'Starts', type: 'datetime-local', required: true },
          { name: 'slot_end', label: 'Ends', type: 'datetime-local', required: true },
          { name: 'panel', label: 'Panel', type: 'text' },
          { name: 'venue', label: 'Venue', type: 'text' },
        ]} />
      )}
      <ConfirmDelete open={dialog === 'delete'} noun="round" onClose={() => setDialog(null)} onConfirm={async () => { if (await act.run(() => remove(`rounds/${id}`), 'Deleted')) onDeleted(); }} />
    </>
  );
}
