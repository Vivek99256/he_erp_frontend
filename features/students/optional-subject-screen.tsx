'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, MinusCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { useLive } from '@/hooks/use-live';
import { toast } from '@/stores/toast-store';
import { fetchOptionalSubjects, saveOptionalSubjects } from '@/services/students';
import { useAcademicLookups } from './live-hooks';

export function OptionalSubjectScreen() {
  const { ready, institute_id, syear } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const { standardId, divisionId } = scope;
  const [subjectId, setSubjectId] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [selected, setSelected] = React.useState<Set<number>>(new Set());
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!standardId && lookups?.standards[0]) {
      setScope((prev) => ({ ...prev, standardId: String(lookups.standards[0].id) }));
    }
  }, [lookups, standardId]);

  const listQuery = useQuery({
    queryKey: ['live', 'optional-subjects', institute_id, syear, standardId, divisionId],
    queryFn: () => fetchOptionalSubjects(standardId ? Number(standardId) : undefined, divisionId ? Number(divisionId) : undefined),
    enabled: ready && !!standardId,
  });

  const rows = listQuery.data?.data ?? [];
  const subjectOpts = listQuery.data?.meta.electives ?? [];

  React.useEffect(() => {
    if (subjectOpts[0] && !subjectOpts.some((s) => String(s.id) === subjectId)) {
      setSubjectId(String(subjectOpts[0].id));
    } else if (subjectOpts.length === 0 && subjectId) {
      setSubjectId('');
    }
  }, [subjectOpts, subjectId]);

  const subjectNameById = React.useMemo(
    () => Object.fromEntries(subjectOpts.map((s) => [s.id, s.name])),
    [subjectOpts],
  );

  const batchOpts = React.useMemo(
    () => (lookups?.batches ?? []).filter((b) => b.standard_id === Number(standardId) && (!divisionId || b.division_id === Number(divisionId))),
    [lookups, standardId, divisionId],
  );
  const batchTitleById = React.useMemo(
    () => Object.fromEntries((lookups?.batches ?? []).map((b) => [b.id, b.title])),
    [lookups],
  );

  const apply = async (mode: 'assign' | 'remove') => {
    if (selected.size === 0 || !subjectId) return;
    setSaving(true);
    try {
      const res = await saveOptionalSubjects({ subject_id: Number(subjectId), student_ids: Array.from(selected), mode, batch_id: mode === 'assign' && batchId ? Number(batchId) : undefined });
      toast.success('Updated optional subjects', res.message);
      setSelected(new Set());
      listQuery.refetch();
    } catch (err) {
      toast.error('Failed to update', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <AcademicScopeSelects
            lookups={lookups}
            value={scope}
            onChange={(next) => { setScope(next); setSelected(new Set()); }}
            allLabels={{ grade: 'All sections', standard: 'All semesters', division: 'All divisions' }}
          />
          <Field label="Optional subject">
            {(a) => <Select {...a} value={subjectId} onValueChange={setSubjectId} options={subjectOpts.map((s) => ({ value: String(s.id), label: s.name }))} placeholder="No elective subjects" />}
          </Field>
          <Field label="Batch" helper="Used for lab and tutorial attendance. Optional.">
            {(a) => <Select {...a} value={batchId || '__none'} onValueChange={(v) => setBatchId(v === '__none' ? '' : v)} options={[{ value: '__none', label: 'No batch' }, ...batchOpts.map((b) => ({ value: String(b.id), label: b.title }))]} />}
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <span className="text-sm text-text-secondary">{selected.size} student(s) selected</span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => apply('remove')} disabled={selected.size === 0 || !subjectId} loading={saving}>
              <MinusCircle className="size-4" />
              Remove subject
            </Button>
            <Button onClick={() => apply('assign')} disabled={selected.size === 0 || !subjectId} loading={saving}>
              <BookOpen className="size-4" />
              Assign subject
            </Button>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {listQuery.isLoading ? (
          <div className="p-4"><Skeleton className="h-56 w-full" /></div>
        ) : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-text-secondary">No students found in the selected standard.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="w-10 px-3 py-2.5">
                    <Checkbox
                      aria-label="Select all"
                      checked={rows.length > 0 && selected.size === rows.length}
                      onCheckedChange={(v) => setSelected(v === true ? new Set(rows.map((r) => r.id)) : new Set())}
                    />
                  </th>
                  <th className="px-3 py-2.5">Enrolment</th>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Roll no</th>
                  <th className="px-3 py-2.5">Mapped optional subjects</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2">
                      <Checkbox
                        aria-label={`Select ${r.name}`}
                        checked={selected.has(r.id)}
                        onCheckedChange={(v) => setSelected((prev) => { const n = new Set(prev); v === true ? n.add(r.id) : n.delete(r.id); return n; })}
                      />
                    </td>
                    <td className="px-3 py-2 tabular text-text-secondary">{r.enrollment_no || '-'}</td>
                    <td className="px-3 py-2 font-medium">{r.name}</td>
                    <td className="px-3 py-2 tabular">{r.roll_no ?? '-'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-1.5">
                        {r.subject_ids.length === 0 ? (
                          <span className="text-text-muted">None</span>
                        ) : (
                          r.subject_ids.map((sid) => (
                            <Badge key={sid} variant={String(sid) === subjectId ? 'info' : 'neutral'}>
                              {subjectNameById[sid] ?? `Subject #${sid}`}
                              {r.batch_by_subject[String(sid)] ? ` · ${batchTitleById[r.batch_by_subject[String(sid)] as number] ?? 'Batch'}` : ''}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
