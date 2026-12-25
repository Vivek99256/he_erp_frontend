'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { deleteIndicator, fetchIndicatorChapters, fetchIndicatorOutcomes, fetchIndicatorSubjects, fetchIndicators, saveIndicator, type Indicator } from '@/services/comm-consent';
import { toast } from '@/stores/toast-store';
import { ListCard, ListFilters, saveError, TD, TH, useListState } from './common';

const short = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Programme outcome indicators per subject and chapter (legacy: lo_indicator, "Po Indicator"). */
export function PoIndicatorScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [editing, setEditing] = React.useState<Indicator | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Indicator | null>(null);
  const params = { ...list.params, division_id: undefined };
  const q = useQuery({ queryKey: ['live', 'comm-indicators', list.institute_id, list.term_id, params], queryFn: () => fetchIndicators(params), enabled: list.ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'comm-indicators'] });
  return (
    <div className="space-y-4">
      <ListFilters search={list.search} onSearch={list.setSearch} placeholder="Search indicator, chapter or outcome"
        action={<Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add indicator</Button>}>
        <AcademicScopeSelects value={list.scope} onChange={list.setScope} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} fieldClassName="w-48 max-w-full" />
      </ListFilters>
      <ListCard<Indicator> query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered} minWidth="min-w-[60rem]"
        empty={{ title: 'No indicators yet', description: 'Add what shows that a programme outcome is reached in a chapter.' }}
        head={<><th className={TH}>Semester</th><th className={TH}>Subject and chapter</th><th className={TH}>Programme outcome</th><th className={TH}>Indicator</th><th className={TH}>Sort</th><th className={TH}>State</th><th className={`${TH} w-24 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={TD}>{r.standard}<span className="block text-support text-text-secondary">{r.grade}</span></td>
            <td className={TD}>{r.subject ?? '-'}<span className="block text-support text-text-secondary">{r.chapter ?? '-'}</span></td>
            <td className={TD}><span className="block max-w-xs" title={r.outcome ?? ''}>{r.outcome_code ? <span className="font-medium">{r.outcome_code}: </span> : null}{r.outcome ? short(r.outcome) : '-'}</span></td>
            <td className={`${TD} font-medium`}><span className="block max-w-sm">{r.indicator}</span></td>
            <td className={TD}>{r.sort_order ?? '-'}</td>
            <td className={TD}><span className="flex flex-wrap gap-1"><Badge variant={r.availability ? 'success' : 'neutral'}>{r.availability ? 'Available' : 'Not available'}</Badge><Badge variant={r.show ? 'default' : 'neutral'}>{r.show ? 'Shown' : 'Hidden'}</Badge></span></td>
            <td className={`${TD} text-right`}><span className="inline-flex gap-1">
              <Button size="sm" variant="ghost" aria-label="Edit indicator" onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
              <Button size="sm" variant="ghost" aria-label="Delete indicator" onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
            </span></td>
          </tr>
        )} />
      {editing && <IndicatorDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="indicator" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteIndicator(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function IndicatorDialog({ row, onClose, onSaved }: { row: Indicator | null; onClose: () => void; onSaved: () => void }) {
  const { institute_id } = useLive();
  const [scope, setScope] = React.useState(row ? { gradeId: String(row.grade_id), standardId: String(row.standard_id), divisionId: '' } : EMPTY_ACADEMIC_SCOPE);
  const [v, setV] = React.useState({ subject: row ? String(row.subject_id) : '', chapter: row ? String(row.chapter_id) : '', outcome: row ? String(row.outcome_id) : '', indicator: row?.indicator ?? '', sort: row?.sort_order != null ? String(row.sort_order) : '' });
  const [availability, setAvailability] = React.useState(row?.availability ?? true);
  const [show, setShow] = React.useState(row?.show ?? true);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const std = Number(scope.standardId);
  const subjects = useQuery({ queryKey: ['live', 'comm-ind-subjects', institute_id, std], queryFn: () => fetchIndicatorSubjects(std), enabled: !!std, retry: false });
  const chapters = useQuery({ queryKey: ['live', 'comm-ind-chapters', institute_id, std, v.subject], queryFn: () => fetchIndicatorChapters(std, Number(v.subject)), enabled: !!std && !!v.subject, retry: false });
  const outcomes = useQuery({ queryKey: ['live', 'comm-ind-outcomes', institute_id, std, v.chapter], queryFn: () => fetchIndicatorOutcomes(std, Number(v.chapter)), enabled: !!std && !!v.chapter, retry: false });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!std) bad.standard_id = 'Choose a semester.';
    if (!v.subject) bad.subject_id = 'Choose the subject.';
    if (!v.chapter) bad.chapter_id = 'Choose the chapter.';
    if (!v.outcome) bad.outcome_id = 'Choose the programme outcome.';
    if (!v.indicator.trim()) bad.indicator = 'Indicator is required.';
    if (v.sort && !/^\d+$/.test(v.sort)) bad.sort_order = 'Sort order must be a number.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveIndicator(row?.id ?? null, { standard_id: std, subject_id: Number(v.subject), chapter_id: Number(v.chapter), outcome_id: Number(v.outcome), indicator: v.indicator.trim(), sort_order: v.sort, availability, show })).message);
      onSaved();
    } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Edit indicator' : 'Add indicator'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={scope} showDivision={false} required={{ standard: true }} allLabels={{ grade: 'All sections', standard: 'Choose a semester' }}
          onChange={(s) => { setScope(s); setV((x) => ({ ...x, subject: '', chapter: '', outcome: '' })); }} />
        {errors.standard_id && <p role="alert" className="text-support text-danger-fg sm:col-span-2">{errors.standard_id}</p>}
        <Field label="Subject" required error={errors.subject_id}>{(a) => <Select {...a} value={v.subject} placeholder="Choose subject" disabled={!std} options={(subjects.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))} onValueChange={(x) => setV((s) => ({ ...s, subject: x, chapter: '', outcome: '' }))} />}</Field>
        <Field label="Chapter" required error={errors.chapter_id} helper={v.subject && chapters.data?.length === 0 ? 'Add chapters in Chapter Master first.' : undefined}>{(a) => <Select {...a} value={v.chapter} placeholder="Choose chapter" disabled={!v.subject} options={(chapters.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))} onValueChange={(x) => setV((s) => ({ ...s, chapter: x, outcome: '' }))} />}</Field>
        <div className="sm:col-span-2"><Field label="Programme outcome" required error={errors.outcome_id} helper={v.chapter && outcomes.data?.length === 0 ? 'Add programme outcomes in Program Outcome first.' : undefined}>{(a) => <Select {...a} value={v.outcome} placeholder="Choose programme outcome" disabled={!v.chapter} options={(outcomes.data ?? []).map((o) => ({ value: String(o.id), label: `${o.short_code ? `${o.short_code}: ` : ''}${short(o.title, 110)}` }))} onValueChange={(x) => setV((s) => ({ ...s, outcome: x }))} />}</Field></div>
        <div className="sm:col-span-2"><Field label="Indicator" required error={errors.indicator}>{(a) => <Textarea {...a} rows={3} maxLength={250} value={v.indicator} onChange={(e) => setV((s) => ({ ...s, indicator: e.target.value }))} />}</Field></div>
        <Field label="Sort order" error={errors.sort_order}>{(a) => <Input {...a} inputMode="numeric" maxLength={6} value={v.sort} onChange={(e) => setV((s) => ({ ...s, sort: e.target.value }))} />}</Field>
        <div className="flex flex-wrap items-end gap-4 pb-2">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={availability} onCheckedChange={(x) => setAvailability(x === true)} />Available</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={show} onCheckedChange={(x) => setShow(x === true)} />Show</label>
        </div>
      </div>
    </FormDialog>
  );
}
