'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { fetchInternshipRecords, type InternshipRecordRow } from '@/services/internships';
import { CompletionPanel, EvaluationPanel, LogbookPanel, VivaPanel } from './record-panels';
import type { CustomProps } from '@/features/engine/types';

function RecordScopedShell({
  children,
}: {
  children: (record: InternshipRecordRow, refetchList: () => void) => React.ReactNode;
}) {
  const { ready, institute_id, syear } = useLive();
  const listQuery = useQuery({
    queryKey: ['live', 'internships', 'records', institute_id, syear],
    queryFn: () => fetchInternshipRecords(),
    enabled: ready,
  });
  const records = listQuery.data ?? [];
  const [selectedId, setSelectedId] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!selectedId && records[0]) setSelectedId(records[0].id);
  }, [records, selectedId]);

  if (!ready || listQuery.isLoading) return <Skeleton className="h-56 w-full rounded-card" />;
  if (records.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold text-navy">No active internship records</p>
        <p className="mt-1 text-support text-text-secondary">Allocate an internship application first to create a record.</p>
      </Card>
    );
  }

  const active = records.find((r) => r.id === selectedId) ?? records[0];

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="min-w-[16.25rem] flex-1 max-w-md">
          <Select
            aria-label="Choose internship record"
            value={String(active.id)}
            onValueChange={(v) => setSelectedId(Number(v))}
            options={records.map((r) => ({
              value: String(r.id),
              label: `${r.student_name} — ${r.company_name} (${r.type_name})`,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info">{active.type_name}</Badge>
          <Badge variant="neutral" className="capitalize">{active.lifecycle_status.replace('_', ' ')}</Badge>
        </div>
      </Card>
      {children(active, () => { listQuery.refetch(); })}
    </div>
  );
}

/** INS-073 Standalone Logbook / Weekly Diary tab. */
export function InternshipLogbookScreen(_props: CustomProps) {
  return <RecordScopedShell>{(rec) => <LogbookPanel record={rec} />}</RecordScopedShell>;
}

/** INS-074 Standalone Policy-Driven Evaluation tab. */
export function InternshipEvaluationScreen(_props: CustomProps) {
  return <RecordScopedShell>{(rec) => <EvaluationPanel record={rec} />}</RecordScopedShell>;
}

/** INS-075 Standalone Report & Viva tab. */
export function InternshipVivaScreen(_props: CustomProps) {
  return <RecordScopedShell>{(rec) => <VivaPanel record={rec} />}</RecordScopedShell>;
}

/** INS-076 Standalone Completion & Credit tab. */
export function InternshipCompletionScreen(_props: CustomProps) {
  return <RecordScopedShell>{(rec, refetchList) => <CompletionPanel record={rec} onCompleted={refetchList} />}</RecordScopedShell>;
}
