'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchProgress, fetchRoster } from '@/services/capability-progress';
import { Loading, Table, Td } from './shared';

const SOURCE: Record<string, string> = { manager: 'Manager', self: 'Self', assessment: 'Assessment' };

/** People & Competency > Capability Intelligence > Capability Progress: everyone first, then one person. */
export function CapabilityProgressScreen() {
  const [user, setUser] = React.useState<number | null>(null);
  return user === null ? <Roster onOpen={setUser} /> : <Person id={user} onBack={() => setUser(null)} />;
}

function Roster({ onOpen }: { onOpen: (id: number) => void }) {
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  const list = useQuery({ queryKey: ['live', 'progress-roster'], queryFn: fetchRoster, enabled: ready });
  const rows = (list.data ?? []).filter((p) => `${p.name} ${p.jobrole ?? ''} ${p.department ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
        <Card className="p-3"><p className="text-support text-text-secondary">People</p><p className="text-lg font-semibold tabular text-navy">{list.data?.length ?? '-'}</p></Card>
        <Card className="p-3"><p className="text-support text-text-secondary">With movement</p><p className="text-lg font-semibold tabular text-navy">{list.data ? list.data.filter((p) => p.changes > 0).length : '-'}</p></Card>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-border p-3"><Input aria-label="Search people" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, role or department…" /></div>
        {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
          : rows.length === 0 ? <EmptyState title="Nobody found" description="No employee matches that search." />
          : (
            <Table head={['Employee', 'Department', 'Ratings changed', 'Improvements', 'Competencies moved', 'Last change', '']}>
              {rows.map((p) => (
                <tr key={p.user_id}>
                  <Td><span className="font-medium text-navy">{p.name}</span><span className="block text-support text-text-secondary">{p.jobrole ?? 'No job role'}</span></Td>
                  <Td>{p.department ?? '-'}</Td>
                  <Td className="tabular">{p.changes}</Td>
                  <Td className="tabular">{p.improvements}</Td>
                  <Td className="tabular">{p.competencies_moved}</Td>
                  <Td className="whitespace-nowrap">{p.last_changed_at ? fmtDate(p.last_changed_at) : '-'}</Td>
                  <Td><Button size="sm" variant="outline" onClick={() => onOpen(p.user_id)}>View progress</Button></Td>
                </tr>
              ))}
            </Table>
          )}
      </Card>
    </div>
  );
}

function Person({ id, onBack }: { id: number; onBack: () => void }) {
  const { ready } = useLive();
  const record = useQuery({ queryKey: ['live', 'progress', id], queryFn: () => fetchProgress(id), enabled: ready });
  const d = record.data;

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All people</Button>
      {record.isError ? <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card> : !d ? <Card><Loading /></Card> : (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <h2 className="text-lg font-semibold text-navy">{d.name}</h2>
            <p className="text-sm text-text-secondary">Capability score <span className="text-lg font-semibold tabular text-navy">{d.score === null ? '-' : `${d.score}%`}</span></p>
          </Card>
          <Card className="overflow-hidden">
            {d.competencies.length === 0 ? <EmptyState title="Nothing to track yet" description="This person has no required or rated competency." /> : (
              <Table head={['Competency', 'Required', 'Level now', 'Status', 'Changes', 'Last change']}>
                {d.competencies.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-medium text-navy">{c.name}{c.mandatory && <Badge variant="neutral" className="ml-2">Required</Badge>}</Td>
                    <Td>{c.required ?? '-'}</Td>
                    <Td>{c.level ?? '-'}<span className="block text-support text-text-secondary">{c.coverage}% rated{c.self_only && ' · self only'}</span></Td>
                    <Td>{c.level === null ? <Badge variant="neutral">Not rated</Badge> : c.required === null ? <Badge variant="neutral">No target</Badge> : c.level >= c.required ? <Badge variant="success">Met</Badge> : <Badge variant="warning">Gap</Badge>}</Td>
                    <Td className="tabular">{c.changes}</Td>
                    <Td className="whitespace-nowrap">{c.last_changed_at ? fmtDate(c.last_changed_at) : '-'}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
          <Card className="overflow-hidden">
            <h3 className="border-b border-border p-3 font-semibold text-navy">Rating history</h3>
            {d.history.length === 0 ? <p className="p-4 text-sm text-text-secondary">No rating has changed since this record began.</p> : (
              <Table head={['Date', 'Competency', 'Item', 'Change', 'From', 'By']}>
                {d.history.map((h) => (
                  <tr key={h.id}>
                    <Td className="whitespace-nowrap">{fmtDate(h.changed_at)}</Td>
                    <Td>{h.competency ?? '-'}</Td>
                    <Td>{h.item}</Td>
                    <Td className="tabular">{h.old ?? 'Not rated'} → {h.new ?? 'Removed'}</Td>
                    <Td>{SOURCE[h.source] ?? h.source}</Td>
                    <Td>{h.changed_by ?? '-'}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
