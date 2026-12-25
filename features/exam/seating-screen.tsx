'use client';
import * as React from 'react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Armchair, DoorOpen, Pencil, Plus, Printer, Shuffle, Trash2, UserMinus, Wand2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  addExamRoom, clearSeating, deleteExamRoom, fetchExamRooms, fetchSeatingLookups, fetchSeatingPlan, generateSeating, moveStudent, updateExamRoom,
  type ExamRoom, type PlanRoom, type SeatingPlan, type Unseated,
} from '@/services/exam-seating';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { HEAD, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ALL, CheckList, FormDialog, SCOPE_ALL, useExamScope } from './common';

const sittingLabel = (s: { key: string; date: string | null }) => (s.date ? fmtDate(s.date) : 'All papers');
const placeName = (r: { name: string; building: string | null }) => (r.building ? `${r.name}, ${r.building}` : r.name);

/** Print rules: only the .seat-print sheets show on paper, one room per page. */
const PRINT_CSS = `@media print {
  body * { visibility: hidden !important; }
  .seat-print, .seat-print * { visibility: visible !important; }
  .seat-print { position: absolute !important; left: 0; top: 0; width: 100% !important; }
  .seat-sheet { page-break-after: always; border: 0 !important; }
  .seat-sheet:last-child { page-break-after: auto; }
  [role="dialog"] { position: static !important; transform: none !important; max-height: none !important; overflow: visible !important; }
}`;

export function SeatingArrangementScreen() {
  const [tab, setTab] = React.useState<'plan' | 'rooms'>('plan');
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'plan' | 'rooms')}>
        <TabsList><TabsTrigger value="plan">Seating plan</TabsTrigger><TabsTrigger value="rooms">Exam rooms</TabsTrigger></TabsList>
      </Tabs>
      {tab === 'plan' ? <PlanTab /> : <RoomsTab />}
    </div>
  );
}

// ───────────────────────────── Seating plan ─────────────────────────────

