'use client';
import * as React from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertOctagon, BookOpen, CalendarCheck, Check, CheckCircle2, CheckSquare, Clock, ExternalLink, FileText, RefreshCw, RotateCcw, UserCheck, Users, Video, type LucideIcon,
} from 'lucide-react';
import { KpiCard } from '@/components/cards/kpi-card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { SearchInput, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { run } from '@/features/exam/common';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { fetchActivityFeed, setTaskCompleted, type ActivityItem, type ActivityPriority } from '@/services/lms-activity';

const ALL = 'all';

const ICONS: Record<string, LucideIcon> = {
  Attendance: UserCheck, Homework: BookOpen, 'Task Management': CheckSquare, 'Lesson Plan': FileText, 'Virtual Classroom': Video, PTM: Users, Leave: CalendarCheck,
};

const TABS: { id: string; label: string; match: (a: ActivityItem, today: string) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'overdue', label: 'Overdue', match: (a) => a.status === 'Overdue' },
  { id: 'today', label: 'Due today', match: (a, today) => a.due_date === today && a.status !== 'Completed' },
  { id: 'assigned', label: 'Assigned tasks', match: (a) => a.type === 'Assigned Task' },
  { id: 'daily', label: 'Daily duties', match: (a) => a.type === 'Daily Activity' },
  { id: 'recurring', label: 'Recurring', match: (a) => a.type === 'Recurring Activity' },
  { id: 'completed', label: 'Completed', match: (a) => a.status === 'Completed' },
];

const priorityVariant: Record<ActivityPriority, 'danger' | 'warning' | 'neutral'> = { High: 'danger', Medium: 'warning', Low: 'neutral' };

