'use client';
import * as React from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Award, Crown, Medal, RefreshCw, Sparkles, Trophy, Users } from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchLbFilterOptions, fetchLbRankings, fetchLeaderBoard, type LbRanking } from '@/services/lms-leaderboard';
import { cn } from '@/lib/utils';

const ALL = 'all';
const points = (n: number) => n.toLocaleString('en-IN');

/** Top three on a podium: second, first (raised), third. */
function Podium({ toppers }: { toppers: LbRanking[] }) {
  const order = [
    { entry: toppers[1], label: '2nd', pad: 'sm:mt-6' },
    { entry: toppers[0], label: '1st', pad: '' },
    { entry: toppers[2], label: '3rd', pad: 'sm:mt-10' },
  ];
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Crown className="size-4 text-warning" aria-hidden />Top performers</CardTitle></CardHeader>
      <ol className="stagger grid grid-cols-1 gap-3 p-5 pt-2 sm:grid-cols-3">
        {order.map(({ entry, label, pad }) => entry ? (
          <li key={label} className={cn('flex flex-col items-center gap-2 rounded-card border border-border px-4 py-5 text-center', pad, entry.isCurrentUser && 'border-primary bg-primary-soft')}>
            <Avatar name={entry.name} src={entry.avatarUrl} size="lg" />
            <Badge variant={label === '1st' ? 'warning' : 'neutral'}>{label}</Badge>
            <p className="line-clamp-2 text-sm font-semibold text-navy">{entry.name}</p>
            <p className="tabular text-sm font-bold text-primary">{points(entry.points)} pts</p>
            {entry.isCurrentUser && <span className="text-support text-text-secondary">That is you</span>}
          </li>
        ) : (
          <li key={label} className={cn('flex items-center justify-center rounded-card border border-dashed border-border px-4 py-8 text-center text-support text-text-secondary', pad)}>
            Position {label} is open
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function LeaderboardScreen() {
  const { ready, institute_id, syear: headerYear, term_id } = useLive();
  const scope = [institute_id, headerYear, term_id];
  const [year, setYear] = React.useState(ALL);
  const [standard, setStandard] = React.useState(ALL);
  const [moduleName, setModuleName] = React.useState(ALL);
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(20);
  const pick = (v: string) => (v === ALL ? undefined : v);
  React.useEffect(() => { setStandard(ALL); setPage(0); }, [institute_id, headerYear, term_id]);

  const summary = useQuery({ queryKey: ['live', 'lms-lb-summary', scope, year], queryFn: () => fetchLeaderBoard(pick(year)), enabled: ready });
  const filters = useQuery({ queryKey: ['live', 'lms-lb-filters', scope], queryFn: fetchLbFilterOptions, enabled: ready });
  const rankings = useQuery({
    queryKey: ['live', 'lms-lb-rankings', scope, year, standard, moduleName, page, pageSize],
    queryFn: () => fetchLbRankings({ syear: pick(year), standardId: pick(standard), moduleName: pick(moduleName), page: page + 1, perPage: pageSize }),
    enabled: ready, placeholderData: keepPreviousData,
  });

  const board = summary.data;
  const options = filters.data;
  const rows = rankings.data?.items ?? [];
  const max = Math.max(1, ...rows.map((r) => r.points));
  const loading = !ready || summary.isLoading;
  const semester = board?.standardName ? `Semester ${board.standardName}${board.sectionName ? ` · Division ${board.sectionName}` : ''}` : '';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Points earned across learning activities, and how the semester is placed.</p>
        <div className="flex flex-wrap items-center gap-2">
          {!!options?.syears.length && (
            <Select aria-label="Academic year" className="w-44" value={year} onValueChange={(v) => { setYear(v); setPage(0); }}
              options={[{ value: ALL, label: 'Current year' }, ...options.syears.map((y) => ({ value: String(y), label: String(y) }))]} />
          )}
          <Button variant="outline" onClick={() => { summary.refetch(); filters.refetch(); rankings.refetch(); }} loading={summary.isFetching && !summary.isLoading}>
            <RefreshCw aria-hidden />Refresh
          </Button>
        </div>
      </div>

      {summary.error ? <Card><ErrorState description={(summary.error as Error).message} onRetry={() => summary.refetch()} /></Card> : (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard loading={loading} title="My points" value={points(board?.totalPoints ?? 0)} icon={<Award />} description={board?.syear ? `Academic year ${board.syear}` : ''} />
          <KpiCard loading={loading} title="Semester rank" value={board?.rank ? `#${board.rank}` : '—'} icon={<Trophy />} description={board?.classSize ? `Out of ${board.classSize} ranked students` : 'No ranked students yet'} />
          <KpiCard loading={loading} title="Medal" value={board?.medal ?? '—'} icon={<Medal />} description={semester} />
        </div>
      )}

      {!!board?.toppers.length && <Podium toppers={board.toppers} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-border"><CardTitle className="flex items-center gap-2"><Sparkles className="size-4 text-primary" aria-hidden />How I earned my points</CardTitle></CardHeader>
          {loading ? (
            <div className="space-y-3 p-5"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          ) : board?.modules.length ? (
            <ul className="divide-y divide-border">
              {board.modules.map((m) => (
                <li key={m.moduleName} className="space-y-2 px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy">{m.label}</p>
                      <p className="truncate text-support text-text-secondary">{m.description || `${m.entries.length} activity record(s)`}</p>
                    </div>
                    <span className="tabular shrink-0 text-sm font-bold text-navy">{m.points > 0 ? '+' : ''}{m.points}</span>
                  </div>
                  <Progress value={board.totalPoints > 0 ? Math.round((Math.abs(m.points) / board.totalPoints) * 100) : 0} tone={m.points < 0 ? 'danger' : 'primary'} label={`${m.label} share of points`} />
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No points recorded yet" description="Points appear here once activity is credited for the selected academic year." />}
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex-wrap items-center border-b border-border">
            <CardTitle className="flex items-center gap-2"><Users className="size-4 text-primary" aria-hidden />Semester ranking</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {!!options && (
                <Select aria-label="Semester" className="w-44" value={standard} onValueChange={(v) => { setStandard(v); setPage(0); }}
                  options={[{ value: ALL, label: 'All semesters' }, ...options.standards.map((s) => ({ value: String(s.id), label: s.name }))]} />
              )}
              {!!options?.modules.length && (
                <Select aria-label="Activity" className="w-44" value={moduleName} onValueChange={(v) => { setModuleName(v); setPage(0); }}
                  options={[{ value: ALL, label: 'All activities' }, ...options.modules]} />
              )}
            </div>
          </CardHeader>
          {rankings.error ? <ErrorState description={(rankings.error as Error).message} onRetry={() => rankings.refetch()} />
            : !ready || rankings.isLoading ? <div className="space-y-2 p-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
              : rows.length === 0 ? <EmptyState title="No leaderboard data available" description="Nothing has been credited for this semester and academic year yet. Try another year, or configure points in Leader Board Master." />
                : (
                  <>
                    <ul className="divide-y divide-border">
                      {rows.map((r) => (
                        <li key={r.userId} className={cn('flex items-center gap-3 px-5 py-2.5', r.isCurrentUser ? 'bg-primary-soft' : 'hover:bg-background/60')}>
                          <span className={cn('tabular flex size-7 shrink-0 items-center justify-center rounded-full text-support font-bold', r.rank <= 3 ? 'bg-warning/10 text-warning-fg' : 'bg-background text-text-secondary')}>{r.rank}</span>
                          <Avatar name={r.name} src={r.avatarUrl} size="sm" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="truncate text-sm font-medium text-navy">{r.name}{r.isCurrentUser && <span className="ml-1.5 text-support font-semibold text-primary">you</span>}</p>
                            <Progress className="h-1 max-w-56" value={Math.max(4, Math.round((r.points / max) * 100))} label={`${r.name} points`} />
                          </div>
                          <span className="tabular shrink-0 text-sm font-semibold text-navy">{points(r.points)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="border-t border-border">
                      <Pagination page={page} pageCount={rankings.data?.lastPage ?? 1} pageSize={pageSize} total={rankings.data?.total ?? 0} sizes={[10, 20, 50]}
                        onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(0); }} />
                    </div>
                  </>
                )}
        </Card>
      </div>
    </div>
  );
}
