'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareReply, Search } from 'lucide-react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { FormDialog, run } from '@/features/exam/common';
import { day } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { useScopeFilter } from '@/hooks/use-scope-filter';
import { fetchParentMessages, replyToParent, type ParentMessage } from '@/services/desk';

const KEY = 'desk-parent-messages';

const columns: ColumnDef<ParentMessage>[] = [
  { accessorKey: 'date', header: 'Date', cell: ({ row }) => day(row.original.date) },
  { accessorKey: 'student_name', header: 'Student' },
  { id: 'class', header: 'Semester / Division', accessorFn: (r) => `${r.standard} / ${r.division}` },
  { accessorKey: 'mobile', header: 'Mobile' },
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'message', header: 'Message', cell: ({ row }) => <span className="block max-w-xs whitespace-pre-wrap">{row.original.message}</span> },
  { accessorKey: 'reply', header: 'Reply', cell: ({ row }) => (row.original.reply ? <span className="block max-w-xs whitespace-pre-wrap">{row.original.reply}</span> : <span className="text-text-secondary">Not replied</span>) },
  { accessorKey: 'reply_by', header: 'Replied by' },
  { accessorKey: 'reply_on', header: 'Replied on', cell: ({ row }) => day(row.original.reply_on) },
];

export function ParentMessagesScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [std, setStd] = React.useState('');
  const [div, setDiv] = React.useState('');
  const scope = useScopeFilter(std, div, (s, d) => { setStd(s); setDiv(d); });
  const [applied, setApplied] = React.useState<Record<string, string>>({});
  const [replying, setReplying] = React.useState<ParentMessage | null>(null);
  React.useEffect(() => { setApplied({}); }, [institute_id, syear, term_id]);
  const q = useQuery({ queryKey: ['live', KEY, institute_id, syear, term_id, applied], queryFn: () => fetchParentMessages(applied), enabled: ready, retry: false });

  const show = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied({ from_date: from, to_date: to, grade_id: scope.value.gradeId, standard_id: std, division_id: div });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={show} className="grid items-end gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
        <Field label="From">{(a) => <DatePicker {...a} value={from} onValueChange={setFrom} placeholder="Any date" />}</Field>
        <Field label="To">{(a) => <DatePicker {...a} value={to} onValueChange={setTo} placeholder="Any date" />}</Field>
        <AcademicScopeSelects {...scope} allLabels={{ grade: 'All sections', standard: 'All semesters', division: 'All divisions' }} />
        <Button type="submit"><Search />Show</Button>
      </form>
      <EnterpriseDataTable<ParentMessage>
        columns={columns}
        data={q.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={!ready || q.isLoading}
        error={q.error ? (q.error as Error).message : null}
        onRetry={() => q.refetch()}
        rowActions={[{ label: 'Reply', icon: <MessageSquareReply />, onClick: (row) => setReplying(row) }]}
        exportName="Parent communication"
        emptyTitle="No messages from parents"
        emptyDescription="Nothing was sent for the classes and dates chosen."
      />
      {replying && <ReplyForm message={replying} onClose={() => setReplying(null)} />}
    </div>
  );
}

function ReplyForm({ message, onClose }: { message: ParentMessage; onClose: () => void }) {
  const qc = useQueryClient();
  const [reply, setReply] = React.useState(message.reply);
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await run(() => replyToParent(message.id, reply.trim()), qc, [KEY], 'Reply saved');
    setSaving(false);
    if (ok) onClose();
  };
  return (
    <FormDialog open title={`Reply · ${message.student_name}`} size="md" submitLabel="Send reply" saving={saving} onClose={onClose} onSubmit={submit}>
      <div className="rounded-control bg-background p-3 text-sm">
        <p className="font-medium">{message.title}</p>
        <p className="whitespace-pre-wrap text-text-secondary">{message.message}</p>
      </div>
      <Field label="Reply" required>{(a) => <Textarea {...a} value={reply} rows={4} maxLength={2000} required onChange={(e) => setReply(e.target.value)} />}</Field>
      <p className="text-support text-text-secondary">The parent is notified in the mobile app.</p>
    </FormDialog>
  );
}
