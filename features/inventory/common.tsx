'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select, type Option } from '@/components/ui/select';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog, Header, RowActions, run } from '@/features/exam/common';
import { TableCard, THEAD, th } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { fetchInvLookups } from '@/services/inventory';

export { ALL, FormDialog, Header, RowActions, run } from '@/features/exam/common';
export { TableCard, THEAD, th, today } from '@/features/hrms/shared';

/** Categories, items, vendors, taxes, statuses and users of the chosen institute. */
export function useInvLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'inv-lookups'], queryFn: fetchInvLookups, enabled: ready });
  return { ready, ...q, lk: q.data };
}

export const opts = <T,>(rows: T[] | undefined, value: (r: T) => number | string, label: (r: T) => string): Option[] => (rows ?? []).map((r) => ({ value: String(value(r)), label: label(r) }));

export interface FieldDef {
  key: string; label: string; kind?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'email'; required?: boolean; options?: Option[]; maxLength?: number;
  helper?: string; placeholder?: string; wide?: boolean; min?: number; max?: number; step?: string;
  /** Options that depend on the other fields of the form. */
  optionsFor?: (form: Record<string, string>) => Option[];
  /** Fields to empty when this one changes. */
  clears?: string[];
}
export interface ColDef<T> { label: string; render: (r: T) => React.ReactNode; right?: boolean; className?: string }

interface CrudProps<T extends { id: number }> {
  noun: string; note: string; addLabel: string; rows: T[]; loading: boolean; error?: Error | null; onRetry?: () => void;
  fields: FieldDef[]; columns: ColDef<T>[]; blank: Record<string, string>; toForm: (r: T) => Record<string, string>;
  save: (id: number | null, body: Record<string, unknown>) => Promise<{ message: string }>; remove?: (id: number) => Promise<{ message: string }>;
  keys: string[]; emptyTitle: string; emptyText: string; size?: 'sm' | 'md' | 'lg'; toolbar?: React.ReactNode; extra?: (r: T) => React.ReactNode;
  transform?: (body: Record<string, unknown>, form: Record<string, string>) => Record<string, unknown>; addDisabled?: boolean; canEdit?: (r: T) => boolean; canDelete?: (r: T) => boolean; minWidth?: string;
}

/** One list + add/edit dialog + delete confirmation for a simple master. */
export function MasterCrud<T extends { id: number }>(p: CrudProps<T>) {
  const qc = useQueryClient();
  const [editing, setEditing] = React.useState<T | 'new' | null>(null);
  const [form, setForm] = React.useState<Record<string, string>>(p.blank);
  const [saving, setSaving] = React.useState(false);
  const [removing, setRemoving] = React.useState<T | null>(null);
  const open = (r: T | 'new') => { setEditing(r); setForm(r === 'new' ? p.blank : p.toForm(r)); };
  const set = (k: string, v: string) => setForm((s) => {
    const next = { ...s, [k]: v };
    p.fields.find((f) => f.key === k)?.clears?.forEach((c) => { next[c] = ''; });
    return next;
  });
  const body = () => Object.fromEntries(p.fields.map((f) => {
    const v = (form[f.key] ?? '').trim();
    return [f.key, v === '' ? null : f.kind === 'number' ? Number(v) : v];
  }));
  const payload = () => (p.transform ? p.transform(body(), form) : body());

  return (
    <div className="space-y-4">
      <Header note={p.note} label={p.addLabel} onAdd={() => open('new')} disabled={p.addDisabled} />
      {p.toolbar}
      <TableCard loading={p.loading} error={p.error} onRetry={p.onRetry} empty={p.rows.length === 0} emptyTitle={p.emptyTitle} emptyText={p.emptyText}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm tabular" style={{ minWidth: p.minWidth ?? '40rem' }}>
            <thead className={THEAD}><tr>{p.columns.map((c) => <th key={c.label} className={`${th} ${c.right ? 'text-right' : ''}`}>{c.label}</th>)}<th className={`${th} text-right`}>Actions</th></tr></thead>
            <tbody className="divide-y divide-border">
              {p.rows.map((r) => (
                <tr key={r.id} className="hover:bg-background/60">
                  {p.columns.map((c) => <td key={c.label} className={`px-4 py-2.5 ${c.right ? 'text-right' : ''} ${c.className ?? ''}`}>{c.render(r)}</td>)}
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {p.extra?.(r)}
                    <RowActions noun={p.noun} onEdit={p.canEdit && !p.canEdit(r) ? undefined : () => open(r)} onDelete={p.remove && !(p.canDelete && !p.canDelete(r)) ? () => setRemoving(r) : undefined} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TableCard>
      <FormDialog
        open={!!editing} title={editing === 'new' ? p.addLabel : `Edit ${p.noun}`} size={p.size ?? 'md'} onClose={() => setEditing(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); setSaving(true);
          const ok = await run(() => p.save(editing && editing !== 'new' ? editing.id : null, payload()), qc, p.keys, 'Saved');
          setSaving(false); if (ok) setEditing(null);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {p.fields.map((f) => (
            <Field key={f.key} label={f.label} required={f.required} helper={f.helper} className={f.wide || f.kind === 'textarea' ? 'sm:col-span-2' : undefined}>
              {(a) => f.kind === 'select'
                ? <Select {...a} value={form[f.key] || undefined} onValueChange={(v) => set(f.key, v)} options={f.optionsFor ? f.optionsFor(form) : f.options ?? []} placeholder={f.placeholder ?? 'Select...'} />
                : f.kind === 'textarea'
                  ? <Textarea {...a} rows={2} maxLength={f.maxLength} value={form[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} />
                  : <Input {...a} required={f.required} type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : f.kind === 'email' ? 'email' : 'text'} min={f.min} max={f.max} step={f.step}
                    maxLength={f.maxLength} value={form[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} />}
            </Field>
          ))}
        </div>
      </FormDialog>
      {p.remove && <ConfirmDelete open={!!removing} noun={p.noun} onClose={() => setRemoving(null)} onConfirm={async () => { if (removing) await run(() => p.remove!(removing.id), qc, p.keys, 'Deleted'); }} />}
    </div>
  );
}

/** Requisition / purchase order status id -> the word the status badge knows. */
export const STATUS_WORD: Record<number, string> = { 1: 'Pending', 2: 'Approved', 3: 'Rejected', 4: 'On hold' };
export const STATUS_OPTIONS: Option[] = [1, 2, 3, 4].map((i) => ({ value: String(i), label: STATUS_WORD[i] }));

/** Same line maths as the server: discount on the amount, tax on what is left. */
export function calcLine(qty: number | string, price: number | string, disPer: number | string, taxPer: number | string) {
  const amount = Math.round(Number(qty || 0) * Number(price || 0) * 100) / 100;
  const dis = Math.round(amount * Number(disPer || 0)) / 100;
  const afterDis = Math.round((amount - dis) * 100) / 100;
  const tax = Math.round(afterDis * Number(taxPer || 0)) / 100;
  return { amount, afterDis, tax, total: Math.round((afterDis + tax) * 100) / 100 };
}
