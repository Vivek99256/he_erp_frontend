'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { Loading, TableCard, THEAD, th } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  addRemark, addResultBook, addResultSetting, addResultTemplate, addWorkingDays, deleteRemark, deleteResultBook, deleteResultSetting, deleteResultTemplate, deleteWorkingDays,
  fetchAttendance, fetchBookImage, fetchRemarks, fetchResultBooks, fetchResultSettings, fetchResultTemplates, fetchSettingImage, fetchSetupLookups, fetchTemplateTags, fetchWorkingDays,
  saveAttendance, updateRemark, updateResultBook, updateResultSetting, updateResultTemplate, updateWorkingDays,
  type ImageInput, type ResultBook, type ResultRemark, type ResultSetting, type ResultTemplate, type WorkingDay,
} from '@/services/exam-setup';
import { toast } from '@/stores/toast-store';
import { ALL, CheckList, FormDialog, Header, RowActions, run, SCOPE_CHOOSE, useExamScope, useHeaderTerm } from './common';

const SETUP_KEYS = ['setup-settings', 'setup-remarks', 'setup-books', 'setup-days', 'setup-attendance', 'setup-templates'];

/** Terms, grades, classes and divisions of the chosen institute and academic year. */
function useSetupLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'setup-lookups'], queryFn: fetchSetupLookups, enabled: ready });
  return { ready, ...q, terms: q.data?.terms ?? [], grades: q.data?.grades ?? [], standards: q.data?.standards ?? [], divisions: q.data?.divisions ?? [] };
}

const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The image could not be read'));
  r.readAsDataURL(file);
});
const toImage = async (files: File[]): Promise<ImageInput | null> => (files[0] ? { name: files[0].name, content: await readBase64(files[0]) } : null);

/** One picture to attach; an existing picture is kept unless a file is chosen. */
function ImagePick({ label, files, onChange, has, helper }: { label: string; files: File[]; onChange: (f: File[]) => void; has?: boolean; helper?: string }) {
  return (
    <Field label={label} helper={has && files.length === 0 ? 'A picture is already saved. Choose a file only to replace it.' : helper}>
      {(a) => <FileUpload id={a.id} files={files} onFilesChange={onChange} accept="image/png,image/jpeg" maxSizeMB={1} onError={(m) => toast.error('Not added', m)} />}
    </Field>
  );
}

/** Shows a stored picture on demand; it is read through the signed-in API, never a public link. */
function PictureDialog({ title, load, onClose }: { title: string; load: (() => Promise<{ mime: string; content: string }>) | null; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'setup-picture', title, !!load], queryFn: () => load!(), enabled: !!load, retry: false, staleTime: 0 });
  return (
    <Dialog open={!!load} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} size="sm">
        {q.isLoading ? <Loading /> : q.error ? <Alert variant="warning" title="Picture not available">{(q.error as Error).message}</Alert> : q.data ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`data:${q.data.mime};base64,${q.data.content}`} alt={title} className="mx-auto max-h-64 rounded-control border border-border bg-surface object-contain p-2" />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const yesNo = (v: boolean) => <StatusBadge status={v ? 'Yes' : 'No'} />;

// ───────────────────────────── Result Master (menu 60) ─────────────────────────────

const blankSetting = { term_id: '', standard_ids: [] as number[], result_date: '', reopen_date: '', vacation_start_date: '', vacation_end_date: '', result_remark: 'grade_master', optional_subject_display: true, remove_fail_per: true };

