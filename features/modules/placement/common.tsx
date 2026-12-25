'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DatePicker } from '@/components/ui/pickers';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { CheckList } from '@/features/exam/common';
import { Loading } from '@/features/finance/deposit/common';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { fmtDate } from '@/lib/mock/gen';
import { download, type Cell, type CrudField, type FileBody, type Labels, type Msg, type Opt, type Params } from '@/services/placement';
import { toast } from '@/stores/toast-store';

export type Errors = Record<string, string>;
export type Values = Record<string, string | string[] | File[]>;
const NONE = '__none';

/** Live query of this module: scoped by institute and year, never served stale. */
export function usePlacementQuery<T>(key: QueryKey, fn: () => Promise<T>, enabled = true) {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'placement', ...key, institute_id, syear], queryFn: fn, enabled: ready && enabled, staleTime: 0, retry: false });
  return { ...q, ready, busy: !ready || q.isLoading };
}

/** Loading and refusal states of one query, then its content. */
export function Gate<T>({ q, children }: { q: { data: T | undefined; error: unknown; busy: boolean; refetch: () => void }; children: (data: T) => React.ReactNode }) {
  if (q.error) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (q.busy || q.data === undefined) return <Loading />;
  return <>{children(q.data)}</>;
}

/** Runs a change, reports it, refreshes the module's lists. `errors` holds the field messages of a refused save. */
export function useAct() {
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const run = React.useCallback(async (fn: () => Promise<Msg>, done = 'Saved') => {
    setBusy(true);
    setErrors({});
    try {
      const res = await fn();
      toast.success(done, res.message);
      await qc.invalidateQueries({ queryKey: ['live', 'placement'] });
      return res;
    } catch (err) {
      setErrors(err instanceof LiveError && err.fields ? Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k.split('.')[0], v[0]])) : {});
      toast.error('Not done', (err as Error).message);
      return null;
    } finally { setBusy(false); }
  }, [qc]);
  return { busy, errors, setErrors, run };
}

// ───────────── files ─────────────
export function fileBody(file: File): Promise<FileBody> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ file_name: file.name, content: String(reader.result).split(',')[1] ?? '' });
    reader.onerror = () => reject(new Error('The file could not be read.'));
    reader.readAsDataURL(file);
  });
}

export async function saveDownload(path: string, params: Params = {}) {
  try {
    const f = await download(path, params);
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(f.content), (c) => c.charCodeAt(0))], { type: f.mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) { toast.error('Not exported', (err as Error).message); }
}

// ───────────── values as the server sends them ─────────────
const IST = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d);
/** A model's date or time stamp as the college's local "YYYY-MM-DD HH:mm". */
export const local = (v: unknown) => {
  const s = String(v ?? '');
  return /T.*Z$/.test(s) ? IST(new Date(s)) : s.replace('T', ' ');
};
export const day = (v: unknown) => (v ? fmtDate(local(v).slice(0, 10)) : '-');
export const stamp = (v: unknown) => (v ? `${day(v)} ${local(v).slice(11, 16)}`.trim() : '-');
export const time = (v: unknown) => (v ? String(v).slice(0, 5) : '');
export const lpa = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : `${Number(v)} LPA`);
/** "registration_open" -> "Registration open" */
export const words = (v: unknown) => { const s = String(v ?? '').replaceAll('_', ' '); return s ? s[0].toUpperCase() + s.slice(1) : '-'; };
export const toOptions = (map: Labels | Opt[] | undefined): Opt[] => (Array.isArray(map) ? map : Object.entries(map ?? {}).map(([value, label]) => ({ value, label })));

export const Status = ({ value, labels }: { value: unknown; labels?: Labels }) => {
  const s = String(value ?? '');
  return s ? <StatusBadge status={labels?.[s] ?? words(s)} /> : <span>-</span>;
};

const STATUS_KEYS = new Set(['status', 'verification_status']);
/** Table columns from the server's {key: heading} map; status words get a badge, empty cells a dash. */
export function columnsFrom<T extends Record<string, unknown>>(labels: Labels, render: Partial<Record<string, (row: T) => React.ReactNode>> = {}): ColumnDef<T, any>[] {
  return Object.entries(labels).map(([key, header]) => ({
    accessorKey: key,
    header,
    cell: ({ row }) => {
      const own = render[key];
      if (own) return own(row.original);
      const v = row.original[key] as Cell;
      if (v === null || v === undefined || v === '') return <span className="text-text-secondary">-</span>;
      if (STATUS_KEYS.has(key)) return <StatusBadge status={words(v)} />;
      return <span className="whitespace-pre-line">{String(v)}</span>;
    },
  }));
}

// ───────────── forms ─────────────
export type FieldDef = Omit<CrudField, 'type'> & { type: CrudField['type'] | 'time' | 'file' | 'check'; accept?: string; span?: boolean; disabled?: boolean };

/** Starting values of a form, taken from a record where it has them. */
export function valuesFrom(fields: FieldDef[], record: object = {}): Values {
  const r = record as Record<string, unknown>;
  return Object.fromEntries(fields.map((f) => {
    const v = r[f.name];
    if (f.type === 'file') return [f.name, [] as File[]];
    if (f.type === 'multiselect') return [f.name, Array.isArray(v) ? v.map(String) : []];
    if (f.type === 'check') return [f.name, v && v !== '0' ? '1' : ''];
    if (v === null || v === undefined) return [f.name, ''];
    if (f.type === 'date') return [f.name, local(v).slice(0, 10)];
    if (f.type === 'datetime-local') return [f.name, local(v).slice(0, 16).replace(' ', 'T')];
    if (f.type === 'time') return [f.name, time(v)];
    return [f.name, typeof v === 'boolean' ? (v ? '1' : '0') : String(v)];
  }));
}

