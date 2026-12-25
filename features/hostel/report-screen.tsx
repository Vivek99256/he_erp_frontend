'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { fetchAllocationReport, fetchHostelLookups, fetchRoomReport } from '@/services/hostel';

const ALL = 'all';
const Loading = () => <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;

/** Hostel report: who lives where, and which rooms are occupied or vacant for the academic year. */
export function HostelReportScreen() {
  const [tab, setTab] = React.useState<'allocation' | 'rooms'>('allocation');
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Hostel report" className="inline-flex rounded-control border border-border bg-surface p-1">
        {([['allocation', 'Residents'], ['rooms', 'Rooms']] as const).map(([k, label]) => (
          <button
            key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)}
            className={cn('rounded-control px-4 py-1.5 text-sm font-medium transition-colors', tab === k ? 'bg-primary-soft text-primary' : 'text-text-secondary hover:text-foreground')}
          >{label}</button>
        ))}
      </div>
      {tab === 'allocation' ? <ResidentsReport /> : <RoomsReport />}
    </div>
  );
}

function ResidentsReport() {
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hostel-lookups'], queryFn: fetchHostelLookups, enabled: ready });
  const [f, setF] = React.useState({ profile: ALL, hostel: ALL, gender: ALL, category: ALL, q: '' });
  const [applied, setApplied] = React.useState(f);
  const report = useQuery({
    queryKey: ['live', 'hostel-report-allocation', applied],
    queryFn: () => fetchAllocationReport({
      profile_id: applied.profile === ALL ? undefined : applied.profile, hostel_id: applied.hostel === ALL ? undefined : applied.hostel,
      gender: applied.gender === ALL ? undefined : applied.gender, category_id: applied.category === ALL ? undefined : applied.category, q: applied.q.trim() || undefined,
    }),
    enabled: ready,
  });
  const rows = report.data?.data ?? [];
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const L = lookups.data;

  return (
    <>
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="User type">{(a) => <Select {...a} value={f.profile} onValueChange={set('profile')} options={[{ value: ALL, label: 'All' }, ...(L?.profiles ?? []).map((p) => ({ value: String(p.id), label: p.name }))]} />}</Field>
          <Field label="Hostel">{(a) => <Select {...a} value={f.hostel} onValueChange={set('hostel')} options={[{ value: ALL, label: 'All hostels' }, ...(L?.hostels ?? []).map((h) => ({ value: String(h.id), label: h.name }))]} />}</Field>
          <Field label="Gender">{(a) => <Select {...a} value={f.gender} onValueChange={set('gender')} options={[{ value: ALL, label: 'All' }, { value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }]} />}</Field>
          {(L?.categories.length ?? 0) > 0 && (
            <Field label="Category">{(a) => <Select {...a} value={f.category} onValueChange={set('category')} options={[{ value: ALL, label: 'All' }, ...(L?.categories ?? []).map((c) => ({ value: String(c.id), label: c.title }))]} />}</Field>
          )}
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Name or enrolment number" />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show report</Button>
        </form>
      </Card>
      {report.data?.meta.truncated && <Alert variant="warning" title="Showing the first 3,000 residents">Narrow the report by hostel or user type to see the rest.</Alert>}
      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No residents" description="No one has a hostel room matching these filters for this academic year." />
        ) : (
          <>
            <p className="border-b border-border px-4 py-2.5 text-sm text-text-secondary">{fmtInt(rows.length)} resident{rows.length === 1 ? '' : 's'}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[60rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Resident</th><th className="px-4 py-2.5">Class or role</th><th className="px-4 py-2.5">Hostel</th>
                    <th className="px-4 py-2.5">Room</th><th className="px-4 py-2.5">Bed</th><th className="px-4 py-2.5">Locker</th><th className="px-4 py-2.5">Table</th><th className="px-4 py-2.5">Bedsheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.name}</p><p className="text-support text-text-secondary">{[r.enrollment_no, r.mobile, r.category].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.class || r.profile || '-'}</td>
                      <td className="px-4 py-2.5">{r.hostel}</td>
                      <td className="px-4 py-2.5"><p>{r.room_name}</p><p className="text-support text-text-secondary">{[r.building_name, r.floor_name].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.bed_no || '-'}</td><td className="px-4 py-2.5">{r.locker_no || '-'}</td>
                      <td className="px-4 py-2.5">{r.table_no || '-'}</td><td className="px-4 py-2.5">{r.bedsheet_no || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

function RoomsReport() {
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'hostel-lookups'], queryFn: fetchHostelLookups, enabled: ready });
  const [f, setF] = React.useState({ hostel: ALL, status: ALL });
  const [applied, setApplied] = React.useState(f);
  const report = useQuery({
    queryKey: ['live', 'hostel-report-rooms', applied],
    queryFn: () => fetchRoomReport({ hostel_id: applied.hostel === ALL ? undefined : applied.hostel, status: applied.status === ALL ? undefined : applied.status }),
    enabled: ready,
  });
  const rows = report.data?.data ?? [];
  const m = report.data?.meta;

  return (
    <>
      {m && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[['Rooms', m.rooms], ['Occupied rooms', m.occupied_rooms], ['Vacant rooms', m.vacant_rooms]].map(([label, v]) => (
            <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="mt-1 text-2xl font-semibold text-navy tabular">{fmtInt(Number(v))}</p></Card>
          ))}
        </div>
      )}
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Hostel">{(a) => <Select {...a} value={f.hostel} onValueChange={(v) => setF((s) => ({ ...s, hostel: v }))} options={[{ value: ALL, label: 'All hostels' }, ...(lookups.data?.hostels ?? []).map((h) => ({ value: String(h.id), label: h.name }))]} />}</Field>
          <Field label="Rooms">{(a) => <Select {...a} value={f.status} onValueChange={(v) => setF((s) => ({ ...s, status: v }))} options={[{ value: ALL, label: 'All rooms' }, { value: 'vacant', label: 'Vacant only' }, { value: 'occupied', label: 'Occupied only' }]} />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show rooms</Button>
        </form>
      </Card>
      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No rooms" description="No room matches these filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr><th className="px-4 py-2.5">Room</th><th className="px-4 py-2.5">Floor</th><th className="px-4 py-2.5">Building</th><th className="px-4 py-2.5">Hostel</th><th className="px-4 py-2.5 text-right">Residents</th><th className="px-4 py-2.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{r.room_name}</td><td className="px-4 py-2.5">{r.floor_name}</td><td className="px-4 py-2.5">{r.building_name}</td>
                    <td className="px-4 py-2.5">{r.hostel}{r.hostel_type ? <span className="text-support text-text-secondary"> ({r.hostel_type})</span> : null}</td>
                    <td className="px-4 py-2.5 text-right">{r.occupants}</td>
                    <td className="px-4 py-2.5">{r.occupants > 0 ? <Badge variant="info">Occupied</Badge> : <Badge variant="neutral">Vacant</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