export function ResultMasterScreen() {
  const qc = useQueryClient();
  const lk = useSetupLookups();
  const list = useQuery({ queryKey: ['live', 'setup-settings'], queryFn: fetchResultSettings, enabled: lk.ready });
  const [term, setTerm] = React.useState(ALL);
  const [editing, setEditing] = React.useState<ResultSetting | 'new' | null>(null);
  const [form, setForm] = React.useState(blankSetting);
  const [pics, setPics] = React.useState<{ teacher: File[]; principal: File[]; director: File[] }>({ teacher: [], principal: [], director: [] });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ResultSetting | null>(null);
  const [viewing, setViewing] = React.useState<{ title: string; load: () => Promise<{ mime: string; content: string }> } | null>(null);
  const rows = (list.data ?? []).filter((r) => term === ALL || String(r.term_id) === term);
  const set = <K extends keyof typeof blankSetting>(k: K) => (v: (typeof blankSetting)[K]) => setForm((s) => ({ ...s, [k]: v }));

  const open = (r: ResultSetting | 'new') => {
    setEditing(r);
    setPics({ teacher: [], principal: [], director: [] });
    setForm(r === 'new' ? blankSetting : {
      term_id: String(r.term_id), standard_ids: [r.standard_id], result_date: r.result_date, reopen_date: r.reopen_date, vacation_start_date: r.vacation_start_date,
      vacation_end_date: r.vacation_end_date, result_remark: r.result_remark, optional_subject_display: r.optional_subject_display, remove_fail_per: r.remove_fail_per,
    });
  };
  const isNew = editing === 'new';
  const cur = editing && editing !== 'new' ? editing : null;

  return (
    <div className="space-y-4">
      <Header note="Result date, vacation dates, signatures and report card options for each class and term." label="Add result setting" onAdd={() => open('new')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Term">{(a) => <Select {...a} value={term} onValueChange={setTerm} options={[{ value: ALL, label: 'All terms' }, ...lk.terms.map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No result settings" emptyText="Add the result date and signatures for a class and term.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] text-left text-sm tabular">
            <thead className={THEAD}><tr>
              <th className={th}>Class</th><th className={th}>Term</th><th className={th}>Result date</th><th className={th}>School reopens</th><th className={th}>Vacation</th>
              <th className={th}>Result remark</th><th className={th}>Optional subjects shown</th><th className={th}>Fail % removed</th><th className={th}>Signatures</th><th className={`${th} text-right`}>Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.standard ?? '-'}</span>{r.grade && <span className="block text-support text-text-secondary">{r.grade}</span>}</td>
                  <td className="px-4 py-2.5">{r.term ?? `Term ${r.term_id}`}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.result_date)}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.reopen_date)}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.vacation_start_date)} to {fmtDate(r.vacation_end_date)}</td>
                  <td className="px-4 py-2.5">{r.result_remark === 'individual' ? 'Student wise' : 'Grade master'}</td>
                  <td className="px-4 py-2.5">{yesNo(r.optional_subject_display)}</td>
                  <td className="px-4 py-2.5">{yesNo(r.remove_fail_per)}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {([['teacher', 'Teacher', r.has_teacher_sign], ['principal', 'Principal', r.has_principal_sign], ['director', 'Director', r.has_director_sign]] as const).map(([k, name, has]) => has ? (
                        <Button key={k} size="sm" variant="outline" aria-label={`View ${name.toLowerCase()} signature`} onClick={() => setViewing({ title: `${name} signature - ${r.standard}`, load: () => fetchSettingImage(r.id, k) })}><Eye className="size-3.5" />{name}</Button>
                      ) : null)}
                      {!r.has_teacher_sign && !r.has_principal_sign && !r.has_director_sign && <span className="text-text-secondary">None added</span>}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="result setting" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog
        open={!!editing} size="lg" title={isNew ? 'Add result setting' : `Edit result setting - ${cur?.standard ?? ''}`} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          try {
            const body = {
              result_date: form.result_date, reopen_date: form.reopen_date, vacation_start_date: form.vacation_start_date, vacation_end_date: form.vacation_end_date,
              result_remark: form.result_remark, optional_subject_display: form.optional_subject_display, remove_fail_per: form.remove_fail_per,
              teacher_sign: await toImage(pics.teacher), principal_sign: await toImage(pics.principal), director_sign: await toImage(pics.director),
            };
            const ok = isNew
              ? await run(() => addResultSetting({ ...body, term_id: Number(form.term_id), standard_ids: form.standard_ids }), qc, SETUP_KEYS, 'Saved')
              : await run(() => updateResultSetting(cur!.id, body), qc, SETUP_KEYS, 'Saved');
            if (ok) setEditing(null);
          } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
        }}
      >
        {isNew ? (
          <>
            <Field label="Term" required>{(a) => <Select {...a} value={form.term_id || undefined} placeholder="Choose a term" onValueChange={set('term_id')} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
            <CheckList label="Classes" items={lk.standards} selected={form.standard_ids} onChange={set('standard_ids')} />
          </>
        ) : <p className="text-sm text-text-secondary">{cur?.standard} - {cur?.term ?? `Term ${cur?.term_id}`}. The class and term cannot change; delete the setting and add it again for another one.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Result date" required>{(a) => <DatePicker id={a.id} value={form.result_date} onValueChange={set('result_date')} />}</Field>
          <Field label="School reopen date" required>{(a) => <DatePicker id={a.id} value={form.reopen_date} onValueChange={set('reopen_date')} />}</Field>
          <Field label="Vacation start date" required>{(a) => <DatePicker id={a.id} value={form.vacation_start_date} onValueChange={set('vacation_start_date')} />}</Field>
          <Field label="Vacation end date" required>{(a) => <DatePicker id={a.id} value={form.vacation_end_date} min={form.vacation_start_date || undefined} onValueChange={set('vacation_end_date')} />}</Field>
        </div>
        <Field label="Result remark comes from">{(a) => <Select {...a} value={form.result_remark} onValueChange={set('result_remark')} options={[{ value: 'grade_master', label: 'Grade master' }, { value: 'individual', label: 'Individual student wise' }]} />}</Field>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.remove_fail_per} onCheckedChange={(v) => set('remove_fail_per')(v === true)} />Remove fail percentage</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.optional_subject_display} onCheckedChange={(v) => set('optional_subject_display')(v === true)} />Show optional subjects in mark sheet</label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <ImagePick label="Class teacher signature" files={pics.teacher} onChange={(f) => setPics((p) => ({ ...p, teacher: f }))} has={cur?.has_teacher_sign} />
          <ImagePick label="Principal signature" files={pics.principal} onChange={(f) => setPics((p) => ({ ...p, principal: f }))} has={cur?.has_principal_sign} />
          <ImagePick label="Director signature" files={pics.director} onChange={(f) => setPics((p) => ({ ...p, director: f }))} has={cur?.has_director_sign} />
        </div>
        <p className="text-support text-text-secondary">Pictures must be JPG or PNG, up to 1 MB each.</p>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="result setting" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteResultSetting(removing.id), qc, SETUP_KEYS, 'Deleted'); }} />
      <PictureDialog title={viewing?.title ?? ''} load={viewing?.load ?? null} onClose={() => setViewing(null)} />
    </div>
  );
}

