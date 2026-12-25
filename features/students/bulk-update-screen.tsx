'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Search, SlidersHorizontal } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { liveGet, type LiveList } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';
import { bulkUpdateStudents, type AcademicLookups } from '@/services/students';
import { divisionsForStandard, useAcademicLookups } from './live-hooks';

type FieldControlType = 'textbox' | 'dropdown' | 'date' | 'checkbox' | 'number';

interface BulkFieldDef {
  key: string;
  label: string;
  type: FieldControlType;
  readOnly?: boolean;
  maxLength?: number;
  options?: { value: string; label: string }[];
}

interface BulkStudentRow {
  id: number;
  enrollment_id: number;
  enrollment_no: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  father_name: string | null;
  mother_name: string | null;
  grade_id: number | null;
  grade: string | null;
  standard_id: number;
  standard: string | null;
  division_id: number | null;
  division: string | null;
  roll_no: number | null;
  house_id: number | null;
  student_quota: string | null;
  mobile: string | null;
  mother_mobile: string | null;
  email: string | null;
  username: string | null;
  gender: string | null;
  dob: string | null;
  admission_date: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: number | string | null;
  religion: string | null;
  cast: string | null;
  subcast: string | null;
  bloodgroup: string | null;
  adharnumber: string | null;
  anuualincome: string | null;
  uniqueid: string | null;
  dise_uid: string | null;
  status: 'Active' | 'Inactive';
  updated_on: string | null;
  [key: string]: unknown;
}

const DEFAULT_SELECTED_FIELDS = ['enrollment_no', 'division_id', 'roll_no', 'mobile'];

function buildFieldCatalog(lookups?: AcademicLookups, divOpts: { id: number; name: string }[] = []): BulkFieldDef[] {
  const base: BulkFieldDef[] = [
    { key: 'enrollment_no', label: 'Enrollment No', type: 'textbox' },
    { key: 'first_name', label: 'First Name', type: 'textbox' },
    { key: 'middle_name', label: 'Middle Name', type: 'textbox' },
    { key: 'last_name', label: 'Surname', type: 'textbox' },
    { key: 'division_id', label: 'Division', type: 'dropdown', options: divOpts.map((d) => ({ value: String(d.id), label: d.name })) },
    { key: 'student_quota', label: 'Student Quota', type: 'dropdown', options: (lookups?.quotas ?? []).map((q) => ({ value: String(q.id), label: q.title })) },
    { key: 'house_id', label: 'House', type: 'dropdown', options: (lookups?.houses ?? []).map((h) => ({ value: String(h.id), label: h.house_name })) },
    { key: 'mobile', label: 'Mobile', type: 'textbox', maxLength: 10 },
    { key: 'father_name', label: 'Father Name', type: 'textbox' },
    { key: 'mother_name', label: 'Mother Name', type: 'textbox' },
    { key: 'gender', label: 'Gender', type: 'dropdown', options: [{ value: 'M', label: 'M' }, { value: 'F', label: 'F' }, { value: 'O', label: 'Other' }] },
    { key: 'dob', label: 'Birthdate', type: 'date' },
    { key: 'mother_mobile', label: 'Mother Mobile', type: 'textbox', maxLength: 10 },
    { key: 'email', label: 'Email', type: 'textbox', readOnly: true },
    { key: 'username', label: 'Username', type: 'textbox' },
    { key: 'admission_date', label: 'Admission Date', type: 'date' },
    { key: 'address', label: 'Address', type: 'textbox' },
    { key: 'city', label: 'City', type: 'textbox' },
    { key: 'state', label: 'State', type: 'textbox' },
    { key: 'pincode', label: 'Pincode', type: 'textbox' },
    { key: 'religion', label: 'Religion', type: 'dropdown', options: (lookups?.religions ?? []).map((r) => ({ value: String(r.id), label: r.name })) },
    { key: 'cast', label: 'Caste', type: 'dropdown', options: (lookups?.castes ?? []).map((c) => ({ value: String(c.id), label: c.name })) },
    { key: 'subcast', label: 'Subcaste', type: 'textbox' },
    { key: 'bloodgroup', label: 'Blood Group', type: 'dropdown', options: (lookups?.blood_groups ?? []).map((b) => ({ value: String(b.id), label: b.name })) },
    { key: 'adharnumber', label: 'Adhar Number', type: 'textbox' },
    { key: 'anuualincome', label: 'Annual Income', type: 'textbox' },
    { key: 'roll_no', label: 'Roll No', type: 'number' },
    { key: 'uniqueid', label: 'Unique ID', type: 'textbox' },
    { key: 'dise_uid', label: 'Dise U_ID', type: 'textbox' },
    { key: 'status', label: 'Status', type: 'dropdown', options: [{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }] },
  ];

  const seen = new Set(base.map((f) => f.key));
  for (const cf of lookups?.custom_fields ?? []) {
    if (seen.has(cf.field_name)) continue;
    seen.add(cf.field_name);
    base.push({
      key: cf.field_name,
      label: cf.field_label,
      type: cf.field_type === 'dropdown' ? 'dropdown' : cf.field_type === 'date' ? 'date' : cf.field_type === 'checkbox' ? 'checkbox' : 'textbox',
      options: cf.options,
    });
  }
  return base;
}

