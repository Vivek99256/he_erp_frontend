'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Reply } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { OpenFile } from '@/features/office/common';
import { fetchLeaves, replyLeave, type LeaveRow } from '@/services/comm-content';
import { toast } from '@/stores/toast-store';
import { ListCard, ListFilters, saveError, TD, TH, useListState } from './common';

/** Leave applications sent by students from the app (legacy: leave_application). */
export function LeaveApplicationScreen() {
  const list = useListState();
  const qc = useQueryClient();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [status, setStatus] = React.useState('all');
  const [replying, setReplying] = React.useState<LeaveRow | null>(null);
  React.useEffect(() => { list.setPage(1); }, [from, to, status]); // eslint-disable-line react-hooks/exhaustive-deps
  const params = { ...list.params, from: from || undefined, to: to || undefined, status: status === 'all' ? undefined : status };
  const q = useQuery({ queryKey: ['live', 'comm-leaves', list.institute_id, list.syear, list.term_id, params], queryFn: () => fetchLeaves(params), enabled: list.ready, staleTime: 0, retry: false });
  const statuses = q.data?.meta.statuses ?? [];
  return (
    <div className="space-y-4">
      <ListFilters scope={list.scope} onScope={list.setScope} search={list.search} onSearch={list.setSearch} placeholder="Search student or message">
        <Field label="Applied from" className="w-40">{(a) => <DatePicker id={a.id} value={from} onValueChange={setFrom} placeholder="Any" />}</Field>
        <Field label="Applied to" className="w-40">{(a) => <DatePicker id={a.id} value={to} min={from || undefined} onValueChange={setTo} placeholder="Any" />}</Field>
        <Field label="Status" className="w-52">{(a) => <Select {...a} value={status} onValueChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'Pending', label: 'Pending' }, ...statuses.map((s) => ({ value: s, label: s }))]} />}</Field>
        {(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
      </ListFilters>
      <ListCard<LeaveRow> query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={list.filtered || !!(from || to) || status !== 'all'} minWidth="min-w-[60rem]"
        empty={{ title: 'No leave applications', description: 'Applications students send from the app for this term appear here.' }}
        head={<><th className={TH}>Student</th><th className={TH}>Class</th><th className={TH}>Applied</th><th className={TH}>Leave</th><th className={TH}>Message</th><th className={TH}>Reply</th><th className={TH}>Status</th><th className={`${TH} w-24 text-right`}>Actions</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={TD}><span className="font-medium">{r.student}</span><span className="block text-support text-text-secondary">{[r.enrollment_no, r.mobile].filter(Boolean).join(' · ')}</span></td>
            <td className={TD}>{r.standard}{r.division ? ` / ${r.division}` : ''}</td>
            <td className={`${TD} whitespace-nowrap`}>{day(r.apply_date)}</td>
            <td className={`${TD} whitespace-nowrap`}>{day(r.from_date)}<span className="block text-support text-text-secondary">to {day(r.to_date)}</span></td>
            <td className={TD}><span className="font-medium">{r.title}</span><span className="block max-w-xs whitespace-pre-wrap text-support text-text-secondary">{r.message}</span>{r.has_file && <OpenFile path={`comm/leave-applications/${r.id}/file`} label="Attachment" />}</td>
            <td className={TD}>{r.reply ? <><span className="block max-w-xs whitespace-pre-wrap">{r.reply}</span><span className="text-support text-text-secondary">{[r.replied_by, r.reply_on && day(r.reply_on)].filter(Boolean).join(' · ')}</span></> : '-'}</td>
            <td className={TD}><StatusBadge status={r.status ?? 'Pending'} /></td>
            <td className={`${TD} text-right`}><Button size="sm" variant="outline" onClick={() => setReplying(r)}><Reply className="size-3.5" />Reply</Button></td>
          </tr>
        )} />
      {replying && <ReplyDialog row={replying} statuses={statuses} onClose={() => setReplying(null)} onSaved={() => { setReplying(null); qc.invalidateQueries({ queryKey: ['live', 'comm-leaves'] }); }} />}
    </div>
  );
}

function ReplyDialog({ row, statuses, onClose, onSaved }: { row: LeaveRow; statuses: string[]; onClose: () => void; onSaved: () => void }) {
  const [reply, setReply] = React.useState(row.reply ?? '');
  const [status, setStatus] = React.useState(row.status && statuses.includes(row.status) ? row.status : '');
  const [notify, setNotify] = React.useState(true);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reply.trim() && !status) { setErrors({ reply: 'Write a reply or choose a status.' }); return; }
    setErrors({});
    setSaving(true);
    try { toast.success('Saved', (await replyLeave(row.id, { reply: reply.trim(), status, notify })).message); onSaved(); } catch (err) { saveError(err, setErrors); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={`Reply to ${row.student}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="rounded-control border border-border bg-background p-3 text-sm">
        <p className="text-support text-text-secondary">Student&apos;s message</p>
        <p className="whitespace-pre-wrap">{row.message || '-'}</p>
      </div>
      <Field label="Status" error={errors.status}>{(a) => <Select {...a} value={status} placeholder="Choose status" onValueChange={setStatus} options={statuses.map((s) => ({ value: s, label: s }))} />}</Field>
      <Field label="Reply" error={errors.reply}>{(a) => <Textarea {...a} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={notify} onCheckedChange={(x) => setNotify(x === true)} />Notify the student&apos;s app (needs both a reply and a status)</label>
    </FormDialog>
  );
}
