'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { LazySection } from '@/components/ui/lazy-section';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import type { CustomProps } from '@/features/engine/types';
import { useLive } from '@/hooks/use-live';
import { fetchAdmissionReport } from '@/services/admission';

export function AdmissionReportsScreen(_props: CustomProps) {
  const { ready, institute_id, syear } = useLive();
  const [type, setType] = React.useState('inquiry_funnel');

  const q = useQuery({
    queryKey: ['live', 'admission-reports', institute_id, syear, type],
    queryFn: () => fetchAdmissionReport(type),
    enabled: ready,
  });

  const types = q.data?.types ?? { inquiry_funnel: 'Inquiry funnel by source' };
  const report = q.data?.report;

  const exportCsv = () => {
    if (!report || !report.rows?.length) return;
    const lines = [
      report.headings.map((h) => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...report.rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admission-${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-end justify-between gap-3 p-3.5">
        <div className="w-64">
          <Field label="Report type">
            {(a) => (
              <Select
                id={a.id}
                value={type}
                onValueChange={setType}
                options={Object.entries(types).map(([k, v]) => ({ value: k, label: String(v) }))}
              />
            )}
          </Field>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!report?.rows?.length}>
          <Download className="size-3.5" />
          Export CSV
        </Button>
      </Card>

      <LazySection minHeight={240}>
        <Card className="overflow-hidden">
          {!ready || q.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : q.isError ? (
            <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
          ) : !report || report.rows.length === 0 ? (
            <p className="p-8 text-center text-sm text-text-secondary">No data available for this report.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    {report.headings.map((h, i) => <th key={i} className="px-4 py-2.5">{h}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {report.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-background/60">
                      {row.map((cell, ci) => <td key={ci} className="px-4 py-2.5">{String(cell ?? '-')}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </LazySection>
    </div>
  );
}
