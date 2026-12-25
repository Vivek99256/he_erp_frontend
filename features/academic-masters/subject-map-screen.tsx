'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteSubjectMap, fetchMappableSubjects, fetchSubjectMap, saveSubjectMap, type MapRow } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { IMG_TYPES, UploadField, uploadOf, useDebounced, type Pending } from '@/features/office/common';
import { SCOPE_ALL, SCOPE_PICK, useHeaderScope, useMasterLookups } from './common';

const Yes = ({ on }: { on: boolean }) => (on ? <span className="inline-flex items-center gap-1 text-success-fg"><Check className="size-3.5" aria-hidden />Yes</span> : <span className="text-text-secondary">No</span>);

/** Subject Semester Mapping: how each subject appears in a semester (display name, grading, electives, content). */
export function SubjectMapScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, term_id } = useLive();
  const lk = useAcademicLookups();
  const [scope, setScope] = useHeaderScope();
  const [search, setSearch] = React.useState('');
  const q = useDebounced(search);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<MapRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<MapRow | null>(null);
  const std = scope.standardId ? Number(scope.standardId) : undefined;
  const inSection = scope.gradeId ? (lk.data?.standards ?? []).filter((s) => String(s.grade_id) === scope.gradeId).map((s) => s.id) : null;
  React.useEffect(() => { setPage(1); }, [scope.gradeId, scope.standardId, q, institute_id, term_id]);
  const list = useQuery({
    queryKey: ['live', 'am-subject-map', institute_id, term_id, std ?? 0, q, page, size],
    queryFn: () => fetchSubjectMap({ standard_id: std, q: q || undefined, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'am-subject-map'] }); qc.invalidateQueries({ queryKey: ['live', 'am-subjects'] }); qc.invalidateQueries({ queryKey: ['live', 'lookups', 'academics'] }); };
  if (!ready || lk.isLoading || (list.isLoading && !list.data)) return <Loading />;
  if (list.error || !list.data || !lk.data) return <ErrorState description={((list.error ?? lk.error) as Error)?.message ?? 'Could not load'} onRetry={() => { list.refetch(); lk.refetch(); }} />;
  const rows = list.data.data.filter((r) => !inSection || inSection.includes(r.standard_id));
  const meta = list.data.meta;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_ALL} />
          <div className="w-64 max-w-full"><SearchInput aria-label="Search mapped subjects" placeholder="Search by name or code" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Map subject</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={q || std ? 'Nothing matches' : 'No subjects mapped yet'} description={q || std ? 'Try a different semester or search.' : 'Map the subjects each semester teaches.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[52rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Semester</th><th className={TH}>Subject</th><th className={TH}>Shown as</th><th className={TH}>Category</th><th className={TH}>Grades</th><th className={TH}>Elective</th><th className={TH}>Content</th><th className={`${TH} text-right`}>Order</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{r.standard}</td>
                    <td className={`${TD} font-medium`}>{r.subject_name}{r.subject_code ? <span className="ml-1 font-normal text-text-secondary">({r.subject_code})</span> : null}</td>
                    <td className={TD}>{r.display_name || '-'}</td>
                    <td className={TD}>{r.subject_category || '-'}</td>
                    <td className={TD}><Yes on={r.allow_grades} /></td>
                    <td className={TD}><Yes on={r.elective_subject} /></td>
                    <td className={TD}><Yes on={r.allow_content} /></td>
                    <td className={`${TD} text-right`}>{r.sort_order ?? '-'}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${r.subject_name}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Remove ${r.subject_name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <MapDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="subject mapping" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Removed', (await deleteSubjectMap(removing.id)).message); refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); }
      }} />
    </div>
  );
}

