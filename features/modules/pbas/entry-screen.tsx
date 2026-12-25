'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { deletePbasEntry, fetchPbasEntries, savePbasEntry, type PbasEntryData, type PbasRow } from '@/services/pbas-appraisal';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { fieldErrors, LockedNote } from './common';

const ALL = 'all';

/** One PBAS record screen. The server sends the fields, columns and rows for the slug. */
export function PbasEntryScreen({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [year, setYear] = React.useState(ALL);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [adding, setAdding] = React.useState(false);
  const [removing, setRemoving] = React.useState<PbasRow | null>(null);
  const q = useQuery({ queryKey: ['live', 'pbas-entries', slug, institute_id, syear], queryFn: () => fetchPbasEntries(slug), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'pbas-entries', slug] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const d = q.data;
  const rows = year === ALL ? d.rows : d.rows.filter((r) => r.year === year);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const shown = rows.slice((current - 1) * size, current * size);
  const rowYears = Array.from(new Set(d.rows.map((r) => String(r.year ?? '')).filter(Boolean))).sort().reverse();

  return (
    <div className="space-y-4">
      {d.locked && <LockedNote />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-section text-navy">{d.title}</h2>
          {d.note && <p className="text-sm text-text-secondary">{d.note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rowYears.length > 1 && <div className="w-40"><Select aria-label="Academic year" value={year} onValueChange={(x) => { setYear(x); setPage(1); }} options={[{ value: ALL, label: 'All years' }, ...rowYears.map((y) => ({ value: y, label: y }))]} /></div>}
          <Button onClick={() => setAdding(true)} disabled={d.locked}><Plus className="size-3.5" />Add record</Button>
        </div>
      </div>
      {rows.length === 0 ? <Card><EmptyState title="No records yet" description={d.locked ? 'Nothing was recorded before the data was locked.' : 'Add your first record. It is counted in your API form.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[40rem]`}>
              <thead className={HEAD}><tr>
                <th className={`${TH} w-12`}>#</th>
                {d.columns.map((c) => <th key={c.key} className={TH}>{c.label.trim()}</th>)}
                <th className={`${TH} w-20 text-right`}>Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {shown.map((r, i) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={`${TD} text-text-secondary`}>{(current - 1) * size + i + 1}</td>
                    {d.columns.map((c) => <td key={c.key} className={`${TD} break-words`}>{r[c.key] === null || r[c.key] === '' ? '-' : r[c.key]}</td>)}
                    <td className={`${TD} text-right`}><Button size="sm" variant="ghost" aria-label="Delete record" disabled={d.locked} onClick={() => setRemoving(r)}><Trash2 className="size-3.5" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 25 && <Pagination page={current - 1} pageCount={pages} pageSize={size} total={rows.length} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />}
        </Card>
      )}
      {adding && <EntryDialog data={d} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setPage(1); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="record" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Record deleted', (await deletePbasEntry(slug, removing.id)).message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function EntryDialog({ data, onClose, onSaved }: { data: PbasEntryData; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(data.fields.map((f) => [f.name, f.type === 'year' && data.years.includes(data.current_year) ? data.current_year : ''])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const set = (k: string, x: string) => setV((s) => ({ ...s, [k]: x }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    data.fields.forEach((f) => { if (f.type !== 'radio' && !v[f.name]?.trim()) bad[f.name] = `${f.label.trim()} is required.`; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try {
      toast.success('Saved', (await savePbasEntry(data.slug, v)).message); onSaved();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title={`Add: ${data.title}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.fields.map((f) => {
          const label = f.label.trim();
          if (f.type === 'radio') {
            return (
              <fieldset key={f.name} className="space-y-1.5 sm:col-span-2">
                <legend className="text-sm font-medium text-foreground">{label}</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {f.options.map((o) => <label key={o.value} className="flex items-center gap-2 text-sm"><input type="radio" className="accent-primary" name={f.name} checked={v[f.name] === o.value} onChange={() => set(f.name, o.value)} />{o.label}</label>)}
                </div>
                {errors[f.name] && <p className="text-support text-danger-fg" role="alert">{errors[f.name]}</p>}
              </fieldset>
            );
          }
          const options = f.type === 'year' ? data.years.map((y) => ({ value: y, label: y })) : f.options;
          return (
            <Field key={f.name} label={label} required error={errors[f.name]} helper={f.type === 'text' || f.type === 'number' ? f.placeholder.trim() || undefined : undefined}>
              {(a) => (f.type === 'year' || f.type === 'select'
                ? <Select {...a} value={v[f.name]} placeholder={`Choose ${label.toLowerCase()}`} options={options} onValueChange={(x) => set(f.name, x)} />
                : <Input {...a} type={f.type === 'number' ? 'number' : 'text'} min={f.type === 'number' ? 0 : undefined} maxLength={255} value={v[f.name]} onChange={(e) => set(f.name, e.target.value)} />)}
            </Field>
          );
        })}
      </div>
    </FormDialog>
  );
}