function PlanTab() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const pick = useExamScope();
  const [examId, setExamId] = React.useState('');
  const [sitting, setSitting] = React.useState('');
  const [genOpen, setGenOpen] = React.useState(false);
  const [printOpen, setPrintOpen] = React.useState(false);
  const [clearOpen, setClearOpen] = React.useState(false);
  const [moving, setMoving] = React.useState<{ id: number; name: string; room_id?: number; seat_no?: number } | null>(null);
  const [busy, setBusy] = React.useState(false);

  const lk = useQuery({ queryKey: ['live', 'seating-lookups', institute_id, syear], queryFn: fetchSeatingLookups, enabled: ready });
  const exams = (lk.data?.exams ?? []).filter((e) => pick.covers(e.standard_id) && (!term_id || e.term_id === Number(term_id)));
  const stdName = (id: number) => lk.data?.standards.find((s) => s.id === id)?.name ?? '';
  React.useEffect(() => { if (examId && !exams.some((e) => String(e.id) === examId)) setExamId(''); }, [exams, examId]);
  React.useEffect(() => { setSitting(''); }, [examId]);

  const q = useQuery({
    queryKey: ['live', 'seating-plan', institute_id, syear, examId, sitting],
    queryFn: () => fetchSeatingPlan({ exam_id: Number(examId), sitting: sitting || undefined }),
    enabled: ready && !!examId, staleTime: 0, retry: false,
  });
  const plan = q.data;
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'seating-plan'] }); qc.invalidateQueries({ queryKey: ['live', 'seating-rooms'] }); };
  const act = async (fn: () => Promise<{ message: string }>, title: string) => {
    setBusy(true);
    try { const res = await fn(); toast.success(title, res.message); refresh(); return true; }
    catch (err) { toast.error('Not saved', (err as Error).message); return false; }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Give each student a room and seat for an exam date. Only students whose exam form is approved are seated, and only for the dates of the papers they chose.</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <AcademicScopeSelects value={pick.scope} onChange={pick.setScope} showDivision={false} allLabels={SCOPE_ALL} />
        <Field label="Exam" required className="lg:col-span-2">{(a) => <Select id={a.id} value={examId} onValueChange={setExamId} disabled={!exams.length} placeholder={exams.length ? 'Choose an exam' : 'No exam for this semester'} options={exams.map((e) => ({ value: String(e.id), label: `${e.title} - ${stdName(e.standard_id)}` }))} />}</Field>
        <Field label="Exam date">{(a) => <Select id={a.id} value={plan?.sitting ?? ''} onValueChange={setSitting} disabled={!plan} placeholder="Choose" options={(plan?.sittings ?? []).map((s) => ({ value: s.key, label: `${sittingLabel(s)} (${fmtInt(s.seated)} seated)` }))} />}</Field>
      </div>

      {!examId ? <Card><EmptyState title="Choose an exam" description="Pick the exam, then the date, to see who sits where." /></Card> : q.isLoading || !ready ? <Card><Loading /></Card> : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card> : plan && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Students sitting" value={fmtInt(plan.counts.eligible)} hint="Approved exam form, paper on this date" />
            <Stat label="Seated" value={fmtInt(plan.counts.seated)} tone={plan.counts.seated && !plan.counts.unseated ? 'success' : undefined} />
            <Stat label="Not seated" value={fmtInt(plan.counts.unseated)} tone={plan.counts.unseated ? 'danger' : undefined} hint={plan.counts.unseated ? 'Generate seats or seat them one by one' : undefined} />
          </div>
          {plan.counts.stale > 0 && <Alert variant="warning" title={`${fmtInt(plan.counts.stale)} seated student${plan.counts.stale === 1 ? ' is' : 's are'} no longer sitting this paper`}>Their exam form is no longer approved. Remove their seats below, or approve the form again.</Alert>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-support text-text-secondary">Papers on this date: {plan.sittings.find((s) => s.key === plan.sitting)?.papers.join(', ') || '-'}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => setGenOpen(true)} disabled={plan.counts.eligible === 0}><Wand2 className="size-3.5" />Generate seats</Button>
              <Button type="button" variant="outline" onClick={() => setPrintOpen(true)} disabled={plan.counts.seated === 0}><Printer className="size-3.5" />Print room lists</Button>
              <Button type="button" variant="outline" onClick={() => setClearOpen(true)} disabled={plan.counts.seated === 0}><Trash2 className="size-3.5 text-danger-fg" />Clear this date</Button>
            </div>
          </div>

          {plan.counts.eligible === 0 && <Card><EmptyState title="No student to seat" description="No approved exam form has a paper on this date. Approve the exam forms first." /></Card>}

          {plan.rooms.map((r) => (
            <Card key={r.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <p className="font-medium text-navy"><DoorOpen className="mr-1.5 inline size-4 align-text-bottom" aria-hidden />{placeName(r)}</p>
                <Badge variant="neutral">{fmtInt(r.seats.length)} of {fmtInt(r.capacity)} seats</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className={`${TABLE} min-w-[40rem]`}>
                  <thead className={HEAD}><tr><th className={`${TH} w-20`}>Seat</th><th className={TH}>Student</th><th className={TH}>Enrolment no.</th><th className={TH}>Division</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {r.seats.map((s) => (
                      <tr key={s.student_id} className="hover:bg-background/60">
                        <td className={`${TD} font-medium`}>{s.seat_no}</td>
                        <td className={TD}><span className="font-medium text-navy">{s.name}</span>{!s.eligible && <Badge variant="warning" className="ml-2">Not sitting</Badge>}</td>
                        <td className={TD}>{s.enrollment_no ?? '-'}</td>
                        <td className={TD}>{[s.division, s.roll_no ? `Roll ${s.roll_no}` : null].filter(Boolean).join(' · ') || '-'}</td>
                        <td className={`${TD} text-right`}>
                          <div className="inline-flex gap-1">
                            <Button size="sm" variant="ghost" aria-label={`Move ${s.name}`} onClick={() => setMoving({ id: s.student_id, name: s.name, room_id: r.id, seat_no: s.seat_no })}><Pencil className="size-3.5" /></Button>
                            <Button size="sm" variant="ghost" aria-label={`Remove seat of ${s.name}`} disabled={busy} onClick={() => act(() => clearSeating({ exam_id: Number(examId), sitting: plan.sitting, student_id: s.student_id }), 'Seat removed')}><UserMinus className="size-3.5 text-danger-fg" /></Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}

          {plan.unseated.length > 0 && (
            <Card className="overflow-hidden">
              <div className="border-b border-border px-4 py-3"><p className="font-medium text-navy"><Armchair className="mr-1.5 inline size-4 align-text-bottom" aria-hidden />Not seated yet ({fmtInt(plan.unseated.length)})</p></div>
              <div className="max-h-[28rem] overflow-auto">
                <table className={`${TABLE} min-w-[36rem]`}>
                  <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Enrolment no.</th><th className={TH}>Division</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {plan.unseated.map((u: Unseated) => (
                      <tr key={u.student_id} className="hover:bg-background/60">
                        <td className={`${TD} font-medium text-navy`}>{u.name}</td><td className={TD}>{u.enrollment_no ?? '-'}</td>
                        <td className={TD}>{[u.division, u.roll_no ? `Roll ${u.roll_no}` : null].filter(Boolean).join(' · ') || '-'}</td>
                        <td className={`${TD} text-right`}><Button size="sm" variant="outline" onClick={() => setMoving({ id: u.student_id, name: u.name })}><Plus className="size-3.5" />Give a seat</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {plan && genOpen && <GenerateDialog plan={plan} examId={Number(examId)} saving={busy} onClose={() => setGenOpen(false)} onRun={async (b) => { if (await act(() => generateSeating(b), 'Seats given')) setGenOpen(false); }} />}
      {plan && moving && <MoveDialog plan={plan} target={moving} examId={Number(examId)} onClose={() => setMoving(null)} onSaved={() => { setMoving(null); refresh(); }} />}
      {plan && <PrintDialog open={printOpen} plan={plan} onClose={() => setPrintOpen(false)} />}
      <Dialog open={clearOpen} onOpenChange={(o) => !o && setClearOpen(false)}>
        <DialogContent title="Clear the seating of this date?" size="sm">
          <p className="text-sm text-text-secondary">All {fmtInt(plan?.counts.seated ?? 0)} seats of this exam on this date are removed. Other dates and other exams are not changed. You can generate the seats again.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setClearOpen(false)}>Cancel</Button>
            <Button type="button" variant="destructive" loading={busy} onClick={async () => { if (plan && await act(() => clearSeating({ exam_id: Number(examId), sitting: plan.sitting }), 'Seating cleared')) setClearOpen(false); }}>Clear</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function GenerateDialog({ plan, examId, saving, onClose, onRun }: {
  plan: SeatingPlan; examId: number; saving: boolean; onClose: () => void;
  onRun: (b: { exam_id: number; sitting: string; room_ids: number[]; mode: 'roll' | 'mixed'; replace: boolean }) => void;
}) {
  const own = new Map(plan.rooms.map((r) => [r.id, r.seats.length]));
  const hasPlan = plan.counts.seated > 0;
  const free = (r: SeatingPlan['free_rooms'][number]) => r.capacity - r.taken + (own.get(r.id) ?? 0); // this exam's own seats are given back when replacing
  const [picked, setPicked] = React.useState<number[]>([]);
  const [mode, setMode] = React.useState<'roll' | 'mixed'>('roll');
  const [replace, setReplace] = React.useState(hasPlan);
  const seats = plan.free_rooms.filter((r) => picked.includes(r.id)).reduce((a, r) => a + Math.max(0, free(r)), 0);
  const need = plan.counts.eligible;
  const short = seats < need;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Generate seats" description={`${fmtInt(need)} students, ${sittingLabel({ key: plan.sitting, date: plan.sittings.find((s) => s.key === plan.sitting)?.date ?? null })}`} size="md">
        <form onSubmit={(e) => { e.preventDefault(); onRun({ exam_id: examId, sitting: plan.sitting, room_ids: plan.free_rooms.filter((r) => picked.includes(r.id)).map((r) => r.id), mode, replace }); }} className="space-y-3">
          {plan.free_rooms.length === 0 ? <Alert variant="warning" title="No exam room yet">Add rooms in the Exam rooms tab first.</Alert> : (
            <CheckList label="Rooms (filled in this order)" items={plan.free_rooms.map((r) => ({ id: r.id, name: `${placeName(r)} - ${fmtInt(Math.max(0, free(r)))} of ${fmtInt(r.capacity)} free` }))} selected={picked} onChange={setPicked} />
          )}
          <p className={`text-sm ${short && picked.length ? 'text-danger-fg' : 'text-text-secondary'}`}>{fmtInt(seats)} free seats chosen for {fmtInt(need)} students{short && picked.length ? ' - choose more rooms' : ''}.</p>
          <Field label="Order of students" helper="Mixing divisions puts students of different divisions next to each other">{(a) => <Select id={a.id} value={mode} onValueChange={(v) => setMode(v as 'roll' | 'mixed')} options={[{ value: 'roll', label: 'By division and roll number' }, { value: 'mixed', label: 'Mix divisions' }]} />}</Field>
          {hasPlan && <label className="flex items-start gap-2 text-sm"><Checkbox checked={replace} onCheckedChange={(v) => setReplace(v === true)} /><span>Replace the {fmtInt(plan.counts.seated)} seats already given for this date. Manual changes are lost.</span></label>}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!picked.length || short || (hasPlan && !replace)}><Shuffle className="size-3.5" />Generate</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MoveDialog({ plan, target, examId, onClose, onSaved }: {
  plan: SeatingPlan; target: { id: number; name: string; room_id?: number; seat_no?: number }; examId: number; onClose: () => void; onSaved: () => void;
}) {
  const [room, setRoom] = React.useState(target.room_id ? String(target.room_id) : '');
  const [seat, setSeat] = React.useState(target.seat_no ? String(target.seat_no) : '');
  const [saving, setSaving] = React.useState(false);
  const chosen = plan.free_rooms.find((r) => String(r.id) === room);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await moveStudent({ exam_id: examId, sitting: plan.sitting, student_id: target.id, room_id: Number(room), seat_no: seat.trim() ? Number(seat) : undefined });
      toast.success('Seat saved', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={target.room_id ? 'Move to another seat' : 'Give a seat'} description={target.name} size="sm">
        <form onSubmit={submit} className="space-y-3">
          <Field label="Room" required>{(a) => <Select id={a.id} value={room} onValueChange={setRoom} placeholder="Choose" options={plan.free_rooms.map((r) => ({ value: String(r.id), label: `${placeName(r)} (${fmtInt(r.capacity - r.taken)} free)` }))} />}</Field>
          <Field label="Seat number" helper={chosen ? `1 to ${chosen.capacity}. Leave empty for the next free seat` : 'Leave empty for the next free seat'}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} max={chosen?.capacity} value={seat} onChange={(e) => setSeat(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!room}>Save seat</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PrintDialog({ open, plan, onClose }: { open: boolean; plan: SeatingPlan; onClose: () => void }) {
  const sit = plan.sittings.find((s) => s.key === plan.sitting);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Room seating lists" description="One page per room, to put on the door or give to the invigilator" size="lg">
        <style>{PRINT_CSS}</style>
        <div className="seat-print space-y-4">
          {plan.rooms.map((r: PlanRoom) => (
            <article key={r.id} className="seat-sheet rounded-card border border-border bg-surface p-5 text-sm text-foreground" aria-label={`Seating list of ${r.name}`}>
              <header className="border-b border-border pb-3 text-center">
                <p className="text-card-title text-navy">{plan.exam.title} - {plan.exam.standard}</p>
                <p className="text-support text-text-secondary">{[plan.exam.term, sit ? sittingLabel(sit) : null].filter(Boolean).join(' · ')}</p>
                <p className="mt-1 font-medium">Room: {placeName(r)}</p>
              </header>
              <table className={`${TABLE} mt-3`}>
                <thead className={HEAD}><tr><th className={`${TH} w-16`}>Seat</th><th className={TH}>Student</th><th className={TH}>Enrolment no.</th><th className={TH}>Division</th><th className={`${TH} w-40`}>Signature</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {r.seats.map((s) => <tr key={s.student_id}><td className={TD}>{s.seat_no}</td><td className={TD}>{s.name}</td><td className={TD}>{s.enrollment_no ?? '-'}</td><td className={TD}>{s.division ?? '-'}</td><td className={TD} /></tr>)}
                </tbody>
              </table>
              <p className="mt-3 text-support text-text-secondary">Total students: {fmtInt(r.seats.length)}. Invigilator signature: ____________________</p>
            </article>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
          <Button type="button" onClick={() => window.print()}><Printer className="size-3.5" />Print</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────────── Exam rooms ─────────────────────────────

function RoomsTab() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'seating-rooms', institute_id, syear], queryFn: fetchExamRooms, enabled: ready, staleTime: 0 });
  const [editing, setEditing] = React.useState<ExamRoom | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<ExamRoom | null>(null);
  const rows = q.data ?? [];
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'seating-rooms'] }); qc.invalidateQueries({ queryKey: ['live', 'seating-plan'] }); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Rooms where exams are held. A room can be used by several exams on the same date; each seat is given to one student only.</p>
        <Button type="button" onClick={() => setEditing('new')}><Plus className="size-3.5" />Add room</Button>
      </div>
      <Card className="overflow-hidden">
        {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title="No exam rooms yet" description="Add the rooms and their seats to start seating students." />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[40rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Room</th><th className={TH}>Building</th><th className={`${TH} text-right`}>Seats</th><th className={`${TH} text-right`}>Given this year</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={`${TD} font-medium text-navy`}>{r.name}</td><td className={TD}>{r.building ?? '-'}</td>
                    <td className={`${TD} text-right`}>{fmtInt(r.capacity)}</td><td className={`${TD} text-right`}>{fmtInt(r.used)}</td>
                    <td className={TD}><Badge variant={r.active ? 'success' : 'neutral'}>{r.active ? 'Active' : 'Inactive'}</Badge></td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${r.name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {editing && <RoomDialog room={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="room" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { const res = await deleteExamRoom(removing.id); toast.success('Room deleted', res.message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function RoomDialog({ room, onClose, onSaved }: { room: ExamRoom | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = React.useState(room?.name ?? '');
  const [building, setBuilding] = React.useState(room?.building ?? '');
  const [capacity, setCapacity] = React.useState(room ? String(room.capacity) : '');
  const [active, setActive] = React.useState(room?.active ?? true);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(capacity);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter the room name.';
    if (!Number.isInteger(cap) || cap < 1 || cap > 2000) next.capacity = 'Enter the seats, from 1 to 2000.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = { name: name.trim(), building: building.trim() || undefined, capacity: cap };
      const res = room ? await updateExamRoom(room.id, { ...body, active }) : await addExamRoom(body);
      toast.success(room ? 'Room updated' : 'Room added', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <FormDialog open title={room ? 'Edit room' : 'Add room'} onClose={onClose} onSubmit={submit} saving={saving}>
      <Field label="Room name" required error={errors.name}>{(a) => <Input {...a} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="Building or floor">{(a) => <Input {...a} maxLength={60} value={building} onChange={(e) => setBuilding(e.target.value)} />}</Field>
      <Field label="Seats" required error={errors.capacity}>{(a) => <Input {...a} type="number" inputMode="numeric" min={1} max={2000} value={capacity} onChange={(e) => setCapacity(e.target.value)} />}</Field>
      {room && <label className="flex items-center gap-2 text-sm"><Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />Room is in use for exams</label>}
    </FormDialog>
  );
}