function dueText(a: ActivityItem, today: string) {
  if (!a.due_date) return 'No date';
  const day = a.due_date === today ? 'Today' : fmtDate(a.due_date);
  if (!a.due_time) return day;
  const [h, m] = a.due_time.split(':').map(Number);
  return `${day}, ${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** The one thing that can be done from here (complete a task) and the link to where the rest is done. */
function Actions({ item, busy, onToggle }: { item: ActivityItem; busy: boolean; onToggle: (a: ActivityItem) => void }) {
  return (
    <>
      {item.task_id !== null && (
        <Button size="sm" variant="outline" loading={busy} onClick={() => onToggle(item)}>
          {item.status === 'Completed' ? <><RotateCcw aria-hidden />Reopen</> : <><Check aria-hidden />Mark complete</>}
        </Button>
      )}
      {item.url && <Button size="sm" variant="outline" asChild><a href={item.url} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />Open meeting</a></Button>}
      {item.action_menu !== null && item.action_label && <Button size="sm" asChild><Link href={`/m/${item.action_menu}`}>{item.action_label}</Link></Button>}
    </>
  );
}

export function ActivityScreen() {
  const { ready, institute_id, syear, term_id } = useLive();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState('all');
  const [priority, setPriority] = React.useState(ALL);
  const [search, setSearch] = React.useState('');
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const [reply, setReply] = React.useState('');
  const [busy, setBusy] = React.useState<number | null>(null);

  const feed = useQuery({ queryKey: ['live', 'lms-activity', institute_id, syear, term_id], queryFn: fetchActivityFeed, enabled: ready });
  const items = feed.data?.data ?? [];
  const today = feed.data?.meta.today ?? '';
  const count = (id: string) => items.filter((a) => TABS.find((t) => t.id === id)!.match(a, today)).length;
  const term = search.trim().toLowerCase();
  const shown = items.filter((a) => TABS.find((t) => t.id === tab)!.match(a, today)
    && (priority === ALL || a.priority === priority)
    && (!term || [a.title, a.description, a.module, a.assigned_by].some((v) => v.toLowerCase().includes(term))));
  const selected = items.find((a) => a.key === openKey) ?? null;
  const loading = !ready || feed.isLoading;
  const close = () => { setOpenKey(null); setReply(''); };

  const toggle = async (a: ActivityItem) => {
    if (a.task_id === null) return;
    setBusy(a.task_id);
    const ok = await run(() => setTaskCompleted(a.task_id!, a.status !== 'Completed', openKey === a.key && reply.trim() ? reply.trim() : undefined), qc, ['lms-activity'], a.status === 'Completed' ? 'Task reopened' : 'Task completed');
    setBusy(null);
    if (ok) close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          Your work in one place: tasks, today&apos;s attendance, homework, classes and requests{feed.data ? ` from ${fmtDate(feed.data.meta.from)} to ${fmtDate(feed.data.meta.to)}` : ''}.
        </p>
        <Button variant="outline" onClick={() => feed.refetch()} loading={feed.isRefetching}><RefreshCw aria-hidden />Refresh</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Overdue activities" value={String(count('overdue'))} icon={<AlertOctagon />} description="Action required" loading={loading} onClick={() => setTab('overdue')} />
        <KpiCard title="Due today" value={String(count('today'))} icon={<Clock />} description="Today's duties and deadlines" loading={loading} onClick={() => setTab('today')} />
        <KpiCard title="Assigned tasks" value={String(count('assigned'))} icon={<CheckSquare />} description="Tasks, meetings and requests" loading={loading} onClick={() => setTab('assigned')} />
        <KpiCard title="Completed" value={String(count('completed'))} icon={<CheckCircle2 />} description="Finished activities" loading={loading} onClick={() => setTab('completed')} />
      </div>

      <Card className="space-y-3 p-4">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex h-auto flex-wrap">
            {TABS.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label} <span className="tabular text-text-secondary">{count(t.id)}</span></TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <SearchInput aria-label="Search activities" placeholder="Search work, task or person" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
          <Select aria-label="Priority" value={priority} onValueChange={setPriority} options={[{ value: ALL, label: 'All priorities' }, ...(['High', 'Medium', 'Low'] as const).map((p) => ({ value: p, label: `${p} priority` }))]} />
        </div>
      </Card>

      {loading ? <div className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-44" />)}</div>
        : feed.error ? <Card><ErrorState description={(feed.error as Error).message} onRetry={() => feed.refetch()} /></Card>
          : shown.length === 0 ? <Card><EmptyState title="No activities" description={items.length ? 'Nothing matches this tab and search.' : 'You have no tasks or duties for this period.'} /></Card>
            : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {shown.map((a) => {
                  const Icon = ICONS[a.module] ?? CheckSquare;
                  return (
                    <li key={a.key}>
                      <Card className={cn('flex h-full flex-col justify-between gap-3 p-5', a.status === 'Overdue' && 'border-danger/40')}>
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-2 text-sm font-semibold text-primary"><Icon className="size-4" aria-hidden />{a.module}<Badge variant="neutral">{a.type}</Badge></span>
                            <Badge variant={priorityVariant[a.priority]}>{a.priority} priority</Badge>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <button type="button" className="text-left text-card-title text-navy hover:text-primary" onClick={() => setOpenKey(a.key)}>{a.title}</button>
                            <StatusBadge status={a.status} />
                          </div>
                          {a.description && <p className="line-clamp-3 text-sm text-text-secondary">{a.description}</p>}
                          <dl className="grid grid-cols-2 gap-3 text-sm">
                            <div><dt className="text-support text-text-secondary">Assigned by</dt><dd className="font-medium text-navy">{a.assigned_by}</dd></div>
                            <div className="text-right"><dt className="text-support text-text-secondary">Due</dt><dd className={cn('tabular font-semibold', a.status === 'Overdue' ? 'text-danger-fg' : 'text-navy')}>{dueText(a, today)}</dd></div>
                          </dl>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3">
                          <Button size="sm" variant="ghost" onClick={() => setOpenKey(a.key)}>Details</Button>
                          <Actions item={a} busy={busy === a.task_id && a.task_id !== null} onToggle={toggle} />
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}

      <Dialog open={selected !== null} onOpenChange={(o) => !o && close()}>
        {selected && (
          <DialogContent title={selected.title} description={`${selected.module} · ${selected.type}`} size="lg"
            footer={<><Button variant="outline" onClick={close}>Close</Button><Actions item={selected} busy={busy !== null} onToggle={toggle} /></>}>
            <div className="space-y-4 text-sm">
              <p className="whitespace-pre-line">{selected.description || 'No details added.'}</p>
              <dl className="grid gap-3 sm:grid-cols-2">
                {[['Assigned by', selected.assigned_by], ['Responsible', selected.assigned_to], ['Due', dueText(selected, today)], ['Priority', `${selected.priority} priority, ${selected.recurrence.toLowerCase()}`]].map(([label, value]) => (
                  <div key={label}><dt className="text-support text-text-secondary">{label}</dt><dd className="font-medium text-navy">{value}</dd></div>
                ))}
              </dl>
              <StatusBadge status={selected.status} />
              {selected.task_id !== null && selected.status !== 'Completed' && (
                <Field label="Reply (saved when you mark it complete)">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} />}</Field>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
