'use client';
import * as React from 'react';
import { ArrowLeft, FileSpreadsheet, FileText } from 'lucide-react';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE, type AcademicScopeValue } from '@/components/filters/academic-scope-selects';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/pickers';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Stat } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { rows, view, type Cell, type ReportList, type ReportShow } from '@/services/placement';
import { columnsFrom, Gate, saveDownload, toOptions, usePlacementQuery, words } from './common';

const ALL = '__all';
const LABELS: Record<string, string> = { season_id: 'Season', passing_year: 'Passing year', placed: 'Placed or not', status: 'Status', drive_id: 'Drive', company_id: 'Company', from: 'From', to: 'To' };

export function PlacementReportsScreen() {
  const [open, setOpen] = React.useState<string | null>(null);
  const list = usePlacementQuery(['reports'], () => view<ReportList>('reports'));
  if (open) return <Report name={open} onBack={() => setOpen(null)} />;
  return (
    <Gate q={list}>
      {({ data }) => (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(data.reports).map(([key, r]) => (
            <li key={key}>
              <button type="button" onClick={() => setOpen(key)} className="h-full w-full rounded-card border border-border bg-surface p-4 text-left transition-colors hover:border-primary">
                <p className="text-sm font-semibold text-navy">{r.title}</p>
                <p className="mt-1 text-support text-text-secondary">{r.description}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Gate>
  );
}

function Report({ name, onBack }: { name: string; onBack: () => void }) {
  const { institute_id, syear, term_id } = useLive();
  const [filters, setFilters] = React.useState<Record<string, string>>({});
  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  // another institute, year or term has its own seasons and courses
  React.useEffect(() => { setFilters({}); setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  const params = { ...filters, standard_id: scope.standardId };
  const meta = usePlacementQuery(['report', name, JSON.stringify(params)], () => view<ReportShow>(`reports/${name}`, params));
  const data = usePlacementQuery(['report-rows', name, JSON.stringify(params)], () => rows<Record<string, Cell>>(`reports/${name}/data`, params));
  const set = (key: string, v: string) => setFilters((f) => ({ ...f, [key]: v === ALL ? '' : v }));

  // the last loaded answer keeps the filter row in place while a new one is on its way
  const [shown, setShown] = React.useState<ReportShow | null>(null);
  React.useEffect(() => { if (meta.data) setShown(meta.data.data); }, [meta.data]);

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All reports</Button>
      {!shown ? <Gate q={meta}>{() => null}</Gate> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-section text-navy">{shown.def.title}</h2><p className="text-sm text-text-secondary">{shown.def.description}</p></div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => void saveDownload(`reports/${name}/export/excel`, params)}><FileSpreadsheet />Excel</Button>
              <Button variant="outline" onClick={() => void saveDownload(`reports/${name}/export/pdf`, params)}><FileText />PDF</Button>
            </div>
          </div>
          {shown.def.filters.length > 0 && (
            <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
              {shown.def.filters.map((key) => {
                if (key === 'standard_id') return <AcademicScopeSelects key={key} value={scope} onChange={setScope} showDivision={false} allLabels={{ grade: 'All sections', standard: 'All semesters' }} />;
                const label = LABELS[key] ?? words(key);
                return (
                  <Field key={key} label={label}>
                    {(a) => {
                      if (key === 'from' || key === 'to') return <DatePicker {...a} value={filters[key] || undefined} onValueChange={(v) => set(key, v)} />;
                      if (key === 'passing_year') return <Input {...a} type="number" placeholder="All years" value={filters[key] ?? ''} onChange={(e) => set(key, e.target.value)} />;
                      return <Select {...a} value={filters[key] || ALL} onValueChange={(v) => set(key, v)} options={[{ value: ALL, label: 'All' }, ...toOptions(shown.options[key])]} />;
                    }}
                  </Field>
                );
              })}
            </div>
          )}
          {shown.summary && !Array.isArray(shown.summary) && Object.keys(shown.summary).length > 0 && (
            <div className="grid gap-3 sm:grid-cols-4">{Object.entries(shown.summary).map(([k, v]) => <Stat key={k} label={k} value={String(v ?? '-')} />)}</div>
          )}
          <EnterpriseDataTable<Record<string, Cell>>
            columns={columnsFrom<Record<string, Cell>>(shown.columns)}
            data={data.data?.data ?? []}
            loading={data.busy}
            error={data.error ? (data.error as Error).message : null}
            onRetry={() => data.refetch()}
            pageSizes={[25, 50, 100]}
            exportName={shown.def.title}
            emptyTitle="No records"
            emptyDescription="Nothing matches these filters."
          />
        </>
      )}
    </div>
  );
}
