'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useDebounced } from '@/features/office/common';
import { useLive } from '@/hooks/use-live';
import { fetchDisciplineRoster, fetchPlacementRoster, fetchRemarks, savePlacement, saveRemarks } from '@/services/people-records';
import { toast } from '@/stores/toast-store';
import { ClassFilter, fieldErrors, PAGE_SIZES, useClassScope } from './common';

const pickSemester = <Card><EmptyState title="Choose a semester" description="The students of the semester you choose appear here." /></Card>;

function SaveBar({ count, saving, onSave, label }: { count: number; saving: boolean; onSave: () => void; label: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border p-3">
      <p className="text-support text-text-secondary">{count === 0 ? 'Fill a row to save it.' : `${count} student${count === 1 ? '' : 's'} filled in.`}</p>
      <Button onClick={onSave} loading={saving} disabled={count === 0}>{label}</Button>
    </div>
  );
}

// ───────────────────────── Student Discipline ─────────────────────────

export function DisciplineScreen() {
  return (
    <Tabs defaultValue="add">
      <TabsList><TabsTrigger value="add">Add remarks</TabsTrigger><TabsTrigger value="list">Remarks given</TabsTrigger></TabsList>
      <TabsContent value="add"><AddRemarks /></TabsContent>
      <TabsContent value="list"><RemarkList /></TabsContent>
    </Tabs>
  );
}

