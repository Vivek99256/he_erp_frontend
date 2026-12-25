'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchMigrationLookups, fetchMigrationStudents, fetchTeachers, fetchTransferPreview, migrateStudents, transferLectures } from '@/services/people-records';
import { toast } from '@/stores/toast-store';
import { ClassFilter, fieldErrors, useClassScope } from './common';

const DAYS: Record<string, string> = { M: 'Monday', T: 'Tuesday', W: 'Wednesday', H: 'Thursday', F: 'Friday', S: 'Saturday', U: 'Sunday' };

function Confirm({ open, title, onClose, onConfirm, busy, action, children }: { open: boolean; title: string; onClose: () => void; onConfirm: () => void; busy: boolean; action: string; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" title={title} footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={onConfirm} loading={busy}>{action}</Button></>}>
        <div className="space-y-2 text-sm text-text-secondary">{children}</div>
      </DialogContent>
    </Dialog>
  );
}

// ───────────────────────── Lecturer Transfer Utility ─────────────────────────

export function TeacherTransferScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [asking, setAsking] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { setFrom(''); setTo(''); }, [institute_id, syear]);
  const teachers = useQuery({ queryKey: ['live', 'people-teachers', institute_id, syear], queryFn: fetchTeachers, enabled: ready, staleTime: 0, retry: false });
  const list = teachers.data ?? [];
  const chosen = !!from && !!to && from !== to;
  const preview = useQuery({ queryKey: ['live', 'people-transfer', institute_id, syear, from, to], queryFn: () => fetchTransferPreview(from, to), enabled: ready && chosen, staleTime: 0, retry: false });
  const nameOf = (id: string) => list.find((t) => String(t.id) === id)?.name ?? '';
  const rows = chosen ? preview.data : undefined;
  const clashes = rows?.filter((r) => r.clash).length ?? 0;

  const move = async () => {
    setBusy(true);
    try {
      toast.success('Transferred', (await transferLectures(Number(from), Number(to))).message);
      setFrom(''); setTo('');
      qc.invalidateQueries({ queryKey: ['live', 'people-teachers'] });
      qc.invalidateQueries({ queryKey: ['live', 'people-transfer'] });
    } catch (err) { toast.error('Not transferred', (err as Error).message); } finally { setBusy(false); setAsking(false); }
  };

  if (teachers.error) return <ErrorState description={(teachers.error as Error).message} onRetry={() => teachers.refetch()} />;
  if (!teachers.data) return <Card><Loading /></Card>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Hands all of one lecturer&apos;s timetable lectures of the chosen academic year to another lecturer.</p>
      <Card className="grid gap-3 p-3.5 sm:grid-cols-2">
        <Field label="Transfer lectures from" required>{(a) => <Select {...a} value={from} placeholder="Choose lecturer" onValueChange={(v) => { setFrom(v); if (v === to) setTo(''); }} options={list.map((t) => ({ value: String(t.id), label: `${t.name} (${t.lectures} lecture${t.lectures === 1 ? '' : 's'})${t.active ? '' : ', inactive'}` }))} />}</Field>
        <Field label="To" required>{(a) => <Select {...a} value={to} placeholder="Choose lecturer" onValueChange={setTo} options={list.filter((t) => t.active && t.lecturer && String(t.id) !== from).map((t) => ({ value: String(t.id), label: `${t.name} (${t.lectures})` }))} />}</Field>
      </Card>
      <Card className="overflow-hidden">
        {!chosen ? <EmptyState title="Choose both lecturers" description="The lectures that would move are listed before anything changes." />
          : preview.error ? <ErrorState description={(preview.error as Error).message} onRetry={() => preview.refetch()} />
            : !rows ? <Loading /> : rows.length === 0 ? <EmptyState title="No lectures to move" description={`${nameOf(from)} has no lectures in this academic year.`} /> : (
              <>
                {clashes > 0 && <p className="flex items-start gap-2 border-b border-border p-3 text-sm text-warning-fg"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{clashes} lecture{clashes === 1 ? '' : 's'} fall in a period where {nameOf(to)} already teaches. After the transfer those periods are double-booked until the timetable is corrected.</p>}
                <div className="overflow-x-auto">
                  <table className={`${TABLE} min-w-[40rem]`}>
                    <thead className={HEAD}><tr><th className={TH}>Day</th><th className={TH}>Period</th><th className={TH}>Class</th><th className={TH}>Subject</th><th className={TH}>Type</th><th className={TH}>Room</th><th className={TH}>Check</th></tr></thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((r) => (
                        <tr key={r.id}><td className={TD}>{DAYS[r.day] ?? r.day}</td><td className={TD}>{r.period ?? '-'}</td><td className={TD}>{r.class || '-'}</td><td className={TD}>{r.subject ?? '-'}</td><td className={TD}>{r.type || '-'}</td><td className={TD}>{r.room || '-'}</td>
                          <td className={TD}>{r.clash ? <Badge variant="warning">Clash</Badge> : <Badge variant="success">Free</Badge>}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end border-t border-border p-3"><Button onClick={() => setAsking(true)}><ArrowRightLeft className="size-3.5" />Transfer {rows.length} lecture{rows.length === 1 ? '' : 's'}</Button></div>
              </>
            )}
      </Card>
      <Confirm open={asking} title="Transfer these lectures?" action="Transfer" busy={busy} onClose={() => setAsking(false)} onConfirm={move}>
        <p>{rows?.length} lectures move from <b>{nameOf(from)}</b> to <b>{nameOf(to)}</b> for this academic year. There is no undo button.</p>
        {clashes > 0 && <p className="text-warning-fg">{clashes} of them will be double-booked.</p>}
      </Confirm>
    </div>
  );
}