/** The request body of a filled form: files go as base64, blank choices as empty text. */
export async function bodyFrom(fields: FieldDef[], values: Values): Promise<Record<string, unknown>> {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    const v = values[f.name];
    if (f.type === 'file') { const file = (v as File[] | undefined)?.[0]; if (file) body[f.name] = await fileBody(file); }
    else if (f.type === 'check') body[f.name] = v ? 1 : 0;
    // nothing ticked is sent as null: an empty list would count as a filter that matches no course
    else if (f.type === 'multiselect') body[f.name] = (v as string[])?.length ? v : null;
    else body[f.name] = v ?? '';
  }
  return body;
}

export function Fields({ fields, values, onChange, errors = {} }: { fields: FieldDef[]; values: Values; onChange: (name: string, v: string | string[] | File[]) => void; errors?: Errors }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f) => {
        const wide = f.span ?? (f.type === 'textarea' || f.type === 'multiselect' || f.type === 'file');
        const cls = wide ? 'sm:col-span-2' : undefined;
        const text = (values[f.name] as string) ?? '';
        if (f.type === 'multiselect') {
          return (
            <div key={f.name} className={cls}>
              <Courses label={f.label} options={f.options ?? []} selected={(values[f.name] as string[]) ?? []} onChange={(v) => onChange(f.name, v)} />
              {(errors[f.name] || f.help) && <p className={`mt-1 text-support ${errors[f.name] ? 'text-danger-fg' : 'text-text-secondary'}`}>{errors[f.name] ?? f.help}</p>}
            </div>
          );
        }
        if (f.type === 'check') {
          return (
            <label key={f.name} className={`flex items-center gap-2 self-end py-2 text-sm ${cls ?? ''}`}>
              <Checkbox checked={text === '1'} onCheckedChange={(v) => onChange(f.name, v === true ? '1' : '')} />{f.label}
            </label>
          );
        }
        return (
          <Field key={f.name} label={f.label} required={f.required} helper={f.help} error={errors[f.name]} className={cls} disabled={f.disabled}>
            {(a) => {
              if (f.type === 'select') {
                const opts = f.required ? f.options ?? [] : [{ value: NONE, label: 'Not set' }, ...(f.options ?? [])];
                return <Select {...a} value={text || (f.required ? '' : NONE)} onValueChange={(v) => onChange(f.name, v === NONE ? '' : v)} options={opts} placeholder="Choose" />;
              }
              if (f.type === 'textarea') return <Textarea {...a} rows={4} value={text} onChange={(e) => onChange(f.name, e.target.value)} />;
              if (f.type === 'date') return <DatePicker {...a} value={text || undefined} onValueChange={(v) => onChange(f.name, v)} />;
              if (f.type === 'file') return <FileUpload {...a} accept={f.accept} files={(values[f.name] as File[]) ?? []} onFilesChange={(v) => onChange(f.name, v)} onError={(m) => toast.error('File not added', m)} />;
              return <Input {...a} type={f.type} step={f.type === 'number' ? 'any' : undefined} value={text} onChange={(e) => onChange(f.name, e.target.value)} />;
            }}
          </Field>
        );
      })}
    </div>
  );
}

export function useValues(initial: Values) {
  const [values, setValues] = React.useState<Values>(initial);
  const set = React.useCallback((name: string, v: string | string[] | File[]) => setValues((old) => ({ ...old, [name]: v })), []);
  return { values, set, setValues };
}

/**
 * Courses of a rule or message. The list follows the header's term and can be narrowed by Section, as the class
 * pickers elsewhere do; anything already chosen stays listed.
 */
export function Courses({ label, options, selected, onChange }: { label: string; options: Opt[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const lookups = useAcademicLookups();
  const [section, setSection] = React.useState('__all');
  const standards = lookups.data?.standards ?? [];
  const inScope = new Set(standards.filter((s) => section === '__all' || String(s.grade_id) === section).map((s) => String(s.id)));
  const known = options.some((o) => standards.some((s) => String(s.id) === o.value));
  const shown = known ? options.filter((o) => inScope.has(o.value) || selected.includes(o.value)) : options;
  return (
    <div className="space-y-2">
      {known && (lookups.data?.sections.length ?? 0) > 1 && (
        <Field label="Section" className="max-w-xs">
          {(a) => <Select {...a} value={section} onValueChange={setSection} options={[{ value: '__all', label: 'All sections' }, ...(lookups.data?.sections ?? []).map((s) => ({ value: String(s.id), label: s.title }))]} />}
        </Field>
      )}
      <CheckList label={label} items={shown.map((o) => ({ id: Number(o.value), name: o.label }))} selected={selected.map(Number)} onChange={(ids) => onChange(ids.map(String))} />
    </div>
  );
}

/** Buttons under a page or card heading. */
export function Toolbar({ note, children }: { note?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm text-text-secondary">{note}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-card border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-navy">{title}</h2>{action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Counts per status, doubling as a filter. */
export function Chips({ labels, counts, value, onChange }: { labels: Labels; counts: Record<string, number>; value: string; onChange: (v: string) => void }) {
  const total = Object.values(counts).reduce((a, b) => a + Number(b), 0);
  const chips = [{ value: '', label: 'All', count: total }, ...Object.entries(labels).map(([v, label]) => ({ value: v, label, count: Number(counts[v] ?? 0) }))];
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
      {chips.map((c) => (
        <Button key={c.value} size="sm" variant={value === c.value ? 'primary' : 'outline'} aria-pressed={value === c.value} onClick={() => onChange(c.value)}>
          {c.label}<Badge variant="neutral">{c.count}</Badge>
        </Button>
      ))}
    </div>
  );
}
