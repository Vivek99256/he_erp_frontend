'use client';
import * as React from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Download, Eye, Search, Undo2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { decideApproval, exportAudit, fetchApprovals, fetchAudit, fetchAuditPeople, type Approval, type AuditEntry } from '@/services/competency-audit';
import { toast } from '@/stores/toast-store';
import { downloadCsv } from './csv';
import { Loading, Table, Td } from './shared';

const ALL = 'all';
const TABS = [['timeline', 'Activity timeline'], ['approvals', 'Approvals'], ['history', 'Version history'], ['io', 'Imports and exports'], ['people', 'Activity by person']];
const CLASS: Record<string, { label: string; variant: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  create: { label: 'Created', variant: 'success' }, update: { label: 'Updated', variant: 'neutral' }, delete: { label: 'Deleted', variant: 'danger' },
  approval: { label: 'Approval', variant: 'warning' }, io: { label: 'Import / export', variant: 'neutral' },
};
const SUBJECT: Record<string, { label: string; help: string }> = {
  competency: { label: 'Competency', help: 'Approving it marks this competency as approved.' },
  framework: { label: 'Framework', help: 'Approving it publishes this framework.' },
  'role-mapping': { label: 'Role requirement change', help: 'Approving it records this change to what a job role requires as approved.' },
};
const words = (s: string | null) => (s ? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '-');
const when = (s: string | null) => (s ? `${fmtDate(s)} ${s.slice(11, 16)}` : '-');
const show = (v: unknown) => (v === null || v === undefined || v === '' ? '-' : String(v));

/** People & Competency > Capability Intelligence > Approvals & Audit Trail. */
export function AuditScreen() {
  const [tab, setTab] = React.useState('timeline');

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Approvals and audit sections">{TABS.map(([value, label]) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}</TabsList>
      </Tabs>
      {tab === 'approvals' ? <Approvals /> : <Trail key={tab} tab={tab} />}
    </div>
  );
}