// ───────────────────────── Migration Management ─────────────────────────

export function MigrationScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const { scope, setScope, params, key } = useClassScope();
  const [dest, setDest] = React.useState({ institute: '', year: '', grade: '', standard: '', division: '' });
  const [modules, setModules] = React.useState<string[]>([]);
  const [picked, setPicked] = React.useState<number[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [blocked, setBlocked] = React.useState('');
  const [asking, setAsking] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { setDest({ institute: '', year: '', grade: '', standard: '', division: '' }); setPicked([]); }, [institute_id, syear]);
  React.useEffect(() => { setPicked([]); setBlocked(''); }, [scope]);
  const look = useQuery({ queryKey: ['live', 'people-migration', institute_id, syear, dest.institute], queryFn: () => fetchMigrationLookups(dest.institute || undefined), enabled: ready, retry: false, placeholderData: (old) => old });
  const students = useQuery({ queryKey: ['live', 'people-migration-students', ...key], queryFn: () => fetchMigrationStudents(params), enabled: ready && !!scope.standardId, staleTime: 0, retry: false });
  const L = look.data;
  const set = (patch: Partial<typeof dest>) => setDest((s) => ({ ...s, ...patch }));
  const movable = (students.data ?? []).filter((s) => !s.fees_paid);
  const complete = !!(dest.institute && dest.year && dest.standard && dest.division);
  const destName = L?.institutes.find((i) => String(i.id) === dest.institute)?.name ?? '';

  const move = async () => {
    setBusy(true); setErrors({}); setBlocked('');
    try {
      const body = { student_ids: picked, from_standard_id: Number(scope.standardId), to_institute_id: Number(dest.institute), to_year: Number(dest.year), to_grade_id: Number(dest.grade), to_standard_id: Number(dest.standard), to_division_id: Number(dest.division), modules, confirm: true as const };
      toast.success('Migrated', (await migrateStudents(body)).message);
      setPicked([]);
      qc.invalidateQueries({ queryKey: ['live', 'people-migration-students'] });
    } catch (err) {
      setErrors(fieldErrors(err));
      setBlocked((err as Error).message);
      toast.error('Not migrated', (err as Error).message);
    } finally { setBusy(false); setAsking(false); }
  };

  if (look.error) return <ErrorState description={(look.error as Error).message} onRetry={() => look.refetch()} />;
  if (!L) return <Card><Loading /></Card>;
  if (L.institutes.length === 0) return <Card><EmptyState title="No other institute to move to" description={`Migration moves students from ${L.from_institute} to another institute of the same organisation. Your organisation has only this one, so there is nothing to choose.`} /></Card>;

  const choose = (label: string, value: string, options: { value: string; label: string }[], onValueChange: (v: string) => void, error?: string) => (
    <Field label={label} required error={error}>{(a) => <Select {...a} value={value} placeholder="Choose" options={options} onValueChange={onValueChange} />}</Field>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Moves students of {L.from_institute} to another institute of the organisation. Students with fees paid this year cannot be moved.</p>
      <ClassFilter value={scope} onChange={setScope} />
      <Card className="space-y-3 p-3.5">
        <h3 className="text-card-title text-navy">Move to</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {choose('Institute', dest.institute, L.institutes.map((i) => ({ value: String(i.id), label: i.name })), (v) => setDest({ institute: v, year: '', grade: '', standard: '', division: '' }), errors.to_institute_id)}
          {choose('Academic year', dest.year, L.years.map((y) => ({ value: String(y), label: `${y}-${y + 1}` })), (v) => set({ year: v }), errors.to_year)}
          {choose('Section', dest.grade, L.sections.map((s) => ({ value: String(s.id), label: s.title })), (v) => set({ grade: v, standard: '', division: '' }))}
          {choose('Semester', dest.standard, L.standards.filter((s) => String(s.grade_id) === dest.grade).map((s) => ({ value: String(s.id), label: s.name })), (v) => set({ standard: v, division: '' }), errors.to_standard_id)}
          {choose('Division', dest.division, L.divisions.filter((d) => String(d.standard_id) === dest.standard).map((d) => ({ value: String(d.id), label: d.name })), (v) => set({ division: v }), errors.to_division_id)}
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Also move these records</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {L.modules.map((m) => <label key={m.key} className="flex items-center gap-2 text-sm"><Checkbox checked={modules.includes(m.key)} onCheckedChange={(c) => setModules((s) => (c ? [...s, m.key] : s.filter((x) => x !== m.key)))} />{m.label}</label>)}
          </div>
        </fieldset>
      </Card>
      {blocked && <p role="alert" className="rounded-card border border-danger bg-surface p-3 text-sm text-danger-fg">{blocked}</p>}
      <Card className="overflow-hidden">
        {!scope.standardId ? <EmptyState title="Choose a semester" description="Then tick the students to move." />
          : students.error ? <ErrorState description={(students.error as Error).message} onRetry={() => students.refetch()} />
            : !students.data ? <Loading /> : students.data.length === 0 ? <EmptyState title="No students" description="Nobody is enrolled in this class this year." /> : (
              <>
                <div className="max-h-[28rem] overflow-auto">
                  <table className={`${TABLE} min-w-[32rem]`}>
                    <thead className={HEAD}><tr><th className={`${TH} w-10`}><Checkbox aria-label="Select all" checked={movable.length > 0 && picked.length === movable.length} onCheckedChange={(c) => setPicked(c ? movable.map((s) => s.id) : [])} /></th><th className={TH}>Student</th><th className={TH}>Class</th><th className={TH}>Fees this year</th></tr></thead>
                    <tbody className="divide-y divide-border">
                      {students.data.map((s) => (
                        <tr key={s.id}>
                          <td className={TD}><Checkbox aria-label={`Select ${s.name}`} disabled={s.fees_paid} checked={picked.includes(s.id)} onCheckedChange={(c) => setPicked((p) => (c ? [...p, s.id] : p.filter((x) => x !== s.id)))} /></td>
                          <td className={TD}><span className="font-medium">{s.name}</span><span className="block text-support text-text-secondary">{s.enrollment_no}</span></td>
                          <td className={TD}>{s.class}</td>
                          <td className={TD}>{s.fees_paid ? <Badge variant="warning">Paid, cannot move</Badge> : <Badge variant="neutral">Nothing paid</Badge>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border p-3">
                  <p className="text-support text-text-secondary">{picked.length} selected{complete ? '' : ' · choose where to move them'}</p>
                  <Button disabled={!complete || picked.length === 0 || picked.length > 200} onClick={() => setAsking(true)}><ArrowRightLeft className="size-3.5" />Migrate</Button>
                </div>
              </>
            )}
      </Card>
      <Confirm open={asking} title="Migrate these students?" action="Migrate" busy={busy} onClose={() => setAsking(false)} onConfirm={move}>
        <p>{picked.length} student{picked.length === 1 ? '' : 's'} will leave {L.from_institute} and join <b>{destName}</b>. This cannot be undone from this screen.</p>
      </Confirm>
    </div>
  );
}
