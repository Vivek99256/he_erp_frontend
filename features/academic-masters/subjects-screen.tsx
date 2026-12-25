'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { deleteSubject, fetchSubjects, saveSubject, type SubjectRow } from '@/services/academic-masters';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useDebounced } from '@/features/office/common';
import { SCOPE_ALL, SCOPE_PICK, useHeaderScope } from './common';

/** Create Subject: the subjects each semester of the header's term teaches. */
export function SubjectsScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, term_id } = useLive();
  const lk = useAcademicLookups();
  const [scope, setScope] = useHeaderScope();
  const [search, setSearch] = React.useState('');
  const q = useDebounced(search);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<SubjectRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<SubjectRow | null>(null);
  const standards = lk.data?.standards ?? [];
  const inSection = scope.gradeId ? standards.filter((s) => String(s.grade_id) === scope.gradeId).map((s) => s.id) : null;
  const std = scope.standardId ? Number(scope.standardId) : undefined;
  React.useEffect(() => { setPage(1); }, [scope.gradeId, scope.standardId, q, institute_id, term_id]);
  const list = useQuery({
    queryKey: ['live', 'am-subjects', institute_id, term_id, std ?? 0, q, page, size],
    queryFn: () => fetchSubjects({ standard_id: std, q: q || undefined, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'am-subjects'] }); qc.invalidateQueries({ queryKey: ['live', 'am-subject-map'] }); qc.invalidateQueries({ queryKey: ['live', 'lookups', 'academics'] }); };
  if (!ready || lk.isLoading || (list.isLoading && !list.data)) return <Loading />;
  if (list.error || !list.data || !lk.data) return <ErrorState description={((list.error ?? lk.error) as Error)?.message ?? 'Could not load'} onRetry={() => { list.refetch(); lk.refetch(); }} />;
  // a section choice narrows the table to that section's semesters
  const rows = list.data.data.filter((r) => !inSection || inSection.includes(r.standard_id));
  const meta = list.data.meta;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} allLabels={SCOPE_ALL} />
          <div className="w-64 max-w-full"><SearchInput aria-label="Search subjects" placeholder="Search by name or code" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add subject</Button>
      </div>
      {rows.length === 0 ? <Card><EmptyState title={q || std ? 'Nothing matches' : 'No subjects yet'} description={q || std ? 'Try a different semester or search.' : 'Add the subjects this term teaches.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[44rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Semester</th><th className={TH}>Subject</th><th className={TH}>Code</th><th className={TH}>Short name</th><th className={TH}>Type</th><th className={`${TH} text-right`}>Mapped</th><th className={`${TH} w-24 text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{r.standard}</td>
                    <td className={`${TD} font-medium`}>{r.subject_name}</td>
                    <td className={TD}>{r.subject_code || '-'}</td>
                    <td className={TD}>{r.short_name || '-'}</td>
                    <td className={TD}>{r.major ? <Badge variant="info">Major</Badge> : <Badge variant="neutral">Minor</Badge>}</td>
                    <td className={`${TD} text-right`}>{r.mapped}</td>
                    <td className={`${TD} text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit ${r.subject_name}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${r.subject_name}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={meta.last_page} pageSize={size} total={meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}
      {editing && <SubjectDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="subject" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteSubject(removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function SubjectDialog({ row, onClose, onSaved }: { row: SubjectRow | null; onClose: () => void; onSaved: () => void }) {
  const lk = useAcademicLookups();
  const standards = lk.data?.standards ?? [];
  const [scope, setScope] = React.useState(() => ({ gradeId: String(standards.find((s) => s.id === row?.standard_id)?.grade_id ?? ''), standardId: row ? String(row.standard_id) : '', divisionId: '' }));
  const [v, setV] = React.useState({ subject_name: row?.subject_name ?? '', subject_code: row?.subject_code ?? '', short_name: row?.short_name ?? '', major: row?.major ?? true });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!scope.standardId) bad.standard_id = 'Choose the semester.';
    if (!v.subject_name.trim()) bad.subject_name = 'Subject name is required.';
    if (!v.subject_code.trim()) bad.subject_code = 'Subject code is required.';
    if (!v.short_name.trim()) bad.short_name = 'Short name is required.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveSubject(row?.id ?? null, { standard_id: Number(scope.standardId), subject_name: v.subject_name.trim(), subject_code: v.subject_code.trim(), short_name: v.short_name.trim(), major: v.major })).message);
      onSaved();
    } catch (err) {
      if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title={row ? 'Edit subject' : 'Add subject'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={scope} onChange={setScope} showDivision={false} required={{ standard: true }} allLabels={SCOPE_PICK} requireSemesterOption />
        {errors.standard_id && <p className="text-support text-danger-fg sm:col-span-2" role="alert">{errors.standard_id}</p>}
        <div className="sm:col-span-2"><Field label="Subject name" required error={errors.subject_name}>{(a) => <Input {...a} maxLength={255} value={v.subject_name} onChange={(e) => setV((s) => ({ ...s, subject_name: e.target.value }))} />}</Field></div>
        <Field label="Subject code" required error={errors.subject_code}>{(a) => <Input {...a} maxLength={255} value={v.subject_code} onChange={(e) => setV((s) => ({ ...s, subject_code: e.target.value }))} />}</Field>
        <Field label="Short name" required error={errors.short_name}>{(a) => <Input {...a} maxLength={255} value={v.short_name} onChange={(e) => setV((s) => ({ ...s, short_name: e.target.value }))} />}</Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={v.major} onCheckedChange={(c) => setV((s) => ({ ...s, major: c === true }))} />Major subject</label>
      </div>
    </FormDialog>
  );
}
