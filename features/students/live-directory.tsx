'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, RotateCcw, Search } from 'lucide-react';
import { EnterpriseDataTable, type ServerQuery } from '@/components/tables/enterprise-data-table';
import { MetricCard } from '@/components/cards/cards';
import { StatusBadge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { useLazyVisible } from '@/components/ui/lazy-section';
import { useSession } from '@/hooks/use-session';
import { liveGet, type LiveList } from '@/lib/api/live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import { fetchStudentDetail, updateStudent } from '@/services/students';
import { divisionsForStandard, useAcademicLookups } from './live-hooks';
import { StudentDirectory } from './student-directory';
import type { CustomProps } from '@/features/engine/types';

interface LiveStudentRow {
  id: number;
  enrollment_id: number;
  enrollment_no: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  father_name: string | null;
  mother_name: string | null;
  roll_no: number | null;
  standard_id: number;
  standard: string | null;
  division_id: number | null;
  division: string | null;
  house_id: number | null;
  house: string | null;
  student_quota: string | null;
  quota: string | null;
  mobile: string | null;
  email: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: number | null;
  status: 'Active' | 'Inactive';
  end_date: string | null;
  inactive_remarks: string | null;
}

interface SearchFilters extends AcademicScopeValue {
  grNo: string;
  lastName: string;
  firstName: string;
  inactiveOnly: boolean;
}

const EMPTY_FILTERS: SearchFilters = {
  ...EMPTY_ACADEMIC_SCOPE,
  grNo: '',
  lastName: '',
  firstName: '',
  inactiveOnly: false,
};

const useDebounced = <T,>(value: T, ms: number) => {
  const [v, setV] = React.useState(value);
  React.useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
};

const DetailPair = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div>
    <dt className="text-support text-text-secondary">{k}</dt>
    <dd className="text-sm font-medium text-foreground">{v || '-'}</dd>
  </div>
);

export function StudentDirectoryScreen(_props: CustomProps) {
  const { data: session } = useSession();
  if (!session?.live) return <StudentDirectory />;
  return <LiveStudentDirectory />;
}