// ───────────────────────────── Result Remark Master (menu 61) ─────────────────────────────

export function ResultRemarkScreen() {
  const qc = useQueryClient();
  const lk = useSetupLookups();
  const [term, setTerm] = React.useState(ALL);
  const list = useQuery({ queryKey: ['live', 'setup-remarks', term], queryFn: () => fetchRemarks({ term_id: term === ALL ? 0 : term }), enabled: lk.ready });
  const [editing, setEditing] = React.useState<ResultRemark | 'new' | null>(null);
  const [form, setForm] = React.useState({ term_id: '', title: '', sort_order: '', active: true });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ResultRemark | null>(null);
  const rows = list.data ?? [];
  const open = (r: ResultRemark | 'new') => {
    setEditing(r);
    setForm(r === 'new' ? { term_id: term === ALL ? '' : term, title: '', sort_order: '', active: true } : { term_id: String(r.term_id), title: r.title, sort_order: String(r.sort_order), active: r.active });
  };

  return (
    <div className="space-y-4">
      <Header note="Remarks a class teacher can choose for a student on the report card, kept for each term." label="Add remark" onAdd={() => open('new')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Term">{(a) => <Select {...a} value={term} onValueChange={setTerm} options={[{ value: ALL, label: 'All terms' }, ...lk.terms.map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No remarks" emptyText="Add remarks such as Excellent or Needs improvement for a term.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Remark</th><th className={th}>Term</th><th className={`${th} text-right`}>Order</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5 font-medium text-navy">{r.title}</td>
                  <td className="px-4 py-2.5">{r.term ?? `Term ${r.term_id}`}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.sort_order)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={r.active ? 'Active' : 'Inactive'} /></td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="remark" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? 'Add remark' : 'Edit remark'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const body = { term_id: Number(form.term_id), title: form.title.trim(), sort_order: form.sort_order === '' ? ('' as const) : Number(form.sort_order), active: form.active };
          const ok = editing === 'new' ? await run(() => addRemark(body), qc, SETUP_KEYS, 'Saved') : await run(() => updateRemark((editing as ResultRemark).id, body), qc, SETUP_KEYS, 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <Field label="Term" required>{(a) => <Select {...a} value={form.term_id || undefined} placeholder="Choose a term" onValueChange={(v) => setForm((s) => ({ ...s, term_id: v }))} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
        <Field label="Remark" required>{(a) => <Input {...a} required maxLength={255} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} placeholder="Excellent performance" />}</Field>
        <Field label="Order" helper="Remarks are listed in this order">{(a) => <Input {...a} type="number" min={0} max={9999} value={form.sort_order} onChange={(e) => setForm((s) => ({ ...s, sort_order: e.target.value }))} />}</Field>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.active} onCheckedChange={(v) => setForm((s) => ({ ...s, active: v === true }))} />Active (teachers can choose it)</label>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="remark" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteRemark(removing.id), qc, SETUP_KEYS, 'Deleted'); }} />
    </div>
  );
}