function MapDialog({ row, onClose, onSaved }: { row: MapRow | null; onClose: () => void; onSaved: () => void }) {
  const lk = useAcademicLookups();
  const cats = useMasterLookups();
  const standards = lk.data?.standards ?? [];
  const [scope, setScope] = React.useState(() => ({ gradeId: String(standards.find((s) => s.id === row?.standard_id)?.grade_id ?? ''), standardId: row ? String(row.standard_id) : '', divisionId: '' }));
  const [v, setV] = React.useState({
    subject_id: row ? String(row.subject_id) : '', display_name: row?.display_name ?? '', allow_grades: row?.allow_grades ?? true, elective_subject: row?.elective_subject ?? false,
    allow_content: row?.allow_content ?? false, subject_category: row?.subject_category ?? '', sort_order: row?.sort_order != null ? String(row.sort_order) : '',
  });
  const [image, setImage] = React.useState<Pending>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const subjects = useQuery({ queryKey: ['live', 'am-mappable', scope.standardId], queryFn: () => fetchMappableSubjects(Number(scope.standardId)), enabled: !!scope.standardId, staleTime: 0 });
  const subjectOptions = (subjects.data ?? []).map((s) => ({ value: String(s.id), label: s.code ? `${s.name} (${s.code})` : s.name }));
  const set = <K extends keyof typeof v>(k: K, x: (typeof v)[K]) => setV((s) => ({ ...s, [k]: x }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!scope.standardId) bad.standard_id = 'Choose the semester.';
    if (!v.subject_id) bad.subject_id = 'Choose the subject.';
    if (!v.display_name.trim()) bad.display_name = 'Display name is required.';
    if (image && image !== 'remove' && !image.content) bad.image = 'The image is still being read. Try again.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const body = {
        standard_id: Number(scope.standardId), subject_id: Number(v.subject_id), display_name: v.display_name.trim(), allow_grades: v.allow_grades, elective_subject: v.elective_subject,
        allow_content: v.allow_content, subject_category: v.subject_category, sort_order: v.sort_order.trim() === '' ? null : Number(v.sort_order), ...uploadOf(image, 'image' as 'file'),
      };
      toast.success('Saved', (await saveSubjectMap(row?.id ?? null, body)).message); onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Edit subject mapping' : 'Map subject to semester'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={scope} onChange={(n) => { setScope(n); if (n.standardId !== scope.standardId) set('subject_id', ''); }} showDivision={false} required={{ standard: true }} allLabels={SCOPE_PICK} requireSemesterOption />
        {errors.standard_id && <p className="text-support text-danger-fg sm:col-span-2" role="alert">{errors.standard_id}</p>}
        <Field label="Subject" required error={errors.subject_id} helper={scope.standardId && subjects.data && subjects.data.length === 0 ? 'This semester has no subjects. Add them in Create subject first.' : undefined}>
          {(a) => <Select {...a} value={v.subject_id} placeholder={scope.standardId ? 'Choose subject' : 'Choose semester first'} options={subjectOptions} onValueChange={(x) => { set('subject_id', x); if (!v.display_name.trim()) set('display_name', subjects.data?.find((s) => String(s.id) === x)?.name ?? ''); }} />}
        </Field>
        <Field label="Display name" required error={errors.display_name}>{(a) => <Input {...a} maxLength={255} value={v.display_name} onChange={(e) => set('display_name', e.target.value)} />}</Field>
        <Field label="Category" error={errors.subject_category}>{(a) => <Select {...a} value={v.subject_category || '__none'} options={[{ value: '__none', label: 'None' }, ...(cats.data?.categories ?? []).map((c) => ({ value: c, label: c }))]} onValueChange={(x) => set('subject_category', x === '__none' ? '' : x)} />}</Field>
        <Field label="Sort order" error={errors.sort_order} helper="Lower numbers come first.">{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={v.sort_order} onChange={(e) => set('sort_order', e.target.value.replace(/\D/g, ''))} />}</Field>
        <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.allow_grades} onCheckedChange={(c) => set('allow_grades', c === true)} />Allow grades</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.elective_subject} onCheckedChange={(c) => set('elective_subject', c === true)} />Elective subject</label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.allow_content} onCheckedChange={(c) => set('allow_content', c === true)} />Allow content</label>
        </div>
        <div className="sm:col-span-2">
          <UploadField label="Subject image" helper="JPG or PNG, up to 2 MB." types={IMG_TYPES} maxBytes={2 * 1048576} stored={!!row?.has_image} value={image} onChange={setImage} error={errors.image}
            onError={(m) => setErrors((s) => { const n = { ...s }; if (m) n.image = m; else delete n.image; return n; })} />
        </div>
      </div>
    </FormDialog>
  );
}
