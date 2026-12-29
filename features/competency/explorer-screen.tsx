'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Network, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchExplorerRoles, fetchRoleNeeds, type RoleNeeds } from '@/services/competency';
import { cn } from '@/lib/utils';
import { kindLabel } from './competency-dialog';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const levelLabel = (level: number | null, names: string[]) => (level === null ? 'No level set' : `Level ${level} · ${names[level - 1] ?? ''}`);

/** People & Competency > Capability Intelligence > Role Explorer. */
export function RoleExplorerScreen() {
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  // The role is kept in the address (?role=), so a page can be shared or reloaded.
  const [role, setRole] = React.useState<number | null>(() => (typeof window === 'undefined' ? null : Number(new URLSearchParams(window.location.search).get('role')) || null));
  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 250); return () => clearTimeout(t); }, [search]);
  const pick = (id: number) => {
    setRole(id);
    const url = new URL(window.location.href); url.searchParams.set('role', String(id));
    window.history.replaceState(null, '', url);
  };
  const roles = useQuery({ queryKey: ['live', 'explorer-roles', term], queryFn: () => fetchExplorerRoles(term), enabled: ready, gcTime: 0 });
  const needs = useQuery({ queryKey: ['live', 'explorer-needs', role], queryFn: () => fetchRoleNeeds(role as number), enabled: ready && role !== null, gcTime: 0 });

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Card className="h-fit overflow-hidden">
        <div className="border-b border-border p-3"><Input aria-label="Search job roles" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job roles…" /></div>
        <div className="max-h-[34rem] divide-y divide-border overflow-y-auto">
          {roles.isError ? <ErrorState description={(roles.error as Error).message} onRetry={() => roles.refetch()} />
            : !roles.data ? <div className="space-y-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            : roles.data.length === 0 ? <p className="px-4 py-8 text-sm text-text-secondary">{term ? 'No job role matches that search.' : 'No job roles yet. Add designations in HRMS.'}</p>
            : roles.data.map((r) => (
              <button key={r.id} type="button" aria-pressed={role === r.id} onClick={() => pick(r.id)} className={cn('flex w-full flex-col px-4 py-2.5 text-left hover:bg-background', role === r.id && 'bg-primary/10')}>
                <span className="truncate text-sm font-medium text-navy">{r.name}</span>
                <span className="text-support text-text-secondary">{plural(r.competencies, 'competency', 'competencies')}</span>
              </button>
            ))}
        </div>
      </Card>

      <div className="min-w-0 space-y-4">
        {role === null ? <Card><EmptyState icon={<Network className="size-11" strokeWidth={1.5} />} title="Pick a job role" description="Choose a role on the left to see what it needs." /></Card>
          : needs.isError ? <Card><ErrorState description={(needs.error as Error).message} onRetry={() => needs.refetch()} /></Card>
          : !needs.data ? <Skeleton className="h-64 w-full" />
          : <Needs data={needs.data} />}
      </div>
    </div>
  );
}

function Needs({ data }: { data: RoleNeeds }) {
  const { role, requirements, groups, counts, level_names: names, not_counted } = data;
  const withoutItems = requirements.filter((r) => r.item_count === 0);
  return (
    <>
      <Card className="p-4">
        <p className="text-support text-text-secondary">Job role</p>
        <h2 className="text-card-title text-navy">{role.name}</h2>
        {role.description && <p className="text-support text-text-secondary">{role.description}</p>}
      </Card>

      {requirements.length > 0 && (
        <Card className="overflow-hidden">
          <h3 className="border-b border-border px-4 py-3 text-sm font-semibold text-navy">Competencies required</h3>
          <ul className="divide-y divide-border">
            {requirements.map((r) => (
              <li key={r.competency_id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span className="text-sm text-navy">{r.name}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-support text-text-secondary">{plural(r.item_count, 'item')}</span>
                  {r.is_mandatory && <Badge variant="warning">Mandatory</Badge>}
                  <Badge variant="neutral">{levelLabel(r.level, names)}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="space-y-4 p-4">
        <div>
          <h3 className="text-sm font-semibold text-navy">What this role needs</h3>
          <p className="text-support text-text-secondary">Worked out from the requirements saved for this role. To change them, use Frameworks &amp; Requirements.</p>
        </div>
        {requirements.length === 0 ? <p className="text-sm">This role has no requirements yet, so there is nothing to break down.</p> : (
          <>
            <p className="text-sm">
              {plural(counts.items, 'item')} from {plural(counts.competencies, 'competency', 'competencies')}
              {counts.shared_items > 0 && `, ${counts.shared_items} of them shared by more than one competency`}
            </p>
            {withoutItems.length > 0 && <p className="text-support text-text-secondary">No items recorded yet for: {withoutItems.map((r) => r.name).join(', ')}.</p>}
            {groups.map((g) => (
              <div key={g.kind}>
                <h4 className="mb-1.5 text-sm font-semibold text-navy">{kindLabel(g.kind)} <span className="text-support font-medium text-text-secondary">{g.items.length}</span></h4>
                {g.items.length === 0 ? <p className="text-sm text-text-secondary">None recorded</p> : (
                  <ul className="space-y-1.5">
                    {g.items.map((item) => (
                      <li key={item.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                        <span className="text-sm text-navy">{item.name}</span>
                        <span className="flex flex-wrap items-center justify-end gap-2">
                          {item.competencies.map((c) => <span key={c.competency_id} className="inline-flex items-center gap-1.5 text-support text-text-secondary">{c.name}<Badge variant="neutral">{levelLabel(c.level, names)}</Badge></span>)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </>
        )}
        {not_counted > 0 && <p className="text-support text-text-secondary">{plural(not_counted, 'requirement')} name a competency that no longer exists, so not counted.</p>}
      </Card>
    </>
  );
}
