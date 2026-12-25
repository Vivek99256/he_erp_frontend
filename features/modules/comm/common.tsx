'use client';
import * as React from 'react';
import { EMPTY_ACADEMIC_SCOPE, AcademicScopeSelects, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { Card } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { CheckList, SCOPE_ALL, useExamScope } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { divisionsForStandard, useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import type { Upload } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';

export { HEAD, Loading, TABLE, TD, TH };

export const readUpload = (file: File) => new Promise<Upload>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve({ file_name: file.name, content: String(r.result).split(',')[1] ?? '' });
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

export const MB = 1048576;
export const FILE_INPUT = 'block w-full text-sm file:mr-3 file:rounded-control file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-foreground';

/** Server field errors -> { field: message }; also shows the toast. */
export function saveError(err: unknown, setErrors: (e: Record<string, string>) => void, title = 'Not saved') {
  if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, x]) => [k, x[0]])));
  toast.error(title, (err as Error).message);
}

/** List filters in the header's scope: search, Section > Semester > Division and page; all reset when the header changes. */
export function useListState() {
  const { ready, institute_id, syear, term_id } = useLive();
  const { scope, setScope } = useExamScope();
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  React.useEffect(() => { setPage(1); }, [term, scope, institute_id, syear, term_id]);
  return {
    ready, institute_id, syear, term_id, scope, setScope, search, setSearch, page, setPage, size, setSize,
    params: { q: term || undefined, grade_id: scope.gradeId || undefined, standard_id: scope.standardId || undefined, division_id: scope.divisionId || undefined, page, per_page: size },
    filtered: !!(term || scope.gradeId || scope.standardId || scope.divisionId),
  };
}

export function ListFilters({ scope, onScope, search, onSearch, placeholder, children, action }: {
  scope?: AcademicScopeValue; onScope?: (v: AcademicScopeValue) => void; search?: string; onSearch?: (v: string) => void; placeholder?: string; children?: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
        {scope && onScope && <AcademicScopeSelects value={scope} onChange={onScope} allLabels={SCOPE_ALL} fieldClassName="w-52 max-w-full" />}
        {children}
        {onSearch && <div className="w-64 max-w-full"><SearchInput aria-label={placeholder ?? 'Search'} placeholder={placeholder ?? 'Search'} value={search ?? ''} onChange={(e) => onSearch(e.target.value)} onClear={() => onSearch('')} /></div>}
      </div>
      {action}
    </div>
  );
}

type Meta = { last_page: number; total: number };

/** Loading / error / empty / table with server pagination. */
export function ListCard<T>({ query, rows, meta, head, row, empty, filtered, list, minWidth = 'min-w-[48rem]' }: {
  query: { isLoading: boolean; error: unknown; refetch: () => unknown }; rows?: T[]; meta?: Meta; head: React.ReactNode; row: (r: T) => React.ReactNode;
  empty: { title: string; description?: string }; filtered?: boolean; list: { ready: boolean; page: number; setPage: (n: number) => void; size: number; setSize: (n: number) => void }; minWidth?: string;
}) {
  if (query.error) return <ErrorState description={(query.error as Error).message} onRetry={() => query.refetch()} />;
  if (!list.ready || query.isLoading || !rows || !meta) return <Loading />;
  if (rows.length === 0) return <Card><EmptyState title={filtered ? 'Nothing matches' : empty.title} description={filtered ? 'Try a different search or class.' : empty.description} /></Card>;
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className={`${TABLE} ${minWidth}`}>
          <thead className={HEAD}><tr>{head}</tr></thead>
          <tbody className="divide-y divide-border">{rows.map(row)}</tbody>
        </table>
      </div>
      <Pagination page={list.page - 1} pageCount={meta.last_page} pageSize={list.size} total={meta.total} onPageChange={(p) => list.setPage(p + 1)} onPageSizeChange={(n) => { list.setSize(n); list.setPage(1); }} sizes={[25, 50, 100]} />
    </Card>
  );
}

export interface Targets { scope: AcademicScopeValue; divisions: number[] }
export const EMPTY_TARGETS: Targets = { scope: EMPTY_ACADEMIC_SCOPE, divisions: [] };

/** Section > Semester, then one or more of the semester's divisions: who a circular, schedule or gallery item is for. */
export function ClassTargets({ value, onChange, errors }: { value: Targets; onChange: (t: Targets) => void; errors: Record<string, string> }) {
  const academics = useAcademicLookups();
  const data = academics.data;
  const divisions = value.scope.standardId ? divisionsForStandard(data?.divisions ?? [], data?.std_div_map ?? [], value.scope.standardId) : [];
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={value.scope} onChange={(scope) => onChange({ scope, divisions: [] })} showDivision={false} required={{ standard: true }} allLabels={{ grade: 'All sections', standard: 'Choose a semester' }} />
      </div>
      {errors.standard_id && <p role="alert" className="text-support text-danger-fg">{errors.standard_id}</p>}
      {value.scope.standardId
        ? <CheckList label="Divisions" items={divisions.map((d) => ({ id: d.id, name: d.name }))} selected={value.divisions} onChange={(ids) => onChange({ ...value, divisions: ids })} />
        : <p className="text-support text-text-secondary">Choose a semester to pick its divisions.</p>}
      {errors.division_ids && <p role="alert" className="text-support text-danger-fg">{errors.division_ids}</p>}
    </div>
  );
}

/** Checks the class choice before sending; returns the body part or null after setting the errors. */
export function targetBody(t: Targets, bad: Record<string, string>) {
  if (!t.scope.standardId) bad.standard_id = 'Choose a semester.';
  else if (t.divisions.length === 0) bad.division_ids = 'Choose at least one division.';
  return { standard_id: Number(t.scope.standardId), division_ids: t.divisions };
}