// ───────────────────────────── Result Book Master (menu 62) ─────────────────────────────

const blankBook = { line1: '', line2: '', line3: '', line4: '', active: true, standard_ids: [] as number[] };

export function ResultBookScreen() {
  const qc = useQueryClient();
  const lk = useSetupLookups();
  const list = useQuery({ queryKey: ['live', 'setup-books'], queryFn: fetchResultBooks, enabled: lk.ready });
  const [editing, setEditing] = React.useState<ResultBook | 'new' | null>(null);
  const [form, setForm] = React.useState(blankBook);
  const [logos, setLogos] = React.useState<{ left: File[]; right: File[] }>({ left: [], right: [] });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ResultBook | null>(null);
  const [viewing, setViewing] = React.useState<{ title: string; load: () => Promise<{ mime: string; content: string }> } | null>(null);
  const rows = list.data ?? [];
  const cur = editing && editing !== 'new' ? editing : null;
  const open = (b: ResultBook | 'new') => {
    setEditing(b); setLogos({ left: [], right: [] });
    setForm(b === 'new' ? blankBook : { line1: b.line1, line2: b.line2, line3: b.line3, line4: b.line4, active: b.active, standard_ids: b.standards.map((s) => s.id) });
  };
  const line = (k: 'line1' | 'line2' | 'line3' | 'line4') => (e: React.ChangeEvent<HTMLInputElement>) => setForm((s) => ({ ...s, [k]: e.target.value }));

  return (
    <div className="space-y-4">
      <Header note="The school or trust name and logos printed at the top of the result book, chosen by class." label="Add result book header" onAdd={() => open('new')} />
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No result book headers" emptyText="Add the name lines and logos, then choose the classes they apply to.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Header</th><th className={th}>Classes</th><th className={th}>Logos</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((b) => (
                <tr key={b.id} className="align-top hover:bg-background/60">
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{b.line1}</span>{[b.line2, b.line3, b.line4].filter(Boolean).map((l, i) => <span key={i} className="block text-support text-text-secondary">{l}</span>)}</td>
                  <td className="px-4 py-2.5"><div className="flex max-w-sm flex-wrap gap-1">{b.standards.length === 0 ? <span className="text-text-secondary">None</span> : b.standards.map((s) => <Badge key={s.id} variant="neutral">{s.name}</Badge>)}</div></td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {b.has_left_logo && <Button size="sm" variant="outline" aria-label="View left logo" onClick={() => setViewing({ title: 'Left logo', load: () => fetchBookImage(b.id, 'left') })}><Eye className="size-3.5" />Left</Button>}
                      {b.has_right_logo && <Button size="sm" variant="outline" aria-label="View right logo" onClick={() => setViewing({ title: 'Right logo', load: () => fetchBookImage(b.id, 'right') })}><Eye className="size-3.5" />Right</Button>}
                      {!b.has_left_logo && !b.has_right_logo && <span className="text-text-secondary">None added</span>}
                    </div>
                  </td>
                  <td className="px-4 py-2.5"><StatusBadge status={b.active ? 'Active' : 'Inactive'} /></td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="result book header" onEdit={() => open(b)} onDelete={() => setRemoving(b)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} size="lg" title={editing === 'new' ? 'Add result book header' : 'Edit result book header'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          try {
            const body = { ...form, line1: form.line1.trim(), left_logo: await toImage(logos.left), right_logo: await toImage(logos.right) };
            const ok = editing === 'new' ? await run(() => addResultBook(body), qc, SETUP_KEYS, 'Saved') : await run(() => updateResultBook(cur!.id, body), qc, SETUP_KEYS, 'Saved');
            if (ok) setEditing(null);
          } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
        }}
      >
        <Field label="School or trust name" required>{(a) => <Input {...a} required maxLength={500} value={form.line1} onChange={line('line1')} />}</Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Line 2">{(a) => <Input {...a} maxLength={500} value={form.line2} onChange={line('line2')} />}</Field>
          <Field label="Line 3">{(a) => <Input {...a} maxLength={500} value={form.line3} onChange={line('line3')} />}</Field>
          <Field label="Line 4">{(a) => <Input {...a} maxLength={500} value={form.line4} onChange={line('line4')} />}</Field>
        </div>
        <CheckList label="Classes" items={lk.standards} selected={form.standard_ids} onChange={(standard_ids) => setForm((s) => ({ ...s, standard_ids }))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <ImagePick label="Left logo" files={logos.left} onChange={(f) => setLogos((l) => ({ ...l, left: f }))} has={cur?.has_left_logo} />
          <ImagePick label="Right logo" files={logos.right} onChange={(f) => setLogos((l) => ({ ...l, right: f }))} has={cur?.has_right_logo} />
        </div>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.active} onCheckedChange={(v) => setForm((s) => ({ ...s, active: v === true }))} />Active</label>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="result book header" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteResultBook(removing.id), qc, SETUP_KEYS, 'Deleted'); }} />
      <PictureDialog title={viewing?.title ?? ''} load={viewing?.load ?? null} onClose={() => setViewing(null)} />
    </div>
  );
}

