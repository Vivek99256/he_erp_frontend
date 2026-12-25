'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { ALL, FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { Loading, TableCard, THEAD, th, today } from '@/features/hrms/shared';
import { fmtDate } from '@/lib/mock/gen';
import {
  addExtraLecture, addProxies, deleteExtraLecture, deleteProxy, fetchExtraLectures, fetchProxies, fetchProxyPlan, updateProxy, type ExtraLecture, type ProxyRow,
} from '@/services/timetable';
import { DAY_NAME, useTtLookups } from './common';

const NONE = 'none';
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// ───────────── proxy management ─────────────
export function ProxyScreen() {
  const qc = useQueryClient();
  const lk = useTtLookups();
  const [from, setFrom] = React.useState(() => addDays(today(), -7));
  const [to, setTo] = React.useState(() => addDays(today(), 30));
  const [teacher, setTeacher] = React.useState(ALL);
  const list = useQuery({
    queryKey: ['live', 'tt-proxies', from, to, teacher],
    queryFn: () => fetchProxies({ from_date: from, to_date: to, teacher_id: teacher === ALL ? undefined : teacher }),
    enabled: lk.ready,
  });
  const rows = list.data ?? [];
  const [planning, setPlanning] = React.useState(false);
  const [editing, setEditing] = React.useState<ProxyRow | null>(null);
  const [newProxy, setNewProxy] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ProxyRow | null>(null);
  const tOpts = lk.teachers.map((t) => ({ value: String(t.id), label: t.name }));

  return (
    <div className="space-y-4">
      <Header note="When a lecturer is absent, give each of their lectures to a free lecturer." label="Assign proxy" onAdd={() => setPlanning(true)} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From">{(a) => <Input {...a} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="To">{(a) => <Input {...a} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}</Field>
        <Field label="Absent lecturer">{(a) => <Select {...a} value={teacher} onValueChange={setTeacher} options={[{ value: ALL, label: 'All lecturers' }, ...tOpts]} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No proxy lectures" emptyText="No proxy lectures in this date range. Assign one when a lecturer is absent.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[56rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Period</th><th className={th}>Class</th><th className={th}>Subject</th><th className={th}>Absent lecturer</th><th className={th}>Proxy lecturer</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDate(r.date)}<span className="block text-support text-text-secondary">{DAY_NAME[r.week_day] ?? r.week_day}</span></td>
                  <td className="px-4 py-2.5">{r.period ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.standard} {r.division}{r.batch ? <Badge variant="neutral" className="ml-1.5">{r.batch}</Badge> : null}</td>
                  <td className="px-4 py-2.5">{r.subject ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.teacher ?? '-'}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{r.proxy_teacher ?? '-'}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="proxy" onEdit={() => { setEditing(r); setNewProxy(String(r.proxy_teacher_id)); }} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <PlanDialog open={planning} onClose={() => setPlanning(false)} />

      <FormDialog
        open={!!editing} title="Change proxy lecturer" onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!editing) return; setSaving(true);
          const ok = await run(() => updateProxy(editing.id, Number(newProxy)), qc, ['tt-proxies'], 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <p className="text-sm text-text-secondary">{editing && `${fmtDate(editing.date)} · ${editing.period} · ${editing.standard} ${editing.division} · absent: ${editing.teacher}`}</p>
        <Field label="Proxy lecturer" required helper="The lecturer must be free in that period and not on leave">{(a) => <Select {...a} value={newProxy || undefined} onValueChange={setNewProxy} options={tOpts.filter((o) => o.value !== String(editing?.teacher_id))} />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="proxy lecture" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteProxy(removing.id), qc, ['tt-proxies'], 'Deleted'); }} />
    </div>
  );
}

