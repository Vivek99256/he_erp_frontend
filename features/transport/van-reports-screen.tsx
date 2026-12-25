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
import { fetchTransportLookups, fetchVanSummary, fetchVanWise } from '@/services/transport';

const ALL = 'all';

function Loading() {
  return <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>;
}

/** Students on each vehicle for pickup or drop, with driver and conductor. */
export function VanWiseReportScreen() {
  const { ready } = useLive();
  const lookups = useQuery({ queryKey: ['live', 'transport-lookups'], queryFn: fetchTransportLookups, enabled: ready });
  const [f, setF] = React.useState({ direction: 'pickup', shift: ALL, bus: ALL, route: ALL, stop: ALL, q: '' });
  const [applied, setApplied] = React.useState(f);

  const report = useQuery({
    queryKey: ['live', 'transport-van-wise', applied],
    queryFn: () => fetchVanWise({
      direction: applied.direction as 'pickup' | 'drop',
      shift_id: applied.shift === ALL ? undefined : applied.shift,
      bus_id: applied.bus === ALL ? undefined : applied.bus,
      route_id: applied.route === ALL ? undefined : applied.route,
      stop_id: applied.stop === ALL ? undefined : applied.stop,
      q: applied.q.trim() || undefined,
    }),
    enabled: ready,
  });

  const opt = (all: string, items: { value: string; label: string }[]) => [{ value: ALL, label: all }, ...items];
  const rows = report.data?.data ?? [];
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={(e) => { e.preventDefault(); setApplied(f); }} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Trip">{(a) => <Select {...a} value={f.direction} onValueChange={set('direction')} options={[{ value: 'pickup', label: 'Pickup (morning)' }, { value: 'drop', label: 'Drop (afternoon)' }]} />}</Field>
          <Field label="Shift">{(a) => <Select {...a} value={f.shift} onValueChange={set('shift')} options={opt('All shifts', (lookups.data?.shifts ?? []).map((s) => ({ value: String(s.id), label: s.shift_title })))} />}</Field>
          <Field label="Vehicle">{(a) => <Select {...a} value={f.bus} onValueChange={set('bus')} options={opt('All vehicles', (lookups.data?.vehicles ?? []).map((v) => ({ value: String(v.id), label: `${v.title} (${v.vehicle_number})` })))} />}</Field>
          <Field label="Route">{(a) => <Select {...a} value={f.route} onValueChange={set('route')} options={opt('All routes', (lookups.data?.routes ?? []).map((r) => ({ value: String(r.id), label: r.route_name })))} />}</Field>
          <Field label="Stop">{(a) => <Select {...a} value={f.stop} onValueChange={set('stop')} options={opt('All stops', (lookups.data?.stops ?? []).map((s) => ({ value: String(s.id), label: s.stop_name })))} />}</Field>
          <Field label="Search" className="lg:col-span-2">{(a) => <Input {...a} value={f.q} onChange={(e) => setF((s) => ({ ...s, q: e.target.value }))} placeholder="Name or enrolment number" />}</Field>
          <Button type="submit"><Search className="size-3.5" />Show report</Button>
        </form>
      </Card>

      {report.data?.meta.truncated && <Alert variant="warning" title="Showing the first 3,000 students">Narrow the report by vehicle, route or stop to see the rest.</Alert>}

      <Card className="overflow-hidden">
        {!ready || report.isLoading ? <Loading /> : report.isError ? (
          <ErrorState description={(report.error as Error).message} onRetry={() => report.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No students on transport" description="No student matches these filters for this academic year." />
        ) : (
          <>
            <p className="border-b border-border px-4 py-2.5 text-sm text-text-secondary">{fmtInt(rows.length)} student{rows.length === 1 ? '' : 's'}</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    <th className="px-4 py-2.5">Student</th><th className="px-4 py-2.5">Class</th><th className="px-4 py-2.5">Vehicle</th>
                    <th className="px-4 py-2.5">Stop</th><th className="px-4 py-2.5">Driver</th><th className="px-4 py-2.5">Conductor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.name}</p><p className="text-support text-text-secondary">{[r.enrollment_no, r.mobile].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.class || '-'}</td>
                      <td className="px-4 py-2.5"><p>{r.bus}</p><p className="text-support text-text-secondary">{[r.vehicle_number, r.shift].filter(Boolean).join(' · ')}</p></td>
                      <td className="px-4 py-2.5">{r.stop}</td>
                      <td className="px-4 py-2.5"><p>{r.driver || '-'}</p>{r.driver_mobile && <p className="text-support text-text-secondary">{r.driver_mobile}</p>}</td>
                      <td className="px-4 py-2.5">{r.conductor || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

/** Seats used and free on every vehicle. */
export function VanSummaryScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'transport-van-summary'], queryFn: fetchVanSummary, enabled: ready });
  const rows = q.data?.data ?? [];
  const m = q.data?.meta;

  return (
    <div className="space-y-4">
      {m && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[['Vehicles', m.vehicles], ['Total seats', m.capacity], ['Pickup riders', m.pickup_riders], ['Drop riders', m.drop_riders]].map(([label, v]) => (
            <Card key={label} className="p-4"><p className="text-support text-text-secondary">{label}</p><p className="mt-1 text-2xl font-semibold text-navy tabular">{fmtInt(Number(v))}</p></Card>
          ))}
        </div>
      )}
      {m && m.unrouted_vehicles > 0 && <Alert variant="warning" title={`${m.unrouted_vehicles} vehicle${m.unrouted_vehicles === 1 ? ' is' : 's are'} not mapped to any route`}>Students cannot be assigned to a vehicle until it runs a route.</Alert>}
      <Card className="overflow-hidden">
        {!ready || q.isLoading ? <Loading /> : q.isError ? (
          <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No vehicles" description="Add vehicles in the transport masters first." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr>
                  <th className="px-4 py-2.5">Vehicle</th><th className="px-4 py-2.5">Shift</th><th className="px-4 py-2.5">Routes</th>
                  <th className="px-4 py-2.5 text-right">Seats</th><th className="px-4 py-2.5 text-right">Pickup</th><th className="px-4 py-2.5 text-right">Drop</th>
                  <th className="px-4 py-2.5">Driver</th><th className="px-4 py-2.5">Conductor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5"><p className="font-medium text-navy">{r.title}</p><p className="text-support text-text-secondary">{r.vehicle_number}</p></td>
                    <td className="px-4 py-2.5">{r.shift_title ?? '-'}</td>
                    <td className="px-4 py-2.5">{r.routes || <Badge variant="warning">No route</Badge>}</td>
                    <td className="px-4 py-2.5 text-right">{r.capacity}</td>
                    <td className="px-4 py-2.5 text-right">{r.pickup_count} <span className="text-support text-text-secondary">({r.seats_left_pickup} left)</span></td>
                    <td className="px-4 py-2.5 text-right">{r.drop_count} <span className="text-support text-text-secondary">({r.seats_left_drop} left)</span></td>
                    <td className="px-4 py-2.5"><p>{r.driver || '-'}</p>{r.driver_mobile && <p className="text-support text-text-secondary">{r.driver_mobile}</p>}</td>
                    <td className="px-4 py-2.5">{r.conductor || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