// ───────────────────────────── Working Day Master (menu 64) ─────────────────────────────

export function WorkingDayScreen() {
  const qc = useQueryClient();
  const lk = useSetupLookups();
  const [term, setTerm] = React.useState(ALL);
  const list = useQuery({ queryKey: ['live', 'setup-days', term], queryFn: () => fetchWorkingDays({ term_id: term === ALL ? 0 : term }), enabled: lk.ready });
  const [editing, setEditing] = React.useState<WorkingDay | 'new' | null>(null);
  const [form, setForm] = React.useState({ term_id: '', standard_ids: [] as number[], total: '' });
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<WorkingDay | null>(null);
  const rows = list.data ?? [];
  const cur = editing && editing !== 'new' ? editing : null;
  const open = (r: WorkingDay | 'new') => {
    setEditing(r);
    setForm(r === 'new' ? { term_id: term === ALL ? '' : term, standard_ids: [], total: '' } : { term_id: String(r.term_id), standard_ids: [r.standard_id], total: String(r.total_working_day) });
  };

  return (
    <div className="space-y-4">
      <Header note="Total school days in a term for each class. Student attendance is worked out against these days." label="Add working days" onAdd={() => open('new')} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Term">{(a) => <Select {...a} value={term} onValueChange={setTerm} options={[{ value: ALL, label: 'All terms' }, ...lk.terms.map((t) => ({ value: String(t.id), label: t.name }))]} />}</Field>
      </div>
      <TableCard loading={!lk.ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No working days" emptyText="Add the total working days for a class and term.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Class</th><th className={th}>Term</th><th className={`${th} text-right`}>Working days</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5"><span className="font-medium text-navy">{r.standard ?? '-'}</span>{r.grade && <span className="block text-support text-text-secondary">{r.grade}</span>}</td>
                  <td className="px-4 py-2.5">{r.term ?? `Term ${r.term_id}`}</td>
                  <td className="px-4 py-2.5 text-right">{fmtInt(r.total_working_day)}</td>
                  <td className="px-4 py-2.5 text-right"><RowActions noun="working days" onEdit={() => open(r)} onDelete={() => setRemoving(r)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} size={editing === 'new' ? 'md' : 'sm'} title={editing === 'new' ? 'Add working days' : `Edit working days - ${cur?.standard ?? ''}`} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const total = form.total === '' ? ('' as const) : Number(form.total);
          const ok = editing === 'new'
            ? await run(() => addWorkingDays({ term_id: Number(form.term_id), standard_ids: form.standard_ids, total_working_day: total }), qc, SETUP_KEYS, 'Saved')
            : await run(() => updateWorkingDays(cur!.id, total), qc, SETUP_KEYS, 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        {editing === 'new' ? (
          <>
            <Field label="Term" required>{(a) => <Select {...a} value={form.term_id || undefined} placeholder="Choose a term" onValueChange={(v) => setForm((s) => ({ ...s, term_id: v }))} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
            <CheckList label="Classes" items={lk.standards} selected={form.standard_ids} onChange={(standard_ids) => setForm((s) => ({ ...s, standard_ids }))} />
          </>
        ) : <p className="text-sm text-text-secondary">{cur?.standard} - {cur?.term ?? `Term ${cur?.term_id}`}</p>}
        <Field label="Total working days" required>{(a) => <Input {...a} required type="number" min={1} max={366} value={form.total} onChange={(e) => setForm((s) => ({ ...s, total: e.target.value }))} />}</Field>
      </FormDialog>
      <ConfirmDelete open={!!removing} noun="working days" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteWorkingDays(removing.id), qc, SETUP_KEYS, 'Deleted'); }} />
    </div>
  );
}