function formatUpdatedOn(raw: string | null | undefined) {
  if (!raw) return '-';
  const d = new Date(raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return raw;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function BulkStudentUpdateScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [orderBy, setOrderBy] = React.useState('');
  const [selectedFields, setSelectedFields] = React.useState<string[]>(DEFAULT_SELECTED_FIELDS);
  const [fieldsModalOpen, setFieldsModalOpen] = React.useState(false);

  const [applied, setApplied] = React.useState<{ scope: AcademicScopeValue; orderBy: string; seq: number } | null>(null);
  const [visibleFields, setVisibleFields] = React.useState<string[]>(DEFAULT_SELECTED_FIELDS);
  const [perPage, setPerPage] = React.useState(100);
  const [tableFilter, setTableFilter] = React.useState('');
  const [colFilters, setColFilters] = React.useState<Record<string, string>>({});
  const [edits, setEdits] = React.useState<Record<number, Record<string, unknown>>>({});
  const [saving, setSaving] = React.useState(false);

  const prevScopeRef = React.useRef(`${institute_id}|${syear}|${term_id}`);
  React.useEffect(() => {
    const next = `${institute_id}|${syear}|${term_id}`;
    if (prevScopeRef.current !== next) {
      prevScopeRef.current = next;
      setScope((s) => ({ ...s, standardId: '', divisionId: '' }));
      setApplied(null);
      setEdits({});
    }
  }, [institute_id, syear, term_id]);

  const divOpts = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], applied?.scope.standardId ?? scope.standardId),
    [lookups, applied?.scope.standardId, scope.standardId],
  );
  const fieldCatalog = React.useMemo(() => buildFieldCatalog(lookups, divOpts), [lookups, divOpts]);
  const fieldByKey = React.useMemo(() => new Map(fieldCatalog.map((f) => [f.key, f])), [fieldCatalog]);

  const activeFieldDefs = React.useMemo(
    () => visibleFields.map((k) => fieldByKey.get(k)).filter((f): f is BulkFieldDef => !!f),
    [visibleFields, fieldByKey],
  );

  const studentsQuery = useQuery({
    queryKey: ['live', 'students-bulk', institute_id, syear, term_id, applied, perPage],
    queryFn: () =>
      liveGet<LiveList<BulkStudentRow>>('students', {
        institute_id,
        syear,
        term_id,
        grade_id: applied?.scope.gradeId || undefined,
        standard_id: applied?.scope.standardId || undefined,
        division_id: applied?.scope.divisionId || undefined,
        order_by: applied?.orderBy || undefined,
        status: 'active',
        per_page: perPage,
      }),
    enabled: ready && applied !== null,
  });

  const rows = studentsQuery.data?.data ?? [];

  const filteredRows = React.useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    const activeColFilters = Object.entries(colFilters).filter(([, v]) => v.trim() !== '');
    if (!q && activeColFilters.length === 0) return rows;
    return rows.filter((r) => {
      if (q) {
        const hay = `${r.name} ${r.enrollment_no ?? ''} ${r.mobile ?? ''} ${r.standard ?? ''} ${r.division ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      for (const [col, val] of activeColFilters) {
        const target = String(r[col] ?? '').toLowerCase();
        if (!target.includes(val.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [rows, tableFilter, colFilters]);

  const dirtyCount = Object.keys(edits).length;
  const allChecked = fieldCatalog.length > 0 && selectedFields.length === fieldCatalog.length;
  const someChecked = selectedFields.length > 0 && selectedFields.length < fieldCatalog.length;

  const toggleAllFields = (checked: boolean) => {
    setSelectedFields(checked ? fieldCatalog.map((f) => f.key) : []);
  };

  const toggleField = (key: string, checked: boolean) => {
    setSelectedFields((prev) => (checked ? (prev.includes(key) ? prev : [...prev, key]) : prev.filter((k) => k !== key)));
  };

  const runSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!scope.gradeId || !scope.standardId) {
      toast.warning('Select Section and Semester', 'Please choose both Section and Semester before searching.');
      return;
    }
    if (selectedFields.length === 0) {
      toast.warning('Select at least one field', 'Choose one or more fields from the field picker to update.');
      setFieldsModalOpen(true);
      return;
    }
    setVisibleFields(selectedFields);
    setEdits({});
    setColFilters({});
    setApplied((prev) => ({ scope: { ...scope }, orderBy, seq: (prev?.seq ?? 0) + 1 }));
  };

  const patchRow = (id: number, key: string, value: unknown) => {
    setEdits((prev) => ({ ...prev, [id]: { ...prev[id], [key]: value } }));
  };

  const saveAll = async () => {
    if (dirtyCount === 0) return;
    setSaving(true);
    try {
      const payload = Object.entries(edits).map(([id, patch]) => ({ id: Number(id), ...patch }));
      const res = await bulkUpdateStudents(payload);
      const skipped = res.data?.skipped ?? [];
      if (skipped.length > 0) {
        toast.warning(`${res.data.updated} updated, ${skipped.length} skipped`, skipped.slice(0, 3).map((r) => `#${r.id}: ${r.reason}`).join(' | '));
        const skippedIds = new Set(skipped.map((r) => String(r.id)));
        setEdits((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => skippedIds.has(id))));
      } else {
        toast.success('Student updated successfully.', res.message);
        setEdits({});
      }
      qc.invalidateQueries({ queryKey: ['live', 'students'] });
      studentsQuery.refetch();
    } catch (err) {
      toast.error('Bulk update failed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="p-3.5">
        <form onSubmit={runSearch} data-density="compact" className="group/form flex flex-wrap items-end gap-2.5 xl:flex-nowrap">
          <AcademicScopeSelects
            lookups={lookups}
            value={scope}
            onChange={(next) => setScope(next)}
            required={{ grade: true, standard: true }}
            allLabels={{ grade: 'Select Section', standard: 'Select Semester', division: 'Select Division' }}
            fieldClassName="min-w-[8.75rem] flex-1"
          />
          <Field label="Order By" className="min-w-[9.0625rem] flex-1">
            {(a) => (
              <Select
                {...a}
                value={orderBy || '__none'}
                onValueChange={(v) => setOrderBy(v === '__none' ? '' : v)}
                options={[
                  { value: '__none', label: 'Select Order By Field' },
                  { value: 'student_name', label: 'Student Name' },
                  { value: 'standard_id', label: 'Semester' },
                  { value: 'enrollment_no', label: 'Enrollment No' },
                  { value: 'roll_no', label: 'Roll No' },
                ]}
              />
            )}
          </Field>

          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setFieldsModalOpen(true)} title="Choose fields to edit">
              <SlidersHorizontal className="size-3.5" />
              Fields ({selectedFields.length})
            </Button>
            <Button type="submit" size="sm">
              <Search className="size-3.5" />
              Search
            </Button>
          </div>
        </form>
      </Card>

      <Dialog open={fieldsModalOpen} onOpenChange={setFieldsModalOpen}>
        <DialogContent
          title="Choose Checkbox"
          description="Select the student fields you want to edit in the bulk update table."
          size="lg"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setFieldsModalOpen(false)}>Close</Button>
              <Button
                size="sm"
                onClick={() => {
                  setFieldsModalOpen(false);
                  if (applied) setVisibleFields(selectedFields);
                }}
              >
                Apply fields ({selectedFields.length})
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="bulk-check-all"
                  checked={allChecked ? true : someChecked ? 'indeterminate' : false}
                  onCheckedChange={(v) => toggleAllFields(v === true)}
                />
                <OptionLabel id="bulk-check-all">
                  <span className="font-semibold">Check All</span>
                </OptionLabel>
              </div>
              <Badge variant="neutral" className="tabular">{selectedFields.length} / {fieldCatalog.length} selected</Badge>
            </div>

            <div className="grid max-h-[52vh] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3">
              {fieldCatalog.map((f) => {
                const cid = `bulk-fld-${f.key}`;
                return (
                  <div key={f.key} className="flex items-center gap-2 rounded-control px-1.5 py-1 hover:bg-background">
                    <Checkbox
                      id={cid}
                      checked={selectedFields.includes(f.key)}
                      onCheckedChange={(v) => toggleField(f.key, v === true)}
                    />
                    <OptionLabel id={cid}>
                      <span className="text-[0.8125rem]">{f.label}</span>
                    </OptionLabel>
                  </div>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {applied === null ? (
        <Card className="px-5 py-10 text-center">
          <p className="text-sm font-medium text-navy">Select Section and Semester, choose fields if needed, and click Search.</p>
          <p className="mt-1 text-support text-text-secondary">You can pick any combination of student profile or enrollment fields to update together.</p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-navy">Student Fieldwise Report</h3>
              <Badge variant="neutral" className="tabular">{filteredRows.length} students</Badge>
              {dirtyCount > 0 && <Badge variant="info" className="tabular">{dirtyCount} edited</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-56">
                <SearchInput
                  aria-label="Quick filter table"
                  placeholder="Search loaded students..."
                  value={tableFilter}
                  onChange={(e) => setTableFilter(e.target.value)}
                  onClear={() => setTableFilter('')}
                />
              </div>
              <Select
                aria-label="Rows per load"
                className="h-9 w-28"
                value={String(perPage)}
                onValueChange={(v) => setPerPage(Number(v))}
                options={[
                  { value: '100', label: '100 rows' },
                  { value: '250', label: '250 rows' },
                  { value: '500', label: '500 rows' },
                ]}
              />
              <Button size="sm" onClick={saveAll} disabled={dirtyCount === 0} loading={saving}>
                <Save className="size-3.5" />
                Update ({dirtyCount})
              </Button>
            </div>
          </div>

          {studentsQuery.isLoading ? (
            <div className="p-4"><Skeleton className="h-64 w-full" /></div>
          ) : filteredRows.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-text-secondary">No students found in the selected Section, Semester, and Division.</p>
          ) : (
            <>
              <div data-density="compact" className="group/form max-h-[65vh] overflow-auto">
                <table className="w-full min-w-[56.25rem] border-separate border-spacing-0 text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-surface">
                    <tr className="bg-background text-support font-semibold text-text-secondary">
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Sr No.</th>
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Academic Section</th>
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Semester</th>
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Division</th>
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Student Name</th>
                      {activeFieldDefs.map((f) => (
                        <th key={f.key} className="whitespace-nowrap border-b border-border px-3 py-2">{f.label}</th>
                      ))}
                      <th className="whitespace-nowrap border-b border-border px-3 py-2">Updated On</th>
                    </tr>
                    <tr className="bg-surface">
                      <th className="border-b border-border px-2 py-1.5" />
                      <th className="border-b border-border px-2 py-1.5">
                        <Input
                          aria-label="Filter Academic Section"
                          placeholder="Search Section"
                          value={colFilters.grade ?? ''}
                          onChange={(e) => setColFilters((c) => ({ ...c, grade: e.target.value }))}
                        />
                      </th>
                      <th className="border-b border-border px-2 py-1.5">
                        <Input
                          aria-label="Filter Semester"
                          placeholder="Search Semester"
                          value={colFilters.standard ?? ''}
                          onChange={(e) => setColFilters((c) => ({ ...c, standard: e.target.value }))}
                        />
                      </th>
                      <th className="border-b border-border px-2 py-1.5">
                        <Input
                          aria-label="Filter Division"
                          placeholder="Search Div"
                          value={colFilters.division ?? ''}
                          onChange={(e) => setColFilters((c) => ({ ...c, division: e.target.value }))}
                        />
                      </th>
                      <th className="border-b border-border px-2 py-1.5">
                        <Input
                          aria-label="Filter Student Name"
                          placeholder="Search Name"
                          value={colFilters.name ?? ''}
                          onChange={(e) => setColFilters((c) => ({ ...c, name: e.target.value }))}
                        />
                      </th>
                      {activeFieldDefs.map((f) => (
                        <th key={f.key} className="border-b border-border px-2 py-1.5">
                          <Input
                            aria-label={`Filter ${f.label}`}
                            placeholder={`Search ${f.label}`}
                            value={colFilters[f.key] ?? ''}
                            onChange={(e) => setColFilters((c) => ({ ...c, [f.key]: e.target.value }))}
                          />
                        </th>
                      ))}
                      <th className="border-b border-border px-2 py-1.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRows.map((r, idx) => {
                      const patch = edits[r.id] ?? {};
                      const hasEdit = Object.keys(patch).length > 0;
                      const valOf = (key: string) => (key in patch ? patch[key] : r[key]);
                      return (
                        <tr key={`${r.enrollment_id}-${r.id}`} className={hasEdit ? 'bg-primary-soft/25' : 'hover:bg-background/60'}>
                          <td className="border-b border-border px-3 py-1.5 tabular text-text-secondary">{idx + 1}</td>
                          <td className="whitespace-nowrap border-b border-border px-3 py-1.5 text-text-secondary">{r.grade || '-'}</td>
                          <td className="whitespace-nowrap border-b border-border px-3 py-1.5 text-text-secondary">{r.standard || '-'}</td>
                          <td className="whitespace-nowrap border-b border-border px-3 py-1.5 text-text-secondary">{r.division || '-'}</td>
                          <td className="whitespace-nowrap border-b border-border px-3 py-1.5 font-medium text-foreground">{r.name}</td>
                          {activeFieldDefs.map((f) => {
                            const raw = valOf(f.key);
                            const str = raw == null ? '' : String(raw);
                            if (f.readOnly) {
                              return (
                                <td key={f.key} className="whitespace-nowrap border-b border-border px-3 py-1.5 text-text-secondary">
                                  {str || '-'}
                                </td>
                              );
                            }
                            if (f.type === 'dropdown') {
                              return (
                                <td key={f.key} className="min-w-[8.75rem] border-b border-border px-2 py-1.5">
                                  <Select
                                    aria-label={`${f.label} for ${r.name}`}
                                    value={str || '__none'}
                                    onValueChange={(v) => patchRow(r.id, f.key, v === '__none' ? (f.key === 'division_id' || f.key === 'house_id' ? null : '') : (f.key === 'division_id' || f.key === 'house_id' ? Number(v) : v))}
                                    options={[{ value: '__none', label: `Select ${f.label}` }, ...(f.options ?? [])]}
                                  />
                                </td>
                              );
                            }
                            if (f.type === 'date') {
                              return (
                                <td key={f.key} className="min-w-[9.0625rem] border-b border-border px-2 py-1.5">
                                  <Input
                                    type="date"
                                    aria-label={`${f.label} for ${r.name}`}
                                    value={str ? str.slice(0, 10) : ''}
                                    onChange={(e) => patchRow(r.id, f.key, e.target.value)}
                                  />
                                </td>
                              );
                            }
                            if (f.type === 'checkbox') {
                              return (
                                <td key={f.key} className="border-b border-border px-3 py-1.5">
                                  <Checkbox
                                    aria-label={`${f.label} for ${r.name}`}
                                    checked={raw === true || str === '1' || str.toLowerCase() === 'yes'}
                                    onCheckedChange={(v) => patchRow(r.id, f.key, v === true ? '1' : '0')}
                                  />
                                </td>
                              );
                            }
                            if (f.type === 'number') {
                              return (
                                <td key={f.key} className="min-w-[5.9375rem] border-b border-border px-2 py-1.5">
                                  <Input
                                    type="number"
                                    min={1}
                                    aria-label={`${f.label} for ${r.name}`}
                                    value={str}
                                    onChange={(e) => patchRow(r.id, f.key, e.target.value ? Number(e.target.value) : null)}
                                  />
                                </td>
                              );
                            }
                            return (
                              <td key={f.key} className="min-w-[8.75rem] border-b border-border px-2 py-1.5">
                                <Input
                                  aria-label={`${f.label} for ${r.name}`}
                                  maxLength={f.maxLength}
                                  value={str}
                                  onChange={(e) => patchRow(r.id, f.key, e.target.value)}
                                />
                              </td>
                            );
                          })}
                          <td className="whitespace-nowrap border-b border-border px-3 py-1.5 tabular text-support text-text-secondary">
                            {formatUpdatedOn(r.updated_on)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-center border-t border-border bg-background/50 px-4 py-3">
                <Button onClick={saveAll} disabled={dirtyCount === 0} loading={saving}>
                  <Save className="size-4" />
                  Update ({dirtyCount})
                </Button>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
