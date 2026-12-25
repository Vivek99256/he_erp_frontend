'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import {
  addRouteBus, addRouteStop, deleteRouteLink, fetchRouteBuses, fetchRouteStops, fetchTransportLookups, saveRouteStopTimes,
  type RouteBusLink, type RouteStopLink,
} from '@/services/transport';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from './master-screen';

const hhmm = (v: string | null) => (v ? v.slice(0, 5) : '');

/** Which vehicles run each route. */
export function RouteBusScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'transport-links', 'buses'], queryFn: fetchRouteBuses, enabled: ready });
  const lookups = useQuery({ queryKey: ['live', 'transport-lookups'], queryFn: fetchTransportLookups, enabled: ready });
  const [routeId, setRouteId] = React.useState('');
  const [busId, setBusId] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<RouteBusLink | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await addRouteBus({ route_id: Number(routeId), bus_id: Number(busId) });
      toast.success('Mapped', res.message);
      setBusId('');
      qc.invalidateQueries({ queryKey: ['live', 'transport-links'] });
    } catch (err) {
      toast.error('Not mapped', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const rows = list.data ?? [];
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Route" required>
            {(a) => <Select {...a} value={routeId || undefined} onValueChange={setRouteId} placeholder="Choose a route" options={(lookups.data?.routes ?? []).map((r) => ({ value: String(r.id), label: r.route_name }))} />}
          </Field>
          <Field label="Vehicle" required>
            {(a) => <Select {...a} value={busId || undefined} onValueChange={setBusId} placeholder="Choose a vehicle" options={(lookups.data?.vehicles ?? []).map((v) => ({ value: String(v.id), label: `${v.title} (${v.vehicle_number})${v.shift_title ? ` · ${v.shift_title}` : ''}` }))} />}
          </Field>
          <Button type="submit" loading={saving} disabled={!routeId || !busId}><Plus className="size-3.5" />Map vehicle</Button>
        </form>
      </Card>
      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No vehicles mapped" description="Choose a route and a vehicle above to map them for this academic year." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr><th className="px-4 py-2.5">Route</th><th className="px-4 py-2.5">Vehicle</th><th className="px-4 py-2.5">Registration</th><th className="px-4 py-2.5">Shift</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{r.route_name}</td>
                    <td className="px-4 py-2.5">{r.bus_title}</td>
                    <td className="px-4 py-2.5">{r.vehicle_number}</td>
                    <td className="px-4 py-2.5">{r.shift_title ?? '-'}</td>
                    <td className="px-4 py-2.5 text-right"><Button size="sm" variant="ghost" aria-label="Remove mapping" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ConfirmDelete
        open={!!removing}
        noun="vehicle mapping"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteRouteLink('buses', removing.id);
            toast.success('Removed', res.message);
            qc.invalidateQueries({ queryKey: ['live', 'transport-links'] });
          } catch (err) {
            toast.error('Not removed', (err as Error).message);
          }
        }}
      />
    </div>
  );
}

/** Which stops each route covers, with pickup and drop times. */
export function RouteStopScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'transport-links', 'stops'], queryFn: fetchRouteStops, enabled: ready });
  const lookups = useQuery({ queryKey: ['live', 'transport-lookups'], queryFn: fetchTransportLookups, enabled: ready });
  const [routeId, setRouteId] = React.useState('');
  const [stopId, setStopId] = React.useState('');
  const [pick, setPick] = React.useState('');
  const [drop, setDrop] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<RouteStopLink | null>(null);
  const [editing, setEditing] = React.useState<RouteStopLink | null>(null);
  const [editPick, setEditPick] = React.useState('');
  const [editDrop, setEditDrop] = React.useState('');
  const [filter, setFilter] = React.useState('all');

  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'transport-links'] });

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await addRouteStop({ route_id: Number(routeId), stop_id: Number(stopId), pickuptime: pick || undefined, droptime: drop || undefined });
      toast.success('Mapped', res.message);
      setStopId('');
      setPick('');
      setDrop('');
      refresh();
    } catch (err) {
      toast.error('Not mapped', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveTimes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      // both keys are always sent: null clears a time
      const res = await saveRouteStopTimes(editing.id, { pickuptime: editPick || null, droptime: editDrop || null });
      toast.success('Saved', res.message);
      setEditing(null);
      refresh();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const all = list.data ?? [];
  const rows = filter === 'all' ? all : all.filter((r) => String(r.route_id) === filter);
  const routeOptions = (lookups.data?.routes ?? []).map((r) => ({ value: String(r.id), label: r.route_name }));

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={add} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem_8rem_auto]">
          <Field label="Route" required>{(a) => <Select {...a} value={routeId || undefined} onValueChange={setRouteId} placeholder="Choose a route" options={routeOptions} />}</Field>
          <Field label="Stop" required>{(a) => <Select {...a} value={stopId || undefined} onValueChange={setStopId} placeholder="Choose a stop" options={(lookups.data?.stops ?? []).map((s) => ({ value: String(s.id), label: s.stop_name }))} />}</Field>
          <Field label="Pickup time">{(a) => <Input {...a} type="time" value={pick} onChange={(e) => setPick(e.target.value)} />}</Field>
          <Field label="Drop time">{(a) => <Input {...a} type="time" value={drop} onChange={(e) => setDrop(e.target.value)} />}</Field>
          <Button type="submit" loading={saving} disabled={!routeId || !stopId}><Plus className="size-3.5" />Map stop</Button>
        </form>
      </Card>
      <Card className="flex flex-wrap items-center gap-3 p-3.5">
        <span className="text-sm text-text-secondary">Show</span>
        <div className="w-60"><Select aria-label="Filter by route" value={filter} onValueChange={setFilter} options={[{ value: 'all', label: 'All routes' }, ...routeOptions]} /></div>
        <span className="text-support text-text-secondary">{rows.length} stop{rows.length === 1 ? '' : 's'}</span>
      </Card>
      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No stops mapped" description="Choose a route and a stop above to add it to the route for this academic year." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm tabular">
              <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                <tr><th className="px-4 py-2.5">Route</th><th className="px-4 py-2.5">Stop</th><th className="px-4 py-2.5">Pickup</th><th className="px-4 py-2.5">Drop</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className="px-4 py-2.5 font-medium text-navy">{r.route_name}</td>
                    <td className="px-4 py-2.5">{r.stop_name}</td>
                    <td className="px-4 py-2.5">{hhmm(r.pickuptime) || '-'}</td>
                    <td className="px-4 py-2.5">{hhmm(r.droptime) || '-'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label="Edit times" onClick={() => { setEditing(r); setEditPick(hhmm(r.pickuptime)); setEditDrop(hhmm(r.droptime)); }}><Clock className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label="Remove stop from route" onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={editing ? `${editing.stop_name} on ${editing.route_name}` : 'Stop times'} size="sm">
          <form onSubmit={saveTimes} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Pickup time">{(a) => <Input {...a} type="time" value={editPick} onChange={(e) => setEditPick(e.target.value)} />}</Field>
              <Field label="Drop time">{(a) => <Input {...a} type="time" value={editDrop} onChange={(e) => setEditDrop(e.target.value)} />}</Field>
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit" loading={saving}>Save</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDelete
        open={!!removing}
        noun="stop mapping"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (!removing) return;
          try {
            const res = await deleteRouteLink('stops', removing.id);
            toast.success('Removed', res.message);
            refresh();
          } catch (err) {
            toast.error('Not removed', (err as Error).message);
          }
        }}
      />
    </div>
  );
}
