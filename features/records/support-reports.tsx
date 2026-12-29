'use client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchRecordsOf, type Row } from '@/services/records';
import { Loading, Table, Td } from '@/features/competency/shared';

/** Support > Reports: tickets by status and priority. */
export function SupportReportsScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'records', 'tickets'], queryFn: () => fetchRecordsOf('tickets'), enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const rows: Row[] = q.data.rows;
  const values = (key: string) => q.data!.fields.find((f) => f.key === key)?.options?.map((o) => o.value) ?? [];
  const priorities = values('priority');

  return (
    <Card className="overflow-hidden">
      <h2 className="border-b border-border p-3 font-semibold text-navy">Tickets by status and priority</h2>
      {!rows.length ? <EmptyState title="No tickets yet" description="" /> : (
        <Table head={['Status', ...priorities, 'Total']}>
          {values('status').map((s) => (
            <tr key={s}>
              <Td><span className="font-medium text-navy">{s}</span></Td>
              {priorities.map((p) => <Td key={p} className="tabular">{rows.filter((r) => r.status === s && r.priority === p).length}</Td>)}
              <Td className="tabular font-semibold">{rows.filter((r) => r.status === s).length}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
