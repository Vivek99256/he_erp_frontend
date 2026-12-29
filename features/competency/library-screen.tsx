'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Copy, Download, Eye, FileDown, MoreHorizontal, Pencil, Plus, Search, Send, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  archiveCompetency, cloneCompetency, deleteCompetency, exportCompetencies, fetchCompetencies, fetchCompetency, fetchCompetencyOptions, importCompetencies,
  type Competency, type CompetencyImportResult,
} from '@/services/competency';
import { sendForApproval } from '@/services/competency-audit';
import { toast } from '@/stores/toast-store';
import { CompetencyDialog, EVIDENCE, kindLabel, LEVEL_NAMES } from './competency-dialog';
import { downloadCsv, parseCompetencyCsv } from './csv';

const ALL = 'all';
const STATUSES = [
  { value: ALL, label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'draft', label: 'Draft' }, { value: 'published', label: 'Published' },
  { value: 'approved', label: 'Approved' }, { value: 'pending', label: 'Pending' }, { value: 'rejected', label: 'Rejected' }, { value: 'cancelled', label: 'Archived' },
  { value: 'not_submitted', label: 'Not submitted' },
];
const isArchived = (c: Competency) => c.approve_status === 'Cancelled';
const reviewBadge = (c: Competency) => {
  const s = c.approve_status;
  return <Badge variant={s === 'Approved' ? 'success' : s === 'Pending' ? 'warning' : s === 'Rejected' ? 'danger' : 'neutral'}>{s === 'Cancelled' ? 'Archived' : s ?? 'Not submitted'}</Badge>;
};