// ───────────────────────────── Student Attendance Master (menu 65) ─────────────────────────────

type Entry = { attendance: string; remark_id: string; teacher_remark: string };

export function StudentAttendanceScreen() {
  const qc = useQueryClient();
  const lk = useSetupLookups();
  const [term, setTerm] = useHeaderTerm();
  const { scope, setScope } = useExamScope();
  const std = scope.standardId;
  const div = scope.divisionId || ALL;
  const [applied, setApplied] = React.useState<null | { term_id: string; standard_id: string; division_id: string }>(null);
  const [entries, setEntries] = React.useState<Record<number, Entry>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setApplied(null); }, [term, std, div]);

  const q = useQuery({
    queryKey: ['live', 'setup-attendance', applied],
    queryFn: () => fetchAttendance({ term_id: applied!.term_id, standard_id: applied!.standard_id, division_id: applied!.division_id === ALL ? 0 : applied!.division_id }),
    enabled: !!applied, staleTime: 0, retry: false,
  });
  const sheet = q.data;
  React.useEffect(() => {
    if (!sheet) return;
    setEntries(Object.fromEntries(sheet.students.map((s) => [s.id, { attendance: s.attendance === null ? '' : String(s.attendance), remark_id: s.remark_id ? String(s.remark_id) : '0', teacher_remark: s.teacher_remark }])));
  }, [sheet]);

  const days = sheet?.total_working_day ?? 0;
  const pct = (v: string) => (v === '' || !days ? '-' : `${((Number(v) * 100) / days).toFixed(2)}%`);
  const bad = (v: string) => v !== '' && (!/^\d+$/.test(v) || Number(v) > days);
  const anyBad = !!sheet && sheet.students.some((s) => bad(entries[s.id]?.attendance ?? ''));
  const set = (id: number, patch: Partial<Entry>) => setEntries((e) => ({ ...e, [id]: { ...e[id], ...patch } }));

  const save = async () => {
    if (!sheet || !applied) return;
    setSaving(true);
    const ok = await run(() => saveAttendance({
      term_id: Number(applied.term_id), standard_id: Number(applied.standard_id),
      rows: sheet.students.map((s) => ({ student_id: s.id, attendance: entries[s.id]?.attendance === '' ? '' : Number(entries[s.id]?.attendance), remark_id: Number(entries[s.id]?.remark_id ?? 0), teacher_remark: (entries[s.id]?.teacher_remark ?? '').trim() })),
    }), qc, ['setup-attendance'], 'Saved');
    setSaving(false);
    void ok;
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Enter days present and the class teacher remark for each student, for one term. Days are counted against the working days set for the class.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Term" required>{(a) => <Select {...a} value={term || undefined} placeholder="Choose" onValueChange={setTerm} options={lk.terms.map((t) => ({ value: String(t.id), label: t.name }))} />}</Field>
        <AcademicScopeSelects value={scope} onChange={setScope} allLabels={SCOPE_CHOOSE} required={{ standard: true }} />
        <div className="flex items-end"><Button type="button" disabled={!term || !std} onClick={() => setApplied({ term_id: term, standard_id: std, division_id: div })}>Show students</Button></div>
      </div>
      {!applied ? <Card><EmptyState title="Choose a term and semester" description="Then press Show students to enter attendance and remarks." /></Card> : q.isLoading ? <Card><Loading /></Card> : q.error ? (
        (q.error as LiveError).status === 422
          ? <Alert variant="warning" title="Set this up first">{(q.error as Error).message}</Alert>
          : <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
      ) : !sheet || sheet.students.length === 0 ? <Card><EmptyState title="No students" description="No students are enrolled in this class and division for the academic year." /></Card> : (
        <>
          <Alert variant="info" title={`${fmtInt(days)} working days in this term`}>Leave a student blank to remove their saved record. Days present cannot be more than {fmtInt(days)}.</Alert>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[52rem] text-left text-sm tabular">
                <thead className={THEAD}><tr><th className={th}>Roll</th><th className={th}>Student</th><th className={th}>Division</th><th className={`${th} w-32`}>Days present</th><th className={`${th} text-right`}>Attendance</th><th className={`${th} w-56`}>Remark</th><th className={th}>Teacher remark</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {sheet.students.map((s) => {
                    const e = entries[s.id] ?? { attendance: '', remark_id: '0', teacher_remark: '' };
                    return (
                      <tr key={s.id} className="hover:bg-background/60">
                        <td className="px-4 py-2">{s.roll_no ?? '-'}</td>
                        <td className="px-4 py-2"><span className="font-medium text-navy">{s.name}</span><span className="block text-support text-text-secondary">{s.enrollment_no ?? ''}</span></td>
                        <td className="px-4 py-2">{s.division ?? '-'}</td>
                        <td className="px-4 py-2"><Input type="number" min={0} max={days} aria-label={`Days present for ${s.name}`} aria-invalid={bad(e.attendance) || undefined} value={e.attendance} onChange={(ev) => set(s.id, { attendance: ev.target.value })} /></td>
                        <td className="px-4 py-2 text-right">{pct(e.attendance)}</td>
                        <td className="px-4 py-2"><Select aria-label={`Remark for ${s.name}`} value={e.remark_id} onValueChange={(v) => set(s.id, { remark_id: v })} options={[{ value: '0', label: 'No remark' }, ...sheet.remarks.map((r) => ({ value: String(r.id), label: r.title }))]} /></td>
                        <td className="px-4 py-2"><Input aria-label={`Teacher remark for ${s.name}`} maxLength={255} value={e.teacher_remark} onChange={(ev) => set(s.id, { teacher_remark: ev.target.value })} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex items-center justify-end gap-3">
            {anyBad && <span className="text-support text-danger-fg">Fix the days present marked in red.</span>}
            <Button type="button" loading={saving} disabled={anyBad} onClick={save}>Save attendance</Button>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Result Template (menu 395) ─────────────────────────────

const blankTemplate = { module_name: '', title: '', html_content: '', active: true };

export function ResultTemplateScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'setup-templates'], queryFn: fetchResultTemplates, enabled: ready });
  const tags = useQuery({ queryKey: ['live', 'setup-template-tags'], queryFn: fetchTemplateTags, enabled: ready });
  const [editing, setEditing] = React.useState<ResultTemplate | 'new' | null>(null);
  const [form, setForm] = React.useState(blankTemplate);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<ResultTemplate | null>(null);
  const [preview, setPreview] = React.useState<ResultTemplate | null>(null);
  const [showTags, setShowTags] = React.useState(false);
  const rows = list.data ?? [];
  const open = (t: ResultTemplate | 'new') => { setEditing(t); setForm(t === 'new' ? blankTemplate : { module_name: t.module_name, title: t.title, html_content: t.html_content, active: t.active }); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Report card and mark sheet layouts. Write the page as HTML and place tags such as {'<<student_name_value>>'} where a value should appear.</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setShowTags(true)}>View tags</Button>
          <Button type="button" onClick={() => open('new')}><Plus className="size-3.5" />Add template</Button>
        </div>
      </div>
      <TableCard loading={!ready || list.isLoading} error={list.error as Error | null} onRetry={() => list.refetch()} empty={rows.length === 0} emptyTitle="No templates" emptyText="Add a template for the report card or mark sheet.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm tabular">
            <thead className={THEAD}><tr><th className={th}>Module</th><th className={th}>Title</th><th className={th}>Created by</th><th className={th}>Created</th><th className={th}>Status</th><th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((t) => (
                <tr key={t.id} className="hover:bg-background/60">
                  <td className="px-4 py-2.5">{t.module_name}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{t.title}</td>
                  <td className="px-4 py-2.5">{t.created_by ?? '-'}</td>
                  <td className="px-4 py-2.5">{fmtDate(t.created_at)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={t.active ? 'Active' : 'Inactive'} /></td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label="Preview template" onClick={() => setPreview(t)}><Eye className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Edit template" onClick={() => open(t)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete template" onClick={() => setRemoving(t)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>

      <FormDialog
        open={!!editing} size="lg" title={editing === 'new' ? 'Add template' : 'Edit template'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const body = { ...form, module_name: form.module_name.trim(), title: form.title.trim() };
          const ok = editing === 'new' ? await run(() => addResultTemplate(body), qc, SETUP_KEYS, 'Saved') : await run(() => updateResultTemplate((editing as ResultTemplate).id, body), qc, SETUP_KEYS, 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Module name" required helper="For example Report card or Grand mark sheet">{(a) => <Input {...a} required maxLength={255} value={form.module_name} onChange={(e) => setForm((s) => ({ ...s, module_name: e.target.value }))} />}</Field>
          <Field label="Title" required>{(a) => <Input {...a} required maxLength={255} value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />}</Field>
        </div>
        <Field label="Template (HTML)" required helper="Scripts and event handlers are removed when the template is saved.">{(a) => <Textarea {...a} required rows={14} className="w-full rounded-control border border-border bg-surface px-3 py-2 font-mono text-[0.8125rem] text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" value={form.html_content} onChange={(e) => setForm((s) => ({ ...s, html_content: e.target.value }))} />}</Field>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.active} onCheckedChange={(v) => setForm((s) => ({ ...s, active: v === true }))} />Active</label>
      </FormDialog>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent title={preview ? `Preview - ${preview.title}` : 'Preview'} description="Tags are shown as written; they are replaced with real values when a result is printed." size="lg">
          {/* sandbox with no permissions: the template can show content but cannot run anything */}
          <iframe title="Template preview" sandbox="" srcDoc={preview?.html_content ?? ''} className="h-[28rem] w-full rounded-control border border-border bg-white" />
        </DialogContent>
      </Dialog>

      <Dialog open={showTags} onOpenChange={(o) => !o && setShowTags(false)}>
        <DialogContent title="Template tags" description="Type a tag exactly as shown, including the double angle brackets." size="lg">
          {tags.isLoading ? <Loading /> : tags.error ? <ErrorState description={(tags.error as Error).message} onRetry={() => tags.refetch()} /> : (
            <div className="max-h-[26rem] space-y-4 overflow-y-auto pr-1">
              {(tags.data ?? []).map((g) => (
                <section key={g.group}>
                  <h4 className="mb-1.5 text-sm font-semibold text-navy">{g.group}</h4>
                  <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                    {g.tags.map((t) => <li key={t.tag} className="text-sm"><code className="rounded-control bg-background px-1.5 py-0.5 text-[0.8125rem]">{t.tag}</code><span className="ml-2 text-text-secondary">{t.description}</span></li>)}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDelete open={!!removing} noun="template" onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => deleteResultTemplate(removing.id), qc, SETUP_KEYS, 'Deleted'); }} />
    </div>
  );
}
