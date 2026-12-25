'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { CheckList, FormDialog, SCOPE_ALL, useExamScope } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { standardsForSection, useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { cn } from '@/lib/utils';
import { deleteEvent, fetchCalendar, saveEvent, type CalendarEvent, type EventType } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { Loading, saveError } from './common';

const TYPES: Record<EventType, { label: string; badge: 'danger' | 'warning' | 'success'; chip: string }> = {
  holiday: { label: 'Holiday', badge: 'danger', chip: 'bg-danger/10 text-danger-fg' },
  vacation: { label: 'Vacation', badge: 'warning', chip: 'bg-warning/10 text-warning-fg' },
  event: { label: 'Event', badge: 'success', chip: 'bg-success/10 text-success-fg' },
};
const typeOf = (t: string) => TYPES[t as EventType] ?? TYPES.event;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Academic calendar: holidays, vacations and events per semester (legacy: calendar). */
export function CalendarScreen() {
  const { ready, institute_id, syear } = useLive();
  const { scope, setScope, covers } = useExamScope();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'comm-calendar', institute_id, syear], queryFn: fetchCalendar, enabled: ready, staleTime: 0, retry: false });
  const [month, setMonth] = React.useState<{ y: number; m: number } | null>(null);
  const [editing, setEditing] = React.useState<CalendarEvent | { date: string } | null>(null);
  const [removing, setRemoving] = React.useState<CalendarEvent | null>(null);
  React.useEffect(() => { setMonth(null); }, [institute_id, syear]);

  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!ready || !q.data) return <Loading />;
  const events = q.data.data;
  const names = new Map(q.data.meta.standards.map((s) => [s.id, s.name]));
  const shown = scope.gradeId || scope.standardId ? events.filter((e) => e.standard_ids.some(covers)) : events;

  // Open on today's month when it lies in the academic year, otherwise on the latest event of that year
  const now = new Date();
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const year = Number(syear);
  const inYear = todayIso >= `${year}-06-01` && todayIso <= `${year + 1}-05-31`;
  const start = inYear ? todayIso : events[events.length - 1]?.date ?? `${year}-06-01`;
  const view = month ?? { y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 };
  const move = (n: number) => { const d = new Date(view.y, view.m + n, 1); setMonth({ y: d.getFullYear(), m: d.getMonth() }); };

  const prefix = `${view.y}-${pad(view.m + 1)}`;
  const inMonth = shown.filter((e) => e.date.startsWith(prefix));
  const byDay = new Map<string, CalendarEvent[]>();
  inMonth.forEach((e) => byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]));
  const lead = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const length = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const title = new Date(view.y, view.m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const semesters = (ids: number[]) => (ids.length > 3 ? `${ids.length} semesters` : ids.map((id) => names.get(id) ?? `#${id}`).join(', '));
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-calendar'] });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_ALL} fieldClassName="w-52 max-w-full" />
        </div>
        <Button onClick={() => setEditing({ date: inYear && todayIso.startsWith(prefix) ? todayIso : `${prefix}-01` })}><Plus className="size-3.5" />Add event</Button>
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft /></Button>
            <h2 className="w-44 text-center text-sm font-semibold text-navy" aria-live="polite">{title}</h2>
            <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => move(1)}><ChevronRight /></Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">{Object.values(TYPES).map((t) => <Badge key={t.label} variant={t.badge}>{t.label}</Badge>)}</div>
        </div>
        <div className="relative overflow-x-auto">
          <div className="min-w-[44rem]">
            <div className="grid grid-cols-7 border-b border-border bg-background text-support font-semibold text-text-secondary">
              {WEEKDAYS.map((d) => <div key={d} className="px-2 py-2">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((d, i) => {
                const date = d ? iso(view.y, view.m, d) : '';
                return (
                  <div key={i} className={cn('min-h-[6.5rem] space-y-1 border-b border-r border-border p-1.5 [&:nth-child(7n)]:border-r-0', !d && 'bg-background/60')}>
                    {d && (
                      <>
                        <button type="button" onClick={() => setEditing({ date })} aria-label={`Add event on ${day(date)}`}
                          className={cn('flex size-6 items-center justify-center rounded-full text-support tabular hover:bg-primary-soft hover:text-primary', date === todayIso && 'bg-primary font-semibold text-primary-foreground')}>{d}</button>
                        {(byDay.get(date) ?? []).map((e) => (
                          <button key={e.id} type="button" onClick={() => setEditing(e)} title={e.title ?? ''} className={cn('block w-full truncate rounded-control px-1.5 py-0.5 text-left text-support font-medium', typeOf(e.type).chip)}>
                            <span className="sr-only">{typeOf(e.type).label}: </span>{e.title || typeOf(e.type).label}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>
      {inMonth.length === 0 ? <Card><EmptyState title={`Nothing in ${title}`} description={shown.length ? `There are ${shown.length} entries in other months of this academic year.` : 'No entries for this academic year yet.'} /></Card> : (
        <Card className="divide-y divide-border">
          {inMonth.map((e) => (
            <div key={e.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 text-sm">
                <p className="flex flex-wrap items-center gap-2"><span className="tabular text-text-secondary">{day(e.date)}</span><Badge variant={typeOf(e.type).badge}>{typeOf(e.type).label}</Badge><span className="font-medium">{e.title}</span></p>
                {e.description && <p className="mt-1 whitespace-pre-wrap text-text-secondary">{e.description}</p>}
                <p className="mt-1 text-support text-text-secondary">{semesters(e.standard_ids)}</p>
              </div>
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)}><Pencil className="size-3.5" /></Button>
                <Button size="sm" variant="ghost" aria-label={`Delete ${e.title}`} onClick={() => setRemoving(e)}><Trash2 className="size-3.5" /></Button>
              </span>
            </div>
          ))}
        </Card>
      )}
      {editing && <EventDialog event={'id' in editing ? editing : null} date={editing.date} names={names}
        onClose={() => setEditing(null)} onSaved={(d) => { setEditing(null); setMonth({ y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 }); refresh(); }}
        onDelete={'id' in editing ? () => { setRemoving(editing); setEditing(null); } : undefined} />}
      <ConfirmDelete open={!!removing} noun="calendar entry" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteEvent(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function EventDialog({ event, date, names, onClose, onSaved, onDelete }: {
  event: CalendarEvent | null; date: string; names: Map<number, string>; onClose: () => void; onSaved: (date: string) => void; onDelete?: () => void;
}) {
  const academics = useAcademicLookups();
  const [v, setV] = React.useState({ date, title: event?.title ?? '', description: event?.description ?? '', type: event?.type ?? 'holiday' });
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const [ids, setIds] = React.useState<number[]>(event?.standard_ids ?? []);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const offered = standardsForSection(academics.data?.standards ?? [], scope.gradeId);
  // Semesters of other terms or sections stay chosen while they are not on the list
  const offeredIds = new Set(offered.map((s) => s.id));
  const hidden = ids.filter((id) => !offeredIds.has(id));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.title.trim()) bad.title = 'Event name is required.';
    if (ids.length === 0) bad.standard_ids = 'Choose at least one semester.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveEvent(event?.id ?? null, { date: v.date, title: v.title.trim(), description: v.description.trim(), type: v.type, standard_ids: ids })).message);
      onSaved(v.date);
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={event ? 'Edit calendar entry' : 'Add calendar entry'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" required error={errors.date}>{(a) => <DatePicker id={a.id} value={v.date} onValueChange={(x) => set('date', x)} />}</Field>
        <Field label="Event type" required error={errors.type}>{(a) => <Select {...a} value={v.type} onValueChange={(x) => set('type', x)} options={Object.entries(TYPES).map(([value, t]) => ({ value, label: t.label }))} />}</Field>
        <div className="sm:col-span-2"><Field label="Event name" required error={errors.title}>{(a) => <Input {...a} maxLength={50} value={v.title} onChange={(e) => set('title', e.target.value)} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Description" error={errors.description}>{(a) => <Textarea {...a} maxLength={500} value={v.description} onChange={(e) => set('description', e.target.value)} />}</Field></div>
        <AcademicScopeSelects value={scope} onChange={(s) => setScope({ ...s, standardId: '' })} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />
      </div>
      <CheckList label="For semesters" items={offered.map((s) => ({ id: s.id, name: s.name }))} selected={ids.filter((id) => offeredIds.has(id))} onChange={(next) => setIds([...hidden, ...next])} />
      {hidden.length > 0 && <p className="text-support text-text-secondary">Also chosen, outside this list: {hidden.map((id) => names.get(id) ?? `#${id}`).join(', ')}. <button type="button" className="text-primary underline" onClick={() => setIds((s) => s.filter((id) => offeredIds.has(id)))}>Remove them</button></p>}
      {errors.standard_ids && <p role="alert" className="text-support text-danger-fg">{errors.standard_ids}</p>}
      {onDelete && <Button type="button" variant="ghost" size="sm" onClick={onDelete}><Trash2 className="size-3.5" />Delete this entry</Button>}
    </FormDialog>
  );
}