function Trail({ tab }: { tab: string }) {
  const { ready } = useLive();
  const [f, setF] = React.useState({ q: '', type: ALL, user_id: ALL, days: ALL, class: ALL });
  const [page, setPage] = React.useState(1);
  const [per, setPer] = React.useState('25');
  const [open, setOpen] = React.useState<AuditEntry | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setPage(1); };
  const clean = (v: string) => (v === ALL ? undefined : v);
  const params = {
    q: f.q.trim(), type: clean(f.type), user_id: clean(f.user_id), days: clean(f.days),
    class: tab === 'io' ? 'io' : clean(f.class), changed: tab === 'history' ? 1 : undefined,
  };
  const list = useQuery({ queryKey: ['live', 'audit', params, page, per], queryFn: () => fetchAudit({ ...params, page, per_page: per }), enabled: ready, placeholderData: keepPreviousData });
  const people = useQuery({ queryKey: ['live', 'audit-people', params], queryFn: () => fetchAuditPeople(params), enabled: ready && tab === 'people', placeholderData: keepPreviousData });
  const meta = list.data?.meta;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.per_page)) : 1;

  const download = async () => {
    setExporting(true);
    try {
      const rows = await exportAudit(params);
      downloadCsv('audit-trail.csv', ['Date and time', 'User', 'Action', 'Record type', 'Record name', 'Details'],
        rows.map((r) => [r.date, r.user, CLASS[r.class]?.label ?? r.class, words(r.type), r.record, r.description]));
      list.refetch();
    } catch (e) { toast.error((e as Error).message); } finally { setExporting(false); }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {([['All activity', 'total'], ['Approval steps', 'approval'], ['Updates', 'update'], ['Created', 'create'], ['Imports and exports', 'io']] as const).map(([label, key]) => (
          <Card key={key} className="p-3">
            <p className="text-support text-text-secondary">{label}</p>
            <p className="text-lg font-semibold tabular text-navy">{meta ? meta.counts[key] : '-'}</p>
          </Card>
        ))}
      </div>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="min-w-52 flex-1"><Input aria-label="Search activity" leading={<Search aria-hidden />} value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search records or details…" /></div>
          <Select className="w-48" aria-label="Record type" value={f.type} onValueChange={(type) => set({ type })} options={[{ value: ALL, label: 'All record types' }, ...(meta?.types ?? []).map((t) => ({ value: t, label: words(t) }))]} />
          <Select className="w-48" aria-label="User" value={f.user_id} onValueChange={(user_id) => set({ user_id })} options={[{ value: ALL, label: 'All users' }, ...(meta?.users ?? []).map((u) => ({ value: String(u.id), label: u.name || `User ${u.id}` }))]} />
          {tab !== 'io' && <Select className="w-48" aria-label="Action" value={f.class} onValueChange={(v) => set({ class: v })} options={[{ value: ALL, label: 'All actions' }, ...Object.entries(CLASS).map(([value, c]) => ({ value, label: c.label }))]} />}
          <Select className="w-48" aria-label="Period" value={f.days} onValueChange={(days) => set({ days })} options={[{ value: ALL, label: 'All time' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last year' }]} />
          {tab !== 'people' && <Button variant="outline" loading={exporting} disabled={!meta?.total} onClick={download}><Download />Export</Button>}
        </div>

        {tab === 'people' ? (
          people.isError ? <ErrorState description={(people.error as Error).message} onRetry={() => people.refetch()} />
            : !people.data ? <Loading />
            : people.data.length === 0 ? <EmptyState title="No activity" description="Nothing matches these filters." />
            : (
              <Table head={['User', 'Actions', 'Created', 'Updated', 'Deleted', 'Approved', 'Imports and exports', 'Last active']}>
                {people.data.map((p) => (
                  <tr key={p.user_id}>
                    <Td className="font-medium text-navy">{p.name}</Td>
                    {[p.total, p.create, p.update, p.delete, p.approval, p.io].map((n, i) => <Td key={i} className="tabular">{n}</Td>)}
                    <Td>{when(p.last_active)}</Td>
                  </tr>
                ))}
              </Table>
            )
        ) : list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
          : !list.data ? <Loading />
          : list.data.data.length === 0 ? <EmptyState title="No activity yet" description="Changes made on the People & Competency screens appear here." />
          : (
            <>
              <Table head={['Date and time', 'User', 'Action', 'Record type', 'Record name', 'Details']}>
                {list.data.data.map((r) => (
                  <tr key={r.id}>
                    <Td className="whitespace-nowrap">{when(r.date)}</Td>
                    <Td>{r.user ?? '-'}</Td>
                    <Td><Badge variant={CLASS[r.class]?.variant ?? 'neutral'}>{CLASS[r.class]?.label ?? r.class}</Badge></Td>
                    <Td>{words(r.type)}</Td>
                    <Td><span className="font-medium text-navy">{r.record ?? '-'}</span><span className="block text-support text-text-secondary">{r.description}</span></Td>
                    <Td><Button variant="ghost" size="icon-sm" aria-label={`Details of ${r.description}`} onClick={() => setOpen(r)}><Eye /></Button></Td>
                  </tr>
                ))}
              </Table>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3 text-sm text-text-secondary">
                <span>{meta?.total} entries · page {meta?.page} of {pages}</span>
                <div className="flex items-center gap-2">
                  <Select className="w-48" aria-label="Rows per page" value={per} onValueChange={(v) => { setPer(v); setPage(1); }} options={['25', '50', '100'].map((v) => ({ value: v, label: `${v} per page` }))} />
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
                </div>
              </div>
            </>
          )}
      </Card>

      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
          <DialogContent size="lg" title={open.record ?? words(open.type)} description={`${open.description} ${open.user ?? ''} · ${when(open.date)}`}>
            {open.changes.length === 0 ? <p className="text-sm text-text-secondary">No field values were recorded for this entry.</p> : (
              <div className="max-h-96 overflow-y-auto">
                <Table head={['Field', 'Old value', 'New value']}>
                  {open.changes.map((c, i) => <tr key={i}><Td className="font-medium text-navy">{words(c.field)}</Td><Td>{show(c.old)}</Td><Td>{show(c.new)}</Td></tr>)}
                </Table>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function Approvals() {
  const { ready } = useLive();
  const qc = useQueryClient();
  const [status, setStatus] = React.useState('pending');
  const [kind, setKind] = React.useState(ALL);
  const [back, setBack] = React.useState<Approval | null>(null);
  const [note, setNote] = React.useState('');
  const [busy, setBusy] = React.useState<number | null>(null);
  const list = useQuery({ queryKey: ['live', 'approvals', status], queryFn: () => fetchApprovals(status), enabled: ready });
  const rows = (list.data ?? []).filter((r) => kind === ALL || r.subject_type === kind);

  const decide = async (row: Approval, decision: 'approve' | 'reject', reason?: string) => {
    setBusy(row.id);
    try {
      const r = await decideApproval(row.id, decision, reason);
      toast.success(r.message); setBack(null); setNote('');
      qc.invalidateQueries({ queryKey: ['live', 'approvals'] });
      qc.invalidateQueries({ queryKey: ['live', 'audit'] });
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-border p-3">
        <Select className="w-48" aria-label="State" value={status} onValueChange={setStatus} options={[{ value: 'pending', label: 'Waiting for approval' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Sent back' }]} />
        <Select className="w-48" aria-label="Kind" value={kind} onValueChange={setKind} options={[{ value: ALL, label: 'Everything' }, { value: 'competency', label: 'Competencies' }, { value: 'framework', label: 'Frameworks' }, { value: 'role-mapping', label: 'Role requirement changes' }]} />
      </div>
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="Nothing here" description={status === 'pending' ? 'Use "Send for approval" on a competency or framework. Role requirement changes arrive here by themselves.' : 'No request has this state.'} />
        : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="font-medium text-navy">{r.subject_name ?? '-'} <Badge variant="neutral">{SUBJECT[r.subject_type]?.label ?? r.subject_type}</Badge></p>
                  <p className="text-support text-text-secondary">{SUBJECT[r.subject_type]?.help}</p>
                  <p className="text-support text-text-secondary">Sent by {r.requested_by ?? '-'} · {when(r.requested_at)}{r.decided_at ? ` · decided by ${r.decided_by ?? '-'} · ${when(r.decided_at)}` : ''}</p>
                  {r.note && <p className="text-sm text-navy">Note: {r.note}</p>}
                </div>
                {status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" loading={busy === r.id} onClick={() => decide(r, 'approve')}><Check />Approve</Button>
                    <Button size="sm" variant="outline" onClick={() => { setBack(r); setNote(''); }}><Undo2 />Send back</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

      {back && (
        <Dialog open onOpenChange={(o) => !o && setBack(null)}>
          <DialogContent title={`Send back "${back.subject_name}"`} description="Say what has to change. The note is kept with the request.">
            <div className="space-y-3">
              <Field label="Reason" required>{(p) => <Textarea {...p} rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setBack(null)}>Cancel</Button>
                <Button disabled={!note.trim()} loading={busy === back.id} onClick={() => decide(back, 'reject', note.trim())}>Send back</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