function AddRemarks() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { scope, setScope, params, key } = useClassScope();
  const q = useQuery({ queryKey: ['live', 'people-discipline-roster', ...key], queryFn: () => fetchDisciplineRoster(params), enabled: ready && !!scope.standardId, staleTime: 0, retry: false });
  const [rows, setRows] = React.useState<Record<number, { category: string; message: string }>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setRows({}); setErrors({}); }, [scope]);
  const set = (id: number, patch: Partial<{ category: string; message: string }>) => setRows((s) => ({ ...s, [id]: { ...(s[id] ?? { category: '', message: '' }), ...patch } }));
  const filled = Object.entries(rows).filter(([, r]) => r.category || r.message.trim());

  const save = async () => {
    const bad: Record<string, string> = {};
    filled.forEach(([id, r]) => { if (!r.category) bad[`student_${id}`] = 'Choose the remark type.'; else if (!r.message.trim()) bad[`student_${id}`] = 'Write the remark.'; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await saveRemarks(Number(scope.standardId), filled.map(([id, r]) => ({ student_id: Number(id), category: r.category, message: r.message.trim() })))).message);
      setRows({});
      qc.invalidateQueries({ queryKey: ['live', 'people-remarks'] });
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <ClassFilter value={scope} onChange={setScope} />
      {!scope.standardId ? pickSemester : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Card><Loading /></Card> : q.data.data.length === 0 ? (
        <Card><EmptyState title="No students" description="Nobody is enrolled in this class this year." /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[46rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Class</th><th className={`${TH} w-44`}>Remark type</th><th className={TH}>Remark</th></tr></thead>
              <tbody className="divide-y divide-border">
                {q.data.data.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className={TD}><span className="font-medium">{s.name}</span><span className="block text-support text-text-secondary">{s.enrollment_no}</span></td>
                    <td className={TD}>{s.class}</td>
                    <td className={TD}><Select aria-label={`Remark type for ${s.name}`} value={rows[s.id]?.category ?? ''} placeholder="Choose" options={q.data.categories.map((c) => ({ value: c, label: c }))} onValueChange={(v) => set(s.id, { category: v })} /></td>
                    <td className={TD}>
                      <Input aria-label={`Remark for ${s.name}`} aria-invalid={errors[`student_${s.id}`] ? true : undefined} maxLength={1000} value={rows[s.id]?.message ?? ''} onChange={(e) => set(s.id, { message: e.target.value })} />
                      {errors[`student_${s.id}`] && <p role="alert" className="mt-1 text-support text-danger-fg">{errors[`student_${s.id}`]}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SaveBar count={filled.length} saving={saving} onSave={save} label="Save remarks" />
        </Card>
      )}
    </div>
  );
}

function RemarkList() {
  const { ready, institute_id, syear } = useLive();
  const [search, setSearch] = React.useState('');
  const term = useDebounced(search.trim());
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  React.useEffect(() => { setPage(1); }, [term, institute_id, syear]);
  const q = useQuery({ queryKey: ['live', 'people-remarks', institute_id, syear, term, page, size], queryFn: () => fetchRemarks({ q: term || undefined, page, per_page: size }), enabled: ready, staleTime: 0, retry: false });
  return (
    <div className="space-y-4">
      <div className="w-80 max-w-full"><SearchInput aria-label="Search remarks" placeholder="Search student, enrolment no. or remark" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
      <Card className="overflow-hidden">
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : q.data.data.length === 0 ? (
          <EmptyState title={term ? 'Nothing matches' : 'No remarks this year'} description={term ? 'Try a different search.' : 'Remarks you save appear here.'} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[46rem]`}>
                <thead className={HEAD}><tr><th className={TH}>Date</th><th className={TH}>Student</th><th className={TH}>Type</th><th className={TH}>Remark</th><th className={TH}>Given by</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {q.data.data.map((r) => (
                    <tr key={r.id}><td className={TD}>{day(r.date)}</td><td className={TD}><span className="font-medium">{r.student}</span><span className="block text-support text-text-secondary">{r.enrollment_no}</span></td><td className={TD}>{r.category}</td><td className={`${TD} max-w-md`}>{r.message}</td><td className={TD}>{r.by}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page - 1} pageCount={q.data.meta.last_page} pageSize={size} total={q.data.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={PAGE_SIZES} />
          </>
        )}
      </Card>
    </div>
  );
}

// ───────────────────────── Student Placement ─────────────────────────

type Placing = { status_id: string; company: string; job_role: string; salary: string };
const BLANK: Placing = { status_id: '', company: '', job_role: '', salary: '' };

export function PlacementStatusScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const { scope, setScope, params, key } = useClassScope();
  const q = useQuery({ queryKey: ['live', 'people-placement-roster', ...key], queryFn: () => fetchPlacementRoster(params), enabled: ready && !!scope.standardId, staleTime: 0, retry: false });
  const [rows, setRows] = React.useState<Record<number, Placing>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setRows({}); setErrors({}); }, [scope]);
  const set = (id: number, patch: Partial<Placing>) => setRows((s) => ({ ...s, [id]: { ...(s[id] ?? BLANK), ...patch } }));
  const filled = Object.entries(rows).filter(([, r]) => r.status_id || r.company.trim() || r.job_role.trim() || r.salary.trim());

  const save = async () => {
    const bad: Record<string, string> = {};
    filled.forEach(([id, r]) => { if (!r.status_id) bad[`student_${id}`] = 'Choose the status.'; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      const items = filled.map(([id, r]) => ({ student_id: Number(id), status_id: Number(r.status_id), company: r.company.trim(), job_role: r.job_role.trim(), salary: r.salary.trim() }));
      toast.success('Saved', (await savePlacement(Number(scope.standardId), items)).message);
      setRows({});
      qc.invalidateQueries({ queryKey: ['live', 'people-placement-roster'] });
    } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  const cell = (id: number, name: string, field: 'company' | 'job_role' | 'salary', label: string) => (
    <Input aria-label={`${label} for ${name}`} placeholder={label} maxLength={field === 'salary' ? 100 : 500} value={rows[id]?.[field] ?? ''} onChange={(e) => set(id, { [field]: e.target.value })} />
  );

  return (
    <div className="space-y-4">
      <ClassFilter value={scope} onChange={setScope} />
      {!scope.standardId ? pickSemester : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Card><Loading /></Card> : q.data.data.length === 0 ? (
        <Card><EmptyState title="No students" description="Nobody is enrolled in this class this year." /></Card>
      ) : q.data.statuses.length === 0 ? (
        <Card><EmptyState title="No placement statuses" description="The status list (student change request types) is empty for this institute, so nothing can be recorded yet." /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[64rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Student</th><th className={TH}>Last recorded</th><th className={`${TH} w-44`}>New status</th><th className={TH}>Company</th><th className={TH}>Job role</th><th className={`${TH} w-32`}>Salary</th></tr></thead>
              <tbody className="divide-y divide-border">
                {q.data.data.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className={TD}><span className="font-medium">{s.name}</span><span className="block text-support text-text-secondary">{s.enrollment_no} · {s.class}</span></td>
                    <td className={`${TD} max-w-[14rem]`}>
                      {!s.latest ? <span className="text-text-secondary">-</span> : (
                        <><span>{s.latest.status ?? '-'}</span><span className="block text-support text-text-secondary">{[s.latest.company, s.latest.job_role, s.latest.salary, day(s.latest.date)].filter(Boolean).join(' · ')}</span></>
                      )}
                    </td>
                    <td className={TD}>
                      <Select aria-label={`Status for ${s.name}`} value={rows[s.id]?.status_id ?? ''} placeholder="Choose" options={q.data.statuses.map((x) => ({ value: String(x.id), label: x.title }))} onValueChange={(v) => set(s.id, { status_id: v })} />
                      {errors[`student_${s.id}`] && <p role="alert" className="mt-1 text-support text-danger-fg">{errors[`student_${s.id}`]}</p>}
                    </td>
                    <td className={TD}>{cell(s.id, s.name, 'company', 'Company')}</td>
                    <td className={TD}>{cell(s.id, s.name, 'job_role', 'Job role')}</td>
                    <td className={TD}>{cell(s.id, s.name, 'salary', 'Salary')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SaveBar count={filled.length} saving={saving} onSave={save} label="Save placement" />
        </Card>
      )}
    </div>
  );
}