/** Pick the absent lecturer and dates, see their lectures, and choose a free lecturer for each. */
function PlanDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const lk = useTtLookups();
  const [teacher, setTeacher] = React.useState('');
  const [dept, setDept] = React.useState(ALL);
  const [from, setFrom] = React.useState(() => today());
  const [to, setTo] = React.useState(() => today());
  const [go, setGo] = React.useState(0);
  const [choice, setChoice] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const plan = useQuery({
    queryKey: ['live', 'tt-plan', teacher, dept, from, to, go],
    queryFn: () => fetchProxyPlan({ teacher_id: teacher, from_date: from, to_date: to, department_id: dept === ALL ? undefined : dept }),
    enabled: open && go > 0 && !!teacher,
  });
  React.useEffect(() => { setChoice({}); }, [plan.data]);
  const names = new Map((plan.data?.teachers ?? []).map((t) => [t.id, t.name]));
  const slots = plan.data?.slots ?? [];
  const chosen = Object.entries(choice).filter(([, v]) => v && v !== NONE);
  const keyOf = (s: { date: string; timetable_id: number }) => `${s.date}|${s.timetable_id}`;

  // one lecturer cannot take two lectures in the same period on the same day
  const takenAt = (date: string, period: string, except: string) => new Set(slots.filter((s) => s.date === date && s.period === period && keyOf(s) !== except).map((s) => choice[keyOf(s)]).filter(Boolean));

  const save = async () => {
    setSaving(true);
    const ok = await run(() => addProxies(chosen.map(([k, v]) => { const [date, id] = k.split('|'); return { date, timetable_id: Number(id), proxy_teacher_id: Number(v) }; })), qc, ['tt-proxies', 'tt-plan'], 'Saved');
    setSaving(false); if (ok) onClose();
  };
  const err = plan.error as Error | null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Assign proxy lectures" description="Choose the absent lecturer and the dates, then pick a free lecturer for each lecture." size="lg">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Absent lecturer" required>{(a) => <Select {...a} value={teacher || undefined} placeholder="Choose a lecturer" onValueChange={(v) => { setTeacher(v); setGo(0); }} options={lk.teachers.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
            <Field label="Proxy from department" helper="Narrow the list of free lecturers">{(a) => <Select {...a} value={dept} onValueChange={(v) => { setDept(v); setGo(0); }} options={[{ value: ALL, label: 'All departments' }, ...lk.departments.map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
            <Field label="From" required>{(a) => <Input {...a} type="date" value={from} onChange={(e) => { setFrom(e.target.value); setGo(0); }} />}</Field>
            <Field label="To" required>{(a) => <Input {...a} type="date" value={to} min={from} onChange={(e) => { setTo(e.target.value); setGo(0); }} />}</Field>
          </div>
          <Button type="button" variant="outline" disabled={!teacher || !from || !to} onClick={() => setGo((n) => n + 1)}><Search className="size-3.5" />Find lectures</Button>

          {go === 0 ? null : plan.isLoading ? <Loading /> : err ? <ErrorState description={err.message} onRetry={() => plan.refetch()} />
            : slots.length === 0 ? <EmptyState title="No lectures" description="This lecturer has no lectures on those dates." />
            : (
              <>
                <div className="overflow-x-auto rounded-card border border-border">
                  <table className="w-full min-w-[40rem] text-left text-sm tabular">
                    <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Period</th><th className={th}>Class</th><th className={th}>Proxy lecturer</th></tr></thead>
                    <tbody className="divide-y divide-border">
                      {slots.map((s) => {
                        const k = keyOf(s); const used = takenAt(s.date, s.period, k);
                        return (
                          <tr key={k}>
                            <td className="whitespace-nowrap px-4 py-2">{fmtDate(s.date)}<span className="block text-support text-text-secondary">{s.week_day}</span></td>
                            <td className="px-4 py-2">{s.period}</td>
                            <td className="px-4 py-2">{s.class}{s.batch ? ` · ${s.batch}` : ''}<span className="block text-support text-text-secondary">{s.subject}</span></td>
                            <td className="px-4 py-2">
                              {s.proxy_id ? <span className="text-text-secondary">Already assigned to {names.get(s.proxy_teacher_id ?? 0) ?? 'a lecturer'}</span> : (
                                <Select aria-label={`Proxy for ${s.class}, ${s.period}`} value={choice[k] ?? NONE} onValueChange={(v) => setChoice((c) => ({ ...c, [k]: v }))}
                                  options={[{ value: NONE, label: s.free.length ? 'No proxy' : 'No lecturer is free' }, ...s.free.filter((id) => !used.has(String(id))).map((id) => ({ value: String(id), label: names.get(id) ?? String(id) }))]} />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                  <p className="text-sm text-text-secondary">{chosen.length} {chosen.length === 1 ? 'lecture' : 'lectures'} selected. Lecturers on leave or teaching at that time are not listed.</p>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                    <Button type="button" loading={saving} disabled={chosen.length === 0} onClick={() => void save()}>Assign {chosen.length || ''}</Button>
                  </div>
                </div>
              </>
            )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ───────────── extra lectures ─────────────
export function ExtraLectureScreen() {
  const qc = useQueryClient();
  const lk = useTtLookups();
  const [from, setFrom] = React.useState(() => addDays(today(), -30));
  const [to, setTo] = React.useState(() => addDays(today(), 30));
  const [dept, setDept] = React.useState(ALL);
  const [emp, setEmp] = React.useState(ALL);
  const list = useQuery({
    queryKey: ['live', 'tt-extra', from, to, dept, emp],
    queryFn: () => fetchExtraLectures({ from_date: from, to_date: to, department_id: dept === ALL ? undefined : dept, teacher_id: emp === ALL ? undefined : emp }),
    enabled: lk.ready,
  });
  const rows = list.data ?? [];
  const [adding, setAdding] = React.useState(false);
  const blank = { teacher_id: '', extra_date: today(), standard_id: '', division_id: '', type: 'Lecture', lecture_no: '1', batch_id: NONE };
  const [form, setForm] = React.useState(blank);
  const [section, setSection] = React.useState(''); // only narrows the semester list
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ExtraLecture | null>(null);
  const teachers = (dept === ALL ? lk.teachers : lk.teachers.filter((t) => String(t.department_id) === dept)).map((t) => ({ value: String(t.id), label: t.name }));

  return (
    <div className="space-y-4">
      <Header note="Lectures taken outside the regular timetable, such as a make-up lecture." label="Assign extra lecture" onAdd={() => { setForm(blank); setSection(''); setAdding(true); }} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From">{(a) => <Input {...a} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label="To">{(a) => <Input {...a} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}</Field>
        <Field label="Department">{(a) => <Select {...a} value={dept} onValueChange={(v) => { setDept(v); setEmp(ALL); }} options={[{ value: ALL, label: 'All departments' }, ...lk.departments.map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
        <Field label="Lecturer">{(a) => <Select {...a} value={emp} onValueChange={setEmp} options={[{ value: ALL, label: 'All lecturers' }, ...teachers]} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No extra lectures" emptyText="No extra lectures in this date range.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Date</th><th className={th}>Lecturer</th><th className={th}>Department</th><th className={th}>Class</th><th className={th}>Type</th><th className={`${th} text-right`}>Lecture no.</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="whitespace-nowrap px-4 py-2.5">{fmtDate(r.date)}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{r.teacher ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.department ?? '-'}</td>
                  <td className="px-4 py-2.5">{r.standard} {r.division}{r.batch ? <Badge variant="neutral" className="ml-1.5">{r.batch}</Badge> : null}</td>
                  <td className="px-4 py-2.5">{r.type}</td>
                  <td className="px-4 py-2.5 text-right">{r.lecture_no}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="extra lecture" onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={adding} size="md" title="Assign extra lecture" onClose={() => setAdding(false)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => addExtraLecture({ teacher_id: Number(form.teacher_id), extra_date: form.extra_date, standard_id: Number(form.standard_id), division_id: Number(form.division_id), type: form.type, lecture_no: Number(form.lecture_no), batch_id: form.batch_id === NONE ? null : Number(form.batch_id) }), qc, ['tt-extra'], 'Saved');
          setSaving(false); if (ok) setAdding(false);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Lecturer" required className="sm:col-span-2">{(a) => <Select {...a} value={form.teacher_id || undefined} placeholder="Choose a lecturer" onValueChange={(v) => setForm((s) => ({ ...s, teacher_id: v }))} options={lk.teachers.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
          <Field label="Date" required>{(a) => <Input {...a} required type="date" value={form.extra_date} onChange={(e) => setForm((s) => ({ ...s, extra_date: e.target.value }))} />}</Field>
          <Field label="Extra lecture no." required>{(a) => <Select {...a} value={form.lecture_no} onValueChange={(v) => setForm((s) => ({ ...s, lecture_no: v }))} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />}</Field>
          <AcademicScopeSelects
            value={{ gradeId: section, standardId: form.standard_id, divisionId: form.division_id }}
            onChange={(next) => { setSection(next.gradeId); setForm((f) => ({ ...f, standard_id: next.standardId, division_id: next.divisionId })); }}
            allLabels={{ grade: 'All sections', standard: 'Choose a semester', division: 'Choose a division' }}
            required={{ standard: true, division: true }}
          />
          <Field label="Type" required>{(a) => <Select {...a} value={form.type} onValueChange={(v) => setForm((s) => ({ ...s, type: v }))} options={['Lecture', 'Lab', 'Tutorial'].map((t) => ({ value: t, label: t }))} />}</Field>
        </div>
        <Alert variant="info">The department is taken from the lecturer's profile.</Alert>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="extra lecture" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteExtraLecture(removing.id), qc, ['tt-extra'], 'Deleted'); }} />
    </div>
  );
}
