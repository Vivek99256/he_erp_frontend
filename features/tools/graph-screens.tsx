'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchGraph, type Graph } from '@/services/tools';
import { Loading, Table, Td } from '@/features/competency/shared';

export type View = 'health' | 'relationships' | 'brain';

/** The Knowledge Graph screens, read from job roles, the competencies they need and what each competency holds. */
export function GraphScreen({ view }: { view: View }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', 'graph'], queryFn: fetchGraph, enabled: ready });
  const [search, setSearch] = React.useState('');
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const g: Graph = q.data;
  const roleName = new Map(g.roles.map((r) => [r.id, r.name]));
  const competencyName = new Map(g.competencies.map((c) => [c.id, c.name]));
  const needle = search.trim().toLowerCase();
  const tiles = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Object.entries(view === 'brain' ? { 'Job roles': g.roles.length, Competencies: g.competencies.length, 'Role to competency links': g.links.length, 'Items inside competencies': g.competencies.reduce((n, c) => n + c.items, 0) } : g.health).map(([label, value]) => (
        <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="tabular text-2xl font-semibold text-navy">{value}</p></Card>
      ))}
    </div>
  );

  // [name, what it connects to]
  const rows: [string, string[]][] = view === 'health'
    ? [
      ['Job roles with no competency', g.roles.filter((r) => !g.links.some((l) => l.jobrole_id === r.id)).map((r) => r.name)],
      ['Competencies no role asks for', g.competencies.filter((c) => !g.links.some((l) => l.competency_id === c.id)).map((c) => c.name)],
      ['Competencies with nothing inside', g.competencies.filter((c) => !c.items).map((c) => c.name)],
    ]
    : view === 'relationships'
      ? g.roles.map((r) => [r.name, g.links.filter((l) => l.jobrole_id === r.id).map((l) => `${competencyName.get(l.competency_id) ?? '?'}${l.required_proficiency ? ` (level ${l.required_proficiency})` : ''}`)])
      : g.competencies.map((c) => [`${c.name} · ${c.items} item(s)`, g.links.filter((l) => l.competency_id === c.id).map((l) => roleName.get(l.jobrole_id) ?? '?')]);
  const shown = rows.filter(([name, list]) => `${name} ${list.join(' ')}`.toLowerCase().includes(needle));
  const head = view === 'health' ? ['Gap', 'Which ones'] : view === 'relationships' ? ['Job role', 'Competencies it needs'] : ['Competency', 'Job roles that ask for it'];

  return (
    <div className="space-y-4">
      {tiles}
      <Card className="overflow-hidden">
        <div className="border-b border-border p-3"><Input aria-label="Search" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" /></div>
        {!shown.length ? <EmptyState title="Nothing to show" description="Add job roles and competencies first." /> : (
          <Table head={head}>
            {shown.map(([name, list], i) => (
              <tr key={i}><Td className="w-72 font-medium text-navy">{name}</Td><Td>{list.length ? list.join(', ') : '-'}</Td></tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
