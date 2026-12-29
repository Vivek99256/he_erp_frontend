'use client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchTalentDashboard } from '@/services/talent-admin';
import { Loading } from '@/features/competency/shared';
import { nice } from './journey-dialog';

/** People & Competency > Talent Management > Talent Dashboard. */
export function TalentDashboardScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'talent-dashboard'], queryFn: fetchTalentDashboard, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  const top = Math.max(1, ...d.pipeline.map((p) => p.value));
  const tiles: [string, string | number][] = [
    ['Open positions', d.open_positions], ['Candidates', d.candidates], ['Offer acceptance', d.acceptance_rate === null ? '-' : `${d.acceptance_rate}%`],
    ['Offers to approve', d.offer_approvals], ['Jobs to approve', d.requisition_approvals], ['Onboarding', d.onboarding], ['Exits in progress', d.exits],
  ];
  const list = (title: string, empty: string, rows: { key: number; main: string; side: string }[]) => (
    <Card className="p-4">
      <h2 className="font-semibold text-navy">{title}</h2>
      {!rows.length ? <p className="pt-2 text-support text-text-secondary">{empty}</p> : (
        <ul className="divide-y divide-border">
          {rows.map((r) => <li key={r.key} className="flex justify-between gap-3 py-2"><span>{r.main}</span><span className="text-support text-text-secondary">{r.side}</span></li>)}
        </ul>
      )}
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map(([label, value]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{value}</p></Card>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold text-navy">Candidate pipeline</h2>
          {d.pipeline.map((p) => (
            <div key={p.label} className="space-y-1">
              <div className="flex justify-between text-support"><span>{nice(p.label)}</span><span className="tabular">{p.value}</span></div>
              <div className="h-2 rounded-full bg-border"><div className="h-2 rounded-full bg-primary" style={{ width: `${(p.value / top) * 100}%` }} /></div>
            </div>
          ))}
        </Card>
        {list('Upcoming interviews', 'Nothing scheduled.', d.interviews.map((i) => ({ key: i.id, main: `${i.first_name} ${i.last_name}`, side: `${fmtDate(i.interview_date)} ${i.interview_time?.slice(0, 5) ?? ''}` })))}
        {list('Joining', 'No joining dates recorded.', d.new_hires.map((h) => ({ key: h.id, main: `${h.candidate_name}${h.position ? ` · ${h.position}` : ''}`, side: fmtDate(h.joining_date) })))}
      </div>
    </div>
  );
}
