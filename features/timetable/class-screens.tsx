'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useExamScope } from '@/features/exam/common';
import { Loading } from '@/features/hrms/shared';
import { LiveError } from '@/lib/api/live';
import {
  fetchClassTimetable, fetchFaculty, saveCell, type CellEntryInput, type ClassEntry, type ClassTimetable, type FacultyEntry, type TtPeriod,
} from '@/services/timetable';
import { toast } from '@/stores/toast-store';
import { DAY_NAME, useTtLookups, WeekGrid } from './common';

const NONE = 'none';

/** Section > Semester > Division pickers (semesters of the header's term); ready once a semester and division are chosen. */
function useClassPick() {
  const lk = useTtLookups();
  const { scope, setScope } = useExamScope();
  const std = scope.standardId;
  const div = scope.divisionId;
  const picker = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <AcademicScopeSelects value={scope} onChange={setScope} allLabels={{ grade: 'All sections', standard: 'Choose a semester', division: 'Choose a division' }} required={{ standard: true, division: true }} />
    </div>
  );
  return { lk, std, div, picker, ready: !!std && !!div };
}

const typeVariant = (t: string | null) => (t === 'Lab' ? 'info' : t === 'Tutorial' ? 'warning' : 'neutral') as 'info' | 'warning' | 'neutral';

function EntryCard({ e }: { e: { subject: string | null; subject_code?: string | null; teacher?: string | null; room?: string | null; type: string | null; batch: string | null; extend_lab?: string | null; klass?: string } }) {
  return (
    <div className="space-y-0.5 text-support leading-snug">
      <p className="font-medium text-navy">{e.klass ? `${e.klass} · ` : ''}{e.subject_code || e.subject}</p>
      {e.teacher && <p className="text-text-secondary">{e.teacher}</p>}
      <div className="flex flex-wrap items-center gap-1.5 text-text-secondary">
        {e.type && <Badge variant={typeVariant(e.type)}>{e.type}{e.extend_lab === 'Y' ? ' (2 periods)' : ''}</Badge>}
        {e.batch && <Badge variant="neutral">{e.batch}</Badge>}
        {e.room && <span>Room {e.room}</span>}
      </div>
    </div>
  );
}

// ───────────── view: class timetable ─────────────
export function ClassTimetableView() {
  const { std, div, picker, ready, lk } = useClassPick();
  const q = useQuery({ queryKey: ['live', 'tt-class', std, div], queryFn: () => fetchClassTimetable(Number(std), Number(div)), enabled: ready });
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">The weekly timetable of a class and division for this academic year.</p>
      {picker}
      {!ready ? <Card><EmptyState title="Choose a semester and division" description="The timetable appears here." /></Card>
        : q.isLoading || !lk.ready ? <Card><Loading /></Card>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : q.data && q.data.entries.length === 0 ? <Card><EmptyState title="No timetable yet" description="Nothing is scheduled for this class and division. Add it under Create timetable." /></Card>
        : q.data && <Card className="overflow-hidden"><WeekGrid periods={q.data.periods} entries={q.data.entries} render={(e) => <EntryCard e={e} />} /></Card>}
    </div>
  );
}

// ───────────── view: faculty timetable ─────────────
export function FacultyTimetableView() {
  const lk = useTtLookups();
  const [t, setT] = React.useState('');
  const q = useQuery({ queryKey: ['live', 'tt-faculty', t], queryFn: () => fetchFaculty(Number(t)), enabled: !!t });
  const entries = q.data?.entries ?? [];
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">The weekly timetable of one lecturer for this academic year.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Lecturer" required>{(a) => <Select {...a} value={t || undefined} placeholder="Choose a lecturer" onValueChange={setT} options={lk.teachers.map((x) => ({ value: String(x.id), label: x.name }))} />}</Field>
      </div>
      {!t ? <Card><EmptyState title="Choose a lecturer" description="The timetable appears here." /></Card>
        : q.isLoading ? <Card><Loading /></Card>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : entries.length === 0 ? <Card><EmptyState title="No lectures" description="This lecturer has no lectures in the timetable this year." /></Card>
        : q.data && <Card className="overflow-hidden"><WeekGrid<FacultyEntry> periods={q.data.periods} entries={entries} render={(e) => <EntryCard e={{ ...e, klass: `${e.standard}${e.division ? ` ${e.division}` : ''}` }} />} /></Card>}
    </div>
  );
}

// ───────────── editor: create timetable ─────────────
interface FormEntry { subject_id: string; teacher_id: string; room_id: string; type: string; batch_id: string; extend_lab: boolean }
const blank = (): FormEntry => ({ subject_id: '', teacher_id: '', room_id: NONE, type: NONE, batch_id: NONE, extend_lab: false });
const fromEntry = (e: ClassEntry): FormEntry => ({
  subject_id: String(e.subject_id), teacher_id: String(e.teacher_id), room_id: e.room_id ? String(e.room_id) : NONE, type: e.type || NONE, batch_id: e.batch_id ? String(e.batch_id) : NONE, extend_lab: e.extend_lab === 'Y',
});