/** People & Competency > Capability Intelligence > Competency Library. */
export function CompetencyLibraryScreen() {
  const qc = useQueryClient();
  const { ready } = useLive();
  const options = useQuery({ queryKey: ['live', 'competency-options'], queryFn: fetchCompetencyOptions, enabled: ready });
  const [typed, setTyped] = React.useState('');
  const [f, setF] = React.useState({ search: '', framework: ALL, type: ALL, status: ALL, sort: 'updated_at', direction: 'desc', page: 1, per: 10 });
  const patch = (p: Partial<typeof f>) => setF((s) => ({ ...s, page: 1, ...p }));
  React.useEffect(() => { const t = setTimeout(() => setF((s) => (s.search === typed ? s : { ...s, search: typed, page: 1 })), 400); return () => clearTimeout(t); }, [typed]);

  const params = {
    search: f.search.trim() || undefined, framework_id: f.framework === ALL ? undefined : f.framework, competency_type: f.type === ALL ? undefined : f.type,
    status: f.status === ALL ? undefined : f.status, sort: f.sort, direction: f.direction,
  };
  const list = useQuery({ queryKey: ['live', 'competencies', params, f.page, f.per], queryFn: () => fetchCompetencies({ ...params, page: f.page, per_page: f.per }), enabled: ready, placeholderData: (p) => p });
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  const [editing, setEditing] = React.useState<number | 'new' | null>(null);
  const [viewing, setViewing] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState<Competency | null>(null);
  const [outcome, setOutcome] = React.useState<(CompetencyImportResult & { message: string }) | null>(null);
  const [busy, setBusy] = React.useState(false);
  const file = React.useRef<HTMLInputElement>(null);

  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'competencies'] }); qc.invalidateQueries({ queryKey: ['live', 'competency-options'] }); };
  const run = async (title: string, action: () => Promise<{ message: string }>) => {
    try { const res = await action(); toast.success(title, res.message); refresh(); } catch (err) { toast.error('Not done', (err as Error).message); }
  };

  const exportAll = async () => {
    try {
      const all = await exportCompetencies(params);
      downloadCsv('competency-library.csv', ['Name', 'Code', 'Description', 'Framework', 'Category', 'Criticality', 'Status', 'Owner', 'Created On'],
        all.map((c) => [c.name, c.code, c.description, c.category, c.competency_type, c.proficiency_level, isArchived(c) ? 'Archived' : c.approve_status ?? 'Not submitted', '', c.created_at]));
      toast.success('Exported', `${all.length} competencies`);
    } catch (err) { toast.error('Not exported', (err as Error).message); }
  };
  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    const { rows: parsed, error } = parseCompetencyCsv(await picked.text());
    if (error) return toast.error('Not imported', error);
    setBusy(true);
    try { const res = await importCompetencies(parsed); setOutcome({ ...res.data, message: res.message }); refresh(); } catch (err) { toast.error('Not imported', (err as Error).message); } finally { setBusy(false); }
  };

  const head = (label: string, key: string) => {
    const Icon = f.sort !== key ? ArrowUpDown : f.direction === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th className="px-4 py-2.5" aria-sort={f.sort === key ? (f.direction === 'asc' ? 'ascending' : 'descending') : undefined}>
        <button type="button" className="inline-flex items-center gap-1 hover:text-navy" onClick={() => patch({ sort: key, direction: f.sort === key && f.direction === 'asc' ? 'desc' : 'asc' })}>{label}<Icon className="size-3.5" /></button>
      </th>
    );
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => downloadCsv('competency-import-template.csv', ['Name', 'Code', 'Description', 'Category'], [['Stakeholder Management', '', 'Builds and maintains stakeholder relationships.', 'Soft Skills']])}><FileDown className="size-3.5" />Template</Button>
          <Button variant="outline" loading={busy} onClick={() => file.current?.click()}><Upload className="size-3.5" />Import</Button>
          <Button variant="outline" onClick={exportAll}><Download className="size-3.5" />Export</Button>
          <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add competency</Button>
          <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={onFile} aria-label="CSV file to import" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <Field label="Search">{(a) => <Input {...a} leading={<Search aria-hidden />} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Name, code or description" />}</Field>
          <Field label="Framework">{(a) => <Select {...a} value={f.framework} onValueChange={(v) => patch({ framework: v })} options={[{ value: ALL, label: 'All frameworks' }, ...(options.data?.frameworks ?? []).map((x) => ({ value: String(x.id), label: x.name }))]} />}</Field>
          <Field label="Category">{(a) => <Select {...a} value={f.type} onValueChange={(v) => patch({ type: v })} options={[{ value: ALL, label: 'All categories' }, ...(options.data?.categories ?? []).map((x) => ({ value: x, label: x }))]} />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={f.status} onValueChange={(v) => patch({ status: v })} options={STATUSES} />}</Field>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {!ready || list.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No competencies" description={f.search || f.status !== ALL || f.type !== ALL || f.framework !== ALL ? 'No competency matches these filters.' : 'Add or import the first competency.'} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm tabular">
                <thead className="border-b border-border bg-background text-support font-semibold text-text-secondary">
                  <tr>
                    {head('Competency', 'title')}{head('Framework', 'category')}{head('Category', 'competency_type')}
                    <th className="px-4 py-2.5">Criticality</th><th className="px-4 py-2.5">Status</th>{head('Last updated', 'updated_at')}
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((c) => (
                    <tr key={c.id} className="hover:bg-background/60">
                      <td className="px-4 py-2.5">
                        <button type="button" className="text-left font-medium text-navy hover:underline" onClick={() => setViewing(c.id)}>{c.name}</button>
                        <p className="text-support text-text-secondary">{c.code} · {c.items_count} item{c.items_count === 1 ? '' : 's'}</p>
                      </td>
                      <td className="px-4 py-2.5">{c.category ?? '-'}</td>
                      <td className="px-4 py-2.5">{c.competency_type ?? '-'}</td>
                      <td className="px-4 py-2.5">{c.proficiency_level ?? '-'}</td>
                      <td className="px-4 py-2.5">{reviewBadge(c)}</td>
                      <td className="px-4 py-2.5">{c.updated_at ? fmtDate(c.updated_at) : '-'}</td>
                      <td className="px-4 py-2.5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${c.name}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuItem onSelect={() => setViewing(c.id)}><Eye />View</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setEditing(c.id)}><Pencil />Edit</DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => run('Duplicated', () => cloneCompetency(c.id))}><Copy />Clone</DropdownMenuItem>
                            {!isArchived(c) && c.approve_status !== 'Approved' && <DropdownMenuItem onSelect={() => run('Sent for approval', () => sendForApproval('competency', c.id))}><Send />Send for approval</DropdownMenuItem>}
                            <DropdownMenuItem onSelect={() => run(isArchived(c) ? 'Restored' : 'Archived', () => archiveCompetency(c.id, isArchived(c)))}>{isArchived(c) ? <ArchiveRestore /> : <Archive />}{isArchived(c) ? 'Restore' : 'Archive'}</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive onSelect={() => setRemoving(c)}><Trash2 />Delete</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {meta && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3">
                <span className="text-support text-text-secondary">{fmtInt(meta.total)} competencies · page {meta.page} of {meta.last_page}</span>
                <div className="flex items-center gap-2">
                  <Select aria-label="Rows per page" className="w-32" value={String(f.per)} onValueChange={(v) => patch({ per: Number(v) })} options={[10, 25, 50].map((n) => ({ value: String(n), label: `${n} / page` }))} />
                  <Button size="sm" variant="outline" disabled={f.page <= 1} onClick={() => setF((s) => ({ ...s, page: s.page - 1 }))}><ChevronLeft className="size-3.5" />Previous</Button>
                  <Button size="sm" variant="outline" disabled={f.page >= meta.last_page} onClick={() => setF((s) => ({ ...s, page: s.page + 1 }))}>Next<ChevronRight className="size-3.5" /></Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {editing !== null && <CompetencyDialog id={editing === 'new' ? null : editing} options={options.data} onClose={() => setEditing(null)} onSaved={refresh} />}
      {viewing !== null && <ViewDialog id={viewing} levelNames={options.data?.level_names ?? LEVEL_NAMES} onClose={() => setViewing(null)} />}
      <ConfirmDialog
        open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} destructive title="Delete competency?" confirmLabel="Delete"
        description={removing ? `"${removing.name}" will be removed from the library.` : ''}
        onConfirm={() => { const c = removing; setRemoving(null); if (c) run('Deleted', () => deleteCompetency(c.id)); }}
      />
      <Dialog open={!!outcome} onOpenChange={(o) => !o && setOutcome(null)}>
        <DialogContent title="Import result" description={outcome?.message}>
          <ul className="max-h-64 space-y-1 overflow-y-auto text-sm">
            {[...(outcome?.skipped ?? []), ...(outcome?.errors ?? [])].sort((a, b) => a.row - b.row).map((r) => <li key={r.row}>Row {r.row} {r.name && `(${r.name})`}: {r.reason}</li>)}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ViewDialog({ id, levelNames, onClose }: { id: number; levelNames: string[]; onClose: () => void }) {
  const record = useQuery({ queryKey: ['live', 'competency', id], queryFn: () => fetchCompetency(id), gcTime: 0 });
  const c = record.data;
  const facts: [string, string | null | undefined][] = c ? [
    ['Code', c.code], ['Framework', c.category], ['Category', c.competency_type], ['Criticality', c.proficiency_level], ['Department', c.details.department],
    ['Proficiency scale note', c.details.proficiency_scale], ['Description', c.description], ...EVIDENCE.map((e): [string, string | null] => [e.label, c.details[e.key]]),
  ] : [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={c?.name ?? 'Competency'}>
        {record.isError ? <ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /> : !c ? <Skeleton className="h-64 w-full" /> : (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              {facts.map(([label, value]) => <div key={label}><dt className="text-support text-text-secondary">{label}</dt><dd className="break-words text-navy">{value || '-'}</dd></div>)}
            </dl>
            <div>
              <h4 className="font-semibold text-navy">Capability items</h4>
              {c.items.length === 0 ? <p className="text-text-secondary">None yet, so this competency cannot be measured.</p>
                : <ul className="mt-1 space-y-1">{c.items.map((i) => <li key={i.id}>{kindLabel(i.kasba_type)}: {i.item_label} (weight {Number(i.weight)})</li>)}</ul>}
            </div>
            <div>
              <h4 className="font-semibold text-navy">Proficiency levels</h4>
              <ul className="mt-1 space-y-1">{c.levels.map((l, i) => <li key={l.level}><span className="font-medium">Level {l.level} · {levelNames[i]}:</span> {l.descriptor || 'Standard wording'}{l.indicators ? ` (${l.indicators})` : ''}</li>)}</ul>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
