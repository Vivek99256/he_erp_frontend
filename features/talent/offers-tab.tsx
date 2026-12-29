'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, Check, Download, Pencil, Plus, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { actOnOffer, fetchOffers, saveOffer, type Offer } from '@/services/interviews';
import { fetchCandidates, type RecruitmentData } from '@/services/recruitment';
import { fetchTalentAdmin } from '@/services/talent-admin';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { NONE, picks } from './posting-form';

const STATUS = {
  draft: ['Draft', 'neutral'], approved: ['Approved', 'warning'], sent: ['Sent', 'warning'], accepted: ['Accepted', 'success'],
  declined: ['Declined', 'danger'], withdrawn: ['Withdrawn', 'neutral'], expired: ['Expired', 'neutral'],
} as const;

export function OffersTab({ data, run }: { data: RecruitmentData; run: Run }) {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'offers'], queryFn: fetchOffers, enabled: ready });
  const [edit, setEdit] = React.useState<Offer | 'new' | null>(null);
  const [confirm, setConfirm] = React.useState<{ offer: Offer; action: 'send' | 'withdraw' } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const rows = list.data ?? [];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap justify-end gap-2 border-b border-border p-3">
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('offers.csv', ['Offer ID', 'Candidate', 'Job title', 'Position', 'CTC', 'Joining date', 'Reports to', 'Sent on', 'Status'],
          rows.map((o) => [String(o.id), o.candidate, o.job_title, o.position, o.salary, o.start_date, o.manager, o.sent_at, STATUS[o.status][0]]))}><Download />Export</Button>
        <Button onClick={() => setEdit('new')}><Plus />New offer</Button>
      </div>
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="No offers" description="Draft an offer for a candidate, approve it, then send it." />
        : (
          <Table head={['Candidate', 'Position', 'CTC', 'Joining date', 'Reports to', 'Status', 'Actions']}>
            {rows.map((o) => (
              <tr key={o.id}>
                <Td><span className="font-medium text-navy">{o.candidate}</span><span className="block text-support text-text-secondary">#{o.id} · {o.job_title}</span></Td>
                <Td>{o.position}</Td>
                <Td>{o.salary ?? '-'}</Td>
                <Td className="whitespace-nowrap">{o.start_date ? fmtDate(o.start_date) : '-'}</Td>
                <Td>{o.manager ?? '-'}</Td>
                <Td><Badge variant={STATUS[o.status][1]}>{STATUS[o.status][0]}</Badge>{o.expires_at && <span className="block text-support text-text-secondary">Answer by {fmtDate(o.expires_at)}</span>}</Td>
                <Td className="whitespace-nowrap">
                  {o.status === 'draft' && <Button variant="ghost" size="icon-sm" aria-label={`Approve the offer to ${o.candidate}`} onClick={() => run(() => actOnOffer(o.id, 'approve'))}><Check /></Button>}
                  {(o.status === 'approved' || o.status === 'sent') && <Button variant="ghost" size="icon-sm" aria-label={`E-mail the offer to ${o.candidate}`} onClick={() => setConfirm({ offer: o, action: 'send' })}><Send /></Button>}
                  {o.status === 'sent' && <>
                    <Button variant="ghost" size="icon-sm" aria-label={`${o.candidate} accepted`} onClick={() => run(() => actOnOffer(o.id, 'accept'))}><ThumbsUp /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`${o.candidate} declined`} onClick={() => run(() => actOnOffer(o.id, 'decline'))}><ThumbsDown /></Button>
                  </>}
                  {(o.status === 'draft' || o.status === 'approved') && <Button variant="ghost" size="icon-sm" aria-label={`Edit the offer to ${o.candidate}`} onClick={() => setEdit(o)}><Pencil /></Button>}
                  {['draft', 'approved', 'sent', 'expired'].includes(o.status) && <Button variant="ghost" size="icon-sm" aria-label={`Withdraw the offer to ${o.candidate}`} onClick={() => setConfirm({ offer: o, action: 'withdraw' })}><Ban /></Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      {edit && <OfferForm offer={edit === 'new' ? null : edit} data={data} run={run} onClose={() => setEdit(null)} />}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} loading={busy} destructive={confirm?.action === 'withdraw'}
        title={confirm?.action === 'send' ? 'E-mail this offer?' : 'Withdraw this offer?'}
        description={confirm ? (confirm.action === 'send' ? `A real e-mail goes to ${confirm.offer.candidate}.` : confirm.offer.candidate) : ''}
        confirmLabel={confirm?.action === 'send' ? 'Send' : 'Withdraw'}
        onConfirm={async () => { if (!confirm) return; setBusy(true); const ok = await run(() => actOnOffer(confirm.offer.id, confirm.action)); setBusy(false); if (ok) setConfirm(null); }} />
    </Card>
  );
}

function OfferForm({ offer: o, data, run, onClose }: { offer: Offer | null; data: RecruitmentData; run: Run; onClose: () => void }) {
  const candidates = useQuery({ queryKey: ['live', 'candidates'], queryFn: fetchCandidates, enabled: !o });
  const letters = useQuery({ queryKey: ['live', 'talent-admin'], queryFn: fetchTalentAdmin });
  const [v, setV] = React.useState({
    template_id: o?.template_id ? String(o.template_id) : NONE,
    application_id: o ? String(o.application_id) : NONE, position: o?.position ?? '', salary: o?.salary ?? '', start_date: o?.start_date ?? '', expires_at: o?.expires_at ?? '',
    reporting_manager_id: o?.reporting_manager_id ? String(o.reporting_manager_id) : NONE, punch_in: o?.punch_in ?? '', punch_out: o?.punch_out ?? '', notes: o?.notes ?? '',
  });
  const [busy, setBusy] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveOffer(o?.id ?? null, {
      ...v, template_id: v.template_id === NONE ? null : Number(v.template_id), application_id: Number(v.application_id), position: v.position.trim(), salary: v.salary || null, start_date: v.start_date || null, expires_at: v.expires_at || null,
      reporting_manager_id: v.reporting_manager_id === NONE ? null : Number(v.reporting_manager_id), punch_in: v.punch_in || null, punch_out: v.punch_out || null, notes: v.notes || null,
    }));
    setBusy(false);
    if (ok) onClose();
  };
  const text = (label: string, key: keyof typeof v, type = 'text', required = false) => (
    <Field label={label} required={required}>{(f) => <Input {...f} type={type} maxLength={key === 'salary' ? 100 : 255} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(x) => !x && onClose()}>
      <DialogContent size="lg" title={o ? `Edit offer: ${o.candidate}` : 'New offer'} description="Saved as a draft. Approve it before it can be sent.">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {!o && <Field label="Candidate" required>{(f) => <Select {...f} value={v.application_id}
              onValueChange={(application_id) => set({ application_id, position: v.position || (candidates.data?.find((c) => String(c.id) === application_id)?.job_title ?? '') })}
              options={[{ value: NONE, label: 'Choose' }, ...(candidates.data ?? []).filter((c) => !['hired', 'rejected'].includes(c.status)).map((c) => ({ value: String(c.id), label: `${c.first_name} ${c.last_name} · ${c.job_title ?? ''}` }))]} />}</Field>}
            {text('Position', 'position', 'text', true)}
            {text('CTC', 'salary')}
            {text('Joining date', 'start_date', 'date')}
            {text('Answer by', 'expires_at', 'date')}
            <Field label="Reports to">{(f) => <Select {...f} value={v.reporting_manager_id} onValueChange={(reporting_manager_id) => set({ reporting_manager_id })} options={picks(data.options.staff, 'Not set')} />}</Field>
            {text('Day starts', 'punch_in', 'time')}
            {text('Day ends', 'punch_out', 'time')}
            <Field label="Letter template">{(f) => <Select {...f} value={v.template_id} onValueChange={(template_id) => set({ template_id })}
              options={[{ value: NONE, label: 'Standard wording' }, ...(letters.data?.templates ?? []).filter((t) => t.status === 'active' || String(t.id) === v.template_id).map((t) => ({ value: String(t.id), label: t.title }))]} />}</Field>
          </div>
          <Field label="Note to the candidate">{(f) => <Textarea {...f} rows={3} maxLength={5000} value={v.notes} onChange={(e) => set({ notes: e.target.value })} />}</Field>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={v.application_id === NONE || !v.position.trim()} onClick={save}>Save offer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