export function TimetableEditorScreen() {
  const qc = useQueryClient();
  const { std, div, picker, ready, lk } = useClassPick();
  const key = ['live', 'tt-class', std, div];
  const q = useQuery({ queryKey: key, queryFn: () => fetchClassTimetable(Number(std), Number(div)), enabled: ready });
  const [cell, setCell] = React.useState<{ day: string; period: TtPeriod } | null>(null);
  const [form, setForm] = React.useState<FormEntry[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [clash, setClash] = React.useState<string | null>(null);
  const data: ClassTimetable | undefined = q.data;

  const open = (day: string, period: TtPeriod, items: ClassEntry[]) => { setCell({ day, period }); setForm(items.length ? items.map(fromEntry) : [blank()]); };
  const set = (i: number, patch: Partial<FormEntry>) => setForm((f) => f.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const noBatch = (v: string) => v === NONE || v === '';

  const submit = async (allow: boolean) => {
    if (!cell || !data) return;
    const entries: CellEntryInput[] = form.map((f) => ({
      subject_id: Number(f.subject_id), teacher_id: Number(f.teacher_id), room_id: noBatch(f.room_id) ? null : Number(f.room_id), type: noBatch(f.type) ? null : f.type,
      batch_id: noBatch(f.batch_id) ? null : Number(f.batch_id), extend_lab: f.extend_lab && (f.type === 'Lab' || f.type === 'Tutorial'),
    }));
    setSaving(true);
    try {
      const res = await saveCell({ standard_id: Number(std), division_id: Number(div), week_day: cell.day, period_id: cell.period.id, entries, allow_clash: allow || undefined });
      toast.success('Saved', res.message);
      setClash(null); setCell(null);
      await qc.invalidateQueries({ queryKey: ['live', 'tt-class'] });
    } catch (err) {
      if (err instanceof LiveError && err.status === 409) setClash(err.message);
      else toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  const load = (id: string) => {
    const l = data?.teacher_load[id];
    return l ? ` (${l.assigned}${l.total != null ? ` of ${l.total}` : ''} lectures)` : '';
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Choose a semester and division, then click a period to set its subject, lecturer, room and batches.</p>
      {picker}
      {!ready ? <Card><EmptyState title="Choose a semester and division" description="The weekly grid appears here." /></Card>
        : q.isLoading || !lk.ready ? <Card><Loading /></Card>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : data && (
          <Card className="overflow-hidden">
            <WeekGrid periods={data.periods} entries={data.entries} onCell={open} empty="Add" render={(e) => <EntryCard e={e} />} />
          </Card>
        )}

      <Dialog open={!!cell} onOpenChange={(o) => { if (!o) { setCell(null); setClash(null); } }}>
        <DialogContent title={cell ? `${DAY_NAME[cell.day]}, ${cell.period.title}` : 'Period'} description={data ? `${data.class.standard} ${data.class.division}${cell?.period.start_time ? ` · ${cell.period.start_time} - ${cell.period.end_time}` : ''}` : undefined} size="lg">
          <form onSubmit={(e) => { e.preventDefault(); void submit(false); }} className="space-y-3">
            {form.length === 0 && <p className="text-sm text-text-secondary">This period will be left empty.</p>}
            {form.map((f, i) => (
              <div key={i} className="space-y-3 rounded-control border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Subject" required>{(a) => <Select {...a} value={f.subject_id || undefined} placeholder="Choose a subject" onValueChange={(v) => set(i, { subject_id: v })} options={(data?.subjects ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}</Field>
                  <Field label="Lecturer" required>{(a) => <Select {...a} value={f.teacher_id || undefined} placeholder="Choose a lecturer" onValueChange={(v) => set(i, { teacher_id: v })} options={lk.teachers.map((t) => ({ value: String(t.id), label: `${t.name}${load(String(t.id))}` }))} />}</Field>
                  <Field label="Type">{(a) => <Select {...a} value={f.type} onValueChange={(v) => set(i, { type: v, extend_lab: v === 'Lab' || v === 'Tutorial' ? f.extend_lab : false })} options={[{ value: NONE, label: 'Not set' }, ...lk.types.map((t) => ({ value: t, label: t }))]} />}</Field>
                  <Field label="Room">{(a) => <Select {...a} value={f.room_id} onValueChange={(v) => set(i, { room_id: v })} options={[{ value: NONE, label: 'Not set' }, ...lk.rooms.map((r) => ({ value: String(r.id), label: r.name }))]} />}</Field>
                  <Field label="Batch" helper={data && data.batches.length === 0 ? 'This division has no batches' : undefined}>{(a) => <Select {...a} value={f.batch_id} onValueChange={(v) => set(i, { batch_id: v })} options={[{ value: NONE, label: 'Whole division' }, ...(data?.batches ?? []).map((b) => ({ value: String(b.id), label: b.name }))]} />}</Field>
                  {(f.type === 'Lab' || f.type === 'Tutorial') && (
                    <label className="flex items-center gap-2 self-end pb-2 text-sm"><Checkbox checked={f.extend_lab} onCheckedChange={(v) => set(i, { extend_lab: v === true })} />Also take the next period</label>
                  )}
                </div>
                <div className="flex justify-end"><Button type="button" variant="ghost" size="sm" onClick={() => setForm((x) => x.filter((_, j) => j !== i))}><Trash2 className="size-3.5 text-danger-fg" />Remove</Button></div>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setForm((x) => [...x, blank()])}><Plus className="size-3.5" />Add another entry (batch)</Button>
            {clash && (
              <div role="alert" className="rounded-control border border-warning/30 bg-warning/5 p-3 text-sm text-warning-fg">
                <p>{clash}</p>
                <p className="mt-1">Save anyway if the classes are taken together.</p>
                <Button type="button" size="sm" variant="outline" className="mt-2" loading={saving} onClick={() => void submit(true)}>Save anyway</Button>
              </div>
            )}
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => { setCell(null); setClash(null); }}>Cancel</Button>
              <Button type="submit" loading={saving && !clash}>{form.length === 0 ? 'Clear period' : 'Save'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