function LiveStudentDirectory() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [draft, setDraft] = React.useState<SearchFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = React.useState<{ filters: SearchFilters; seq: number }>({ filters: EMPTY_FILTERS, seq: 0 });
  const [query, setQuery] = React.useState<ServerQuery>({ pageIndex: 0, pageSize: 25, sorting: [], globalFilter: '', columnFilters: [] });
  const search = useDebounced(query.globalFilter, 350);

  const [viewId, setViewId] = React.useState<number | null>(null);
  const [editRow, setEditRow] = React.useState<LiveStudentRow | null>(null);
  const tableRef = React.useRef<HTMLDivElement>(null);
  const tableVisible = useLazyVisible(tableRef);

  const prevScopeRef = React.useRef(`${institute_id}|${syear}|${term_id}`);
  React.useEffect(() => {
    const nextScope = `${institute_id}|${syear}|${term_id}`;
    if (prevScopeRef.current !== nextScope) {
      prevScopeRef.current = nextScope;
      setDraft((d) => ({ ...d, standardId: '', divisionId: '' }));
      setApplied((prev) => ({ filters: { ...prev.filters, standardId: '', divisionId: '' }, seq: prev.seq + 1 }));
      setQuery((q) => ({ ...q, pageIndex: 0 }));
    }
  }, [institute_id, syear, term_id]);

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied((prev) => ({ filters: { ...draft }, seq: prev.seq + 1 }));
    setQuery((q) => ({ ...q, pageIndex: 0 }));
  };

  const resetSearch = () => {
    setDraft(EMPTY_FILTERS);
    setApplied((prev) => ({ filters: EMPTY_FILTERS, seq: prev.seq + 1 }));
    setQuery((q) => ({ ...q, pageIndex: 0, globalFilter: '' }));
  };

  const listQuery = useQuery({
    queryKey: ['live', 'students', institute_id, syear, term_id, query.pageIndex, query.pageSize, search, applied.filters, applied.seq],
    queryFn: () =>
      liveGet<LiveList<LiveStudentRow>>('students', {
        institute_id,
        syear,
        term_id,
        page: query.pageIndex + 1,
        per_page: query.pageSize,
        q: search,
        grade_id: applied.filters.gradeId || undefined,
        standard_id: applied.filters.standardId || undefined,
        division_id: applied.filters.divisionId || undefined,
        gr_no: applied.filters.grNo || undefined,
        last_name: applied.filters.lastName || undefined,
        first_name: applied.filters.firstName || undefined,
        status: applied.filters.inactiveOnly ? 'inactive' : 'active',
      }),
    placeholderData: keepPreviousData,
    enabled: ready && tableVisible,
  });

  const detailQuery = useQuery({
    queryKey: ['live', 'student-detail', institute_id, syear, viewId],
    queryFn: () => fetchStudentDetail(viewId!),
    enabled: ready && viewId !== null,
  });

  const rows = listQuery.data?.data ?? [];
  const total = listQuery.data?.meta.total ?? 0;

  const columns = React.useMemo<ColumnDef<LiveStudentRow, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Student',
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <Avatar name={row.original.name || 'Student'} size="sm" />
            <div className="leading-tight">
              <p className="font-medium text-foreground">{row.original.name}</p>
              <p className="tabular text-support text-subtle">{row.original.enrollment_no || '-'}</p>
            </div>
          </div>
        ),
      },
      { accessorKey: 'standard', header: 'Semester', cell: ({ getValue }) => (getValue() as string) || '-' },
      { accessorKey: 'division', header: 'Division', cell: ({ getValue }) => (getValue() as string) || '-' },
      { accessorKey: 'roll_no', header: 'Roll no', cell: ({ getValue }) => <span className="tabular">{(getValue() as number | null) ?? '-'}</span> },
      { accessorKey: 'mobile', header: 'Mobile', cell: ({ getValue }) => <span className="tabular">{(getValue() as string) || '-'}</span> },
      {
        accessorKey: 'gender',
        header: 'Gender',
        cell: ({ getValue }) => {
          const g = getValue() as string | null;
          return g === 'M' ? 'Male' : g === 'F' ? 'Female' : g || '-';
        },
      },
      { accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusBadge status={(getValue() as string) || 'Active'} /> },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Matching students" value={fmtInt(total)} hint={applied.filters.inactiveOnly ? 'Inactive students' : 'Active students'} />
        <MetricCard label="Sections" value={fmtInt(lookups?.sections?.length ?? 0)} hint="Academic sections" />
        <MetricCard label="Semesters" value={fmtInt(lookups?.standards?.length ?? 0)} hint="Configured semesters" />
        <MetricCard label="Divisions" value={fmtInt(lookups?.divisions?.length ?? 0)} hint="Class divisions" />
      </div>

      <Card className="p-3">
        <form onSubmit={applySearch} data-density="compact" className="group/form flex flex-wrap items-end gap-2 xl:flex-nowrap">
          <AcademicScopeSelects
            lookups={lookups}
            value={draft}
            onChange={(next) => setDraft((d) => ({ ...d, ...next }))}
            fieldClassName="min-w-[7.5rem] flex-1"
          />
          <Field label="GR NO." className="min-w-[6.25rem] flex-1">
            {(a) => <Input {...a} value={draft.grNo} onChange={(e) => setDraft((d) => ({ ...d, grNo: e.target.value }))} placeholder="GR No." />}
          </Field>
          <Field label="Last Name" className="min-w-[6.5625rem] flex-1">
            {(a) => <Input {...a} value={draft.lastName} onChange={(e) => setDraft((d) => ({ ...d, lastName: e.target.value }))} placeholder="Last name" />}
          </Field>
          <Field label="First Name" className="min-w-[6.5625rem] flex-1">
            {(a) => <Input {...a} value={draft.firstName} onChange={(e) => setDraft((d) => ({ ...d, firstName: e.target.value }))} placeholder="First name" />}
          </Field>

          <div className="flex h-8 shrink-0 items-center gap-2 px-1">
            <Checkbox
              id="inactive-students-check"
              checked={draft.inactiveOnly}
              onCheckedChange={(v) => setDraft((d) => ({ ...d, inactiveOnly: v === true }))}
            />
            <OptionLabel id="inactive-students-check">
              <span className="whitespace-nowrap text-[0.8125rem]">In-active</span>
            </OptionLabel>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={resetSearch}>
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      <div ref={tableRef}>
        <EnterpriseDataTable<LiveStudentRow>
          columns={columns}
          data={rows}
          getRowId={(r) => `${r.enrollment_id}-${r.id}`}
          loading={!ready || !tableVisible || listQuery.isLoading}
        error={listQuery.isError ? (listQuery.error as Error).message : null}
        onRetry={() => listQuery.refetch()}
        selectable={false}
        exportName="students"
        searchPlaceholder="Quick filter in table..."
        server={{ pageCount: Math.max(1, listQuery.data?.meta.last_page ?? 1), total, onQueryChange: setQuery }}
        rowActions={[
          { label: 'View profile', icon: <Eye />, onClick: (r) => setViewId(r.id) },
          { label: 'Edit student', icon: <Pencil />, onClick: (r) => setEditRow(r) },
        ]}
      />
      </div>

      <Dialog open={viewId !== null} onOpenChange={(o) => !o && setViewId(null)}>
        <DialogContent title={detailQuery.data?.name ?? 'Student profile'} size="lg">
          {detailQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <p className="text-sm text-danger-fg">{(detailQuery.error as Error).message}</p>
          ) : detailQuery.data ? (
            <Tabs defaultValue="personal">
              <TabsList className="max-w-full overflow-x-auto no-scrollbar">
                <TabsTrigger value="personal">Personal</TabsTrigger>
                <TabsTrigger value="academic">Academic</TabsTrigger>
                <TabsTrigger value="documents">Documents ({detailQuery.data.documents.length})</TabsTrigger>
                <TabsTrigger value="certificates">Certificates ({detailQuery.data.certificates.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="personal">
                <dl className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-3">
                  <DetailPair k="Enrolment no" v={detailQuery.data.enrollment_no} />
                  <DetailPair k="Gender" v={detailQuery.data.gender === 'M' ? 'Male' : detailQuery.data.gender === 'F' ? 'Female' : detailQuery.data.gender} />
                  <DetailPair k="Date of birth" v={detailQuery.data.dob ? fmtDate(detailQuery.data.dob) : '-'} />
                  <DetailPair k="Mobile" v={detailQuery.data.mobile} />
                  <DetailPair k="Mother mobile" v={detailQuery.data.mother_mobile} />
                  <DetailPair k="Email" v={detailQuery.data.email} />
                  <DetailPair k="Father name" v={detailQuery.data.father_name} />
                  <DetailPair k="Mother name" v={detailQuery.data.mother_name} />
                  <DetailPair k="Blood group" v={detailQuery.data.blood_group} />
                  <DetailPair k="Religion" v={detailQuery.data.religion} />
                  <DetailPair k="Caste" v={detailQuery.data.caste} />
                  <DetailPair k="City / State" v={[detailQuery.data.city, detailQuery.data.state].filter(Boolean).join(', ')} />
                  <div className="col-span-2 sm:col-span-3">
                    <DetailPair k="Address" v={detailQuery.data.address} />
                  </div>
                </dl>
              </TabsContent>
              <TabsContent value="academic">
                <dl className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-3">
                  <DetailPair k="Semester" v={detailQuery.data.standard} />
                  <DetailPair k="Division" v={detailQuery.data.division} />
                  <DetailPair k="Roll no" v={detailQuery.data.roll_no} />
                  <DetailPair k="Quota" v={detailQuery.data.quota} />
                  <DetailPair k="House" v={detailQuery.data.house} />
                  <DetailPair k="Admission date" v={detailQuery.data.admission_date ? fmtDate(detailQuery.data.admission_date) : '-'} />
                  <DetailPair k="Status" v={<StatusBadge status={detailQuery.data.status} />} />
                </dl>
              </TabsContent>
              <TabsContent value="documents">
                {detailQuery.data.documents.length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">No documents uploaded for this student.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {detailQuery.data.documents.map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="font-medium">{d.document_title || d.document_type || 'Document'}</span>
                        <span className="text-support text-text-secondary">{d.file_name || '-'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
              <TabsContent value="certificates">
                {detailQuery.data.certificates.length === 0 ? (
                  <p className="py-6 text-center text-sm text-text-secondary">No certificates issued for this student.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {detailQuery.data.certificates.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="font-medium">{c.certificate_type || 'Certificate'}</span>
                        <span className="tabular text-support text-text-secondary">
                          No. {c.certificate_number ?? '-'} · {c.created_at ? fmtDate(c.created_at.slice(0, 10)) : '-'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsContent>
            </Tabs>
          ) : null}
        </DialogContent>
      </Dialog>

      {editRow && (
        <EditStudentDialog
          row={editRow}
          lookups={lookups}
          onClose={() => setEditRow(null)}
          onSaved={() => {
            setEditRow(null);
            qc.invalidateQueries({ queryKey: ['live', 'students'] });
          }}
        />
      )}
    </div>
  );
}

function EditStudentDialog({
  row,
  lookups,
  onClose,
  onSaved,
}: {
  row: LiveStudentRow;
  lookups: ReturnType<typeof useAcademicLookups>['data'];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = React.useState({
    first_name: row.first_name ?? '',
    middle_name: row.middle_name ?? '',
    last_name: row.last_name ?? '',
    father_name: row.father_name ?? '',
    mother_name: row.mother_name ?? '',
    // keep what is stored; a blank or unknown value must be chosen by the user, not silently saved as Male
    gender: ({ M: 'M', Male: 'M', F: 'F', Female: 'F', O: 'O', Other: 'O' } as Record<string, string>)[row.gender ?? ''] ?? '',
    dob: row.dob ?? '',
    mobile: row.mobile ?? '',
    email: row.email ?? '',
    standard_id: String(row.standard_id || ''),
    division_id: String(row.division_id || ''),
    roll_no: row.roll_no ? String(row.roll_no) : '',
    student_quota: row.student_quota ?? '',
    house_id: row.house_id ? String(row.house_id) : '',
    address: row.address ?? '',
    city: row.city ?? '',
  });
  const stored = { status: row.status, end_date: row.end_date?.slice(0, 10) ?? '', remarks: row.inactive_remarks ?? '' };
  const [leaving, setLeaving] = React.useState(stored);
  // local date, not UTC: before 05:30 in India toISOString() still gives yesterday
  const today = new Date().toLocaleDateString('en-CA');
  const inactive = leaving.status === 'Inactive';
  const [saving, setSaving] = React.useState(false);

  const divOpts = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], form.standard_id),
    [lookups, form.standard_id],
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateStudent(row.id, {
        ...form,
        standard_id: Number(form.standard_id),
        division_id: Number(form.division_id),
        roll_no: form.roll_no ? Number(form.roll_no) : null,
        house_id: form.house_id ? Number(form.house_id) : null,
        // sent only when changed, so an ordinary edit leaves the enrolment's date and remarks as they are
        ...(JSON.stringify(leaving) === JSON.stringify(stored) ? {} : leaving),
      });
      toast.success('Student updated', `${form.first_name} ${form.last_name} saved`);
      onSaved();
    } catch (err) {
      toast.error('Update failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Edit ${row.name}`} size="lg">
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="First name" required>{(a) => <Input {...a} required value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} />}</Field>
            <Field label="Middle name">{(a) => <Input {...a} value={form.middle_name} onChange={(e) => setForm((f) => ({ ...f, middle_name: e.target.value }))} />}</Field>
            <Field label="Last name" required>{(a) => <Input {...a} required value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} />}</Field>
            <Field label="Gender" required>
              {(a) => <Select {...a} value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))} options={[{ value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }, { value: 'O', label: 'Other' }]} />}
            </Field>
            <Field label="Date of birth">{(a) => <Input {...a} type="date" value={form.dob} onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))} />}</Field>
            <Field label="Mobile" required>{(a) => <Input {...a} required value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))} />}</Field>
            <Field label="Father name">{(a) => <Input {...a} value={form.father_name} onChange={(e) => setForm((f) => ({ ...f, father_name: e.target.value }))} />}</Field>
            <Field label="Mother name">{(a) => <Input {...a} value={form.mother_name} onChange={(e) => setForm((f) => ({ ...f, mother_name: e.target.value }))} />}</Field>
            <Field label="Email">{(a) => <Input {...a} type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />}</Field>
            <Field label="Semester" required>
              {(a) => <Select {...a} value={form.standard_id} onValueChange={(v) => setForm((f) => ({ ...f, standard_id: v }))} options={(lookups?.standards ?? []).map((s) => ({ value: String(s.id), label: s.name }))} />}
            </Field>
            <Field label="Division" required>
              {(a) => <Select {...a} value={form.division_id} onValueChange={(v) => setForm((f) => ({ ...f, division_id: v }))} options={divOpts.map((d) => ({ value: String(d.id), label: d.name }))} />}
            </Field>
            <Field label="Roll no">{(a) => <Input {...a} type="number" min={1} value={form.roll_no} onChange={(e) => setForm((f) => ({ ...f, roll_no: e.target.value }))} />}</Field>
            <Field label="Quota">
              {(a) => <Select {...a} value={form.student_quota || '__none'} onValueChange={(v) => setForm((f) => ({ ...f, student_quota: v === '__none' ? '' : v }))} options={[{ value: '__none', label: 'None' }, ...(lookups?.quotas ?? []).map((q) => ({ value: String(q.id), label: q.title }))]} />}
            </Field>
            <Field label="House">
              {(a) => <Select {...a} value={form.house_id || '__none'} onValueChange={(v) => setForm((f) => ({ ...f, house_id: v === '__none' ? '' : v }))} options={[{ value: '__none', label: 'None' }, ...(lookups?.houses ?? []).map((h) => ({ value: String(h.id), label: h.house_name }))]} />}
            </Field>
            <Field label="City">{(a) => <Input {...a} value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />}</Field>
          </div>
          <Field label="Address">{(a) => <Input {...a} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />}</Field>
          <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <Field label="Status" required>
              {(a) => (
                <Select
                  {...a}
                  value={leaving.status}
                  onValueChange={(v) => setLeaving((l) => (v === 'Inactive' ? { ...l, status: 'Inactive', end_date: l.end_date || today } : { ...stored, status: 'Active' }))}
                  options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
                />
              )}
            </Field>
            {inactive && (
              <>
                <Field label="Leaving date" required>{(a) => <Input {...a} type="date" required max={today} value={leaving.end_date} onChange={(e) => setLeaving((l) => ({ ...l, end_date: e.target.value }))} />}</Field>
                <Field label="Reason">{(a) => <Input {...a} maxLength={200} value={leaving.remarks} onChange={(e) => setLeaving((l) => ({ ...l, remarks: e.target.value }))} />}</Field>
              </>
            )}
          </div>
          {inactive && row.status === 'Active' && (
            <p className="text-support text-text-secondary">Collect pending fees and issue the leaving certificate first. An inactive student no longer shows on those screens.</p>
          )}
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Save changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
