'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Search } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { THEAD, th, Loading } from '@/features/hrms/shared';
import { fetchMapping, saveMapping } from '@/services/obe';
import { toast } from '@/stores/toast-store';
import { num, useClassSubject } from './common';

export function CoPoMappingScreen() {
  const qc = useQueryClient();
  const f = useClassSubject();
  const [key, setKey] = React.useState<{ std: number; sub: number } | null>(null);
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => { setKey(null); }, [f.std, f.sub]);
  const q = useQuery({ queryKey: ['live', 'obe-mapping', key], queryFn: () => fetchMapping(key!.std, key!.sub), enabled: !!key, staleTime: 0 });
  const d = q.data;
  React.useEffect(() => { setTyped({}); }, [q.data]);

  const cell = (co: number, po: number) => typed[`${co}:${po}`] ?? d?.values[String(co)]?.[String(po)] ?? '';
  const bad = (v: string) => v !== '' && !['1', '2', '3'].includes(v);
  const dirty = Object.keys(typed).length > 0;
  const errors = Object.values(typed).filter(bad).length;
  const avg = (po: number) => {
    const vs = (d?.cos ?? []).map((c) => Number(cell(c.id, po))).filter((n) => n >= 1 && n <= 3);
    return vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  };

  const save = async () => {
    if (!key || !d) return;
    const values: Record<string, Record<string, string>> = {};
    for (const co of d.cos) { values[String(co.id)] = {}; for (const po of d.pos) values[String(co.id)][String(po.id)] = cell(co.id, po.id); }
    setSaving(true);
    try { toast.success('Saved', (await saveMapping(key.std, key.sub, values)).message); await qc.invalidateQueries({ queryKey: ['live', 'obe-mapping'] }); } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Rate how strongly each course outcome supports each programme outcome: 3 high, 2 medium, 1 low, empty none.</p>
      {f.lk.error ? <Card><ErrorState description={(f.lk.error as Error).message} onRetry={() => f.lk.refetch()} /></Card> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{f.picker}<div className="flex items-end"><Button type="button" disabled={!f.complete} onClick={() => setKey({ std: Number(f.std), sub: Number(f.sub) })}><Search className="size-3.5" />Show matrix</Button></div></div>
      )}
      {!key ? <Card><EmptyState title="Choose a semester and subject" description="Pick them to see the course outcomes against the programme outcomes." /></Card>
        : q.isLoading ? <Card><Loading /></Card>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
        : d && d.cos.length === 0 ? <Card><EmptyState title="No course outcomes" description="Add course outcomes for this class and subject first (Course Outcome)." /></Card>
        : d && d.pos.length === 0 ? <Card><EmptyState title="No programme outcomes" description="Add programme outcomes for this programme first (Program Outcome)." /></Card>
        : d && (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <span className="text-sm text-text-secondary">{d.cos.length} course outcomes × {d.pos.length} programme outcomes</span>
              <Button type="button" loading={saving} disabled={!dirty || errors > 0} onClick={save}><Save className="size-3.5" />Save mapping</Button>
            </div>
            {errors > 0 && <div className="px-4 pt-3"><Alert variant="danger" title="Values must be 1, 2 or 3">Clear the cells that are marked, or enter 1, 2 or 3.</Alert></div>}
            <div className="overflow-auto">
              <table className="w-full text-left text-sm tabular">
                <thead className={THEAD}><tr><th className={th}>Course outcome</th>{d.pos.map((p) => <th key={p.id} className={`${th} text-center`} title={p.title}>{p.short_code}</th>)}</tr></thead>
                <tbody className="divide-y divide-border">
                  {d.cos.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-1.5" title={c.title}><span className="font-medium text-navy">{c.short_code}</span><span className="ml-2 hidden max-w-[22rem] truncate text-support text-text-secondary lg:inline-block lg:align-bottom">{c.title}</span></td>
                      {d.pos.map((p) => {
                        const v = cell(c.id, p.id);
                        return (
                          <td key={p.id} className="px-2 py-1.5 text-center">
                            <input
                              aria-label={`${c.short_code} to ${p.short_code}`} aria-invalid={bad(v) || undefined} inputMode="numeric" maxLength={1} value={v}
                              onChange={(e) => setTyped((t) => ({ ...t, [`${c.id}:${p.id}`]: e.target.value.trim() }))}
                              className={`h-8 w-10 rounded-control border bg-surface text-center text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${bad(v) ? 'border-danger' : 'border-border'}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="bg-background font-semibold text-navy"><td className="px-4 py-2">Average strength</td>{d.pos.map((p) => <td key={p.id} className="px-2 py-2 text-center">{num(avg(p.id))}</td>)}</tr>
                </tbody>
              </table>
            </div>
          </Card>
        )}
    </div>
  );
}
