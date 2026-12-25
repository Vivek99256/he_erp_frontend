'use client';
import * as React from 'react';
import { ArrowRight, CalendarDays, Check, GraduationCap, MapPin, Plus, Users, X } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { MetricCard } from '@/components/cards/cards';
import { PageHeader } from '@/components/layout/page-header';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Avatar } from '@/components/ui/avatar';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MultiSelect } from '@/components/ui/combobox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { CustomProps } from '@/features/engine/types';
import { cn } from '@/lib/utils';
import { COMPANIES, fmtDate, MOCK_NOTICE, personName, PROGRAMS, rngFor } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';

const ROUND_NAMES = ['Registration', 'Aptitude test', 'Technical interview', 'HR interview', 'Offer'] as const;
const DRIVE_MODES = ['On campus', 'Off campus', 'Pool campus', 'Virtual'];
type DriveStatus = 'Draft' | 'Published' | 'Open' | 'Closed' | 'In progress' | 'Completed' | 'Cancelled';
/** Furthest round index already started for each drive status (the current round). */
const PROGRESS: Record<DriveStatus, number> = { Draft: 0, Published: 0, Open: 0, Closed: 1, 'In progress': 2, Completed: 4, Cancelled: 0 };

interface Drive {
  id: string; company: string; role: string; mode: string; date: string; deadline: string; venue: string; ctc: number; openings: number; status: DriveStatus;
  minCgpa: number; maxBacklogs: number; programs: string[]; passingYear: number; eligible: number; registered: number;
}
const DRIVES: Drive[] = [
  { id: 'dr-1', company: 'TCS', role: 'Digital engineer', mode: 'On campus', date: '2026-08-05', deadline: '2026-08-01', venue: 'Seminar hall', ctc: 7.0, openings: 25, status: 'Completed', minCgpa: 6.5, maxBacklogs: 0, programs: ['B.Tech', 'M.Tech'], passingYear: 2027, eligible: 212, registered: 148 },
  { id: 'dr-2', company: 'Infosys', role: 'Systems engineer', mode: 'On campus', date: '2026-08-14', deadline: '2026-08-10', venue: 'Auditorium', ctc: 4.5, openings: 40, status: 'In progress', minCgpa: 6.0, maxBacklogs: 1, programs: ['B.Tech', 'MBA', 'M.Sc'], passingYear: 2027, eligible: 276, registered: 191 },
  { id: 'dr-3', company: 'L&T', role: 'Graduate engineer trainee', mode: 'On campus', date: '2026-08-21', deadline: '2026-08-17', venue: 'Block B - 12', ctc: 6.2, openings: 15, status: 'Open', minCgpa: 7.0, maxBacklogs: 0, programs: ['B.Tech'], passingYear: 2027, eligible: 118, registered: 64 },
  { id: 'dr-4', company: 'Deloitte', role: 'Analyst', mode: 'Virtual', date: '2026-08-26', deadline: '2026-08-20', venue: 'Online assessment', ctc: 8.5, openings: 10, status: 'Open', minCgpa: 7.5, maxBacklogs: 0, programs: ['B.Tech', 'MBA'], passingYear: 2027, eligible: 94, registered: 52 },
  { id: 'dr-5', company: 'HDFC Bank', role: 'Management trainee', mode: 'On campus', date: '2026-09-02', deadline: '2026-08-28', venue: 'Block C - 3', ctc: 5.4, openings: 20, status: 'Published', minCgpa: 6.0, maxBacklogs: 1, programs: ['MBA', 'BBA'], passingYear: 2027, eligible: 88, registered: 0 },
  { id: 'dr-6', company: 'Bosch', role: 'Design engineer', mode: 'Pool campus', date: '2026-08-18', deadline: '2026-08-13', venue: 'City convention centre', ctc: 6.8, openings: 12, status: 'Closed', minCgpa: 7.0, maxBacklogs: 0, programs: ['B.Tech'], passingYear: 2027, eligible: 102, registered: 58 },
  { id: 'dr-7', company: 'Zoho', role: 'Member technical staff', mode: 'Off campus', date: '2026-09-09', deadline: '2026-09-04', venue: 'Company office, Chennai', ctc: 9.0, openings: 8, status: 'Draft', minCgpa: 7.5, maxBacklogs: 0, programs: ['B.Tech', 'M.Tech'], passingYear: 2027, eligible: 70, registered: 0 },
  { id: 'dr-8', company: 'Capgemini', role: 'Analyst', mode: 'On campus', date: '2026-07-28', deadline: '2026-07-24', venue: 'Seminar hall', ctc: 4.0, openings: 30, status: 'Cancelled', minCgpa: 6.0, maxBacklogs: 2, programs: ['B.Tech', 'B.Sc', 'M.Sc'], passingYear: 2027, eligible: 190, registered: 71 },
];

interface Candidate { id: string; name: string; program: string; cgpa: number; stage: number; rejected: boolean }

function roundStatus(d: Drive, idx: number): string {
  if (d.status === 'Cancelled') return 'Cancelled';
  const p = PROGRESS[d.status];
  if (d.status === 'Completed') return 'Completed';
  if (idx < p) return 'Completed';
  if (idx === p && (d.status === 'In progress' || d.status === 'Open' || d.status === 'Closed')) return 'In progress';
  return 'Scheduled';
}

/** Candidates for a drive: everyone who registered (capped for the demo) sits at the furthest round they reached. */
function genCandidates(d: Drive): Candidate[] {
  const r = rngFor(`candidates|${d.id}`);
  const p = PROGRESS[d.status];
  const n = Math.min(d.registered, 44);
  const weights = [10, 6, 4, 2.5, 1.5].slice(0, p + 1).map((w, i) => (i === p ? w * 1.4 : w));
  return Array.from({ length: n }, (_, i) => {
    const reach = r.weighted([0, 1, 2, 3, 4].slice(0, p + 1), weights);
    return { id: `${d.id}-c${i}`, name: personName(r), program: r.pick(d.programs.length ? d.programs : [...PROGRAMS]), cgpa: r.int(Math.round(d.minCgpa * 10), 98) / 10, stage: reach, rejected: reach < p };
  });
}

/** Placement drives: list of drives plus a pipeline view that moves candidates across rounds. */
export function PlacementDrivesScreen({ label }: CustomProps) {
  const [tab, setTab] = React.useState('drives');
  const [driveId, setDriveId] = React.useState(DRIVES[1].id);
  const [moved, setMoved] = React.useState<Record<string, Candidate[]>>({});
  const [showRejected, setShowRejected] = React.useState(false);
  const [creating, setCreating] = React.useState(false);
  const drive = DRIVES.find((d) => d.id === driveId) ?? DRIVES[0];
  const candidates = React.useMemo(() => moved[drive.id] ?? genCandidates(drive), [moved, drive]);
  const update = (fn: (list: Candidate[]) => Candidate[]) => setMoved((m) => ({ ...m, [drive.id]: fn(m[drive.id] ?? genCandidates(drive)) }));

  const columns = React.useMemo<ColumnDef<Drive, any>[]>(() => [
    { accessorKey: 'company', header: 'Company', cell: ({ row }) => <div className="leading-tight"><p className="font-medium">{row.original.company}</p><p className="text-support text-subtle">{row.original.role}</p></div> },
    { accessorKey: 'mode', header: 'Mode', filterFn: 'equalsString' },
    { accessorKey: 'date', header: 'Drive date', cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> },
    { accessorKey: 'deadline', header: 'Registration deadline', cell: ({ getValue }) => <span className="tabular text-subtle">{fmtDate(getValue<string>())}</span> },
    { accessorKey: 'ctc', header: 'CTC (LPA)', cell: ({ getValue }) => <span className="tabular">{getValue<number>().toFixed(1)}</span> },
    { accessorKey: 'openings', header: 'Openings', cell: ({ getValue }) => <span className="tabular">{getValue<number>()}</span> },
    { id: 'elig', header: 'Registered / eligible', accessorFn: (d) => d.registered, cell: ({ row }) => <span className="tabular">{row.original.registered} / {row.original.eligible}</span> },
    { id: 'rules', header: 'Eligibility', accessorFn: (d) => d.minCgpa, cell: ({ row }) => <span className="text-support text-text-secondary">CGPA {row.original.minCgpa.toFixed(1)}+, backlogs up to {row.original.maxBacklogs}</span> },
    { accessorKey: 'status', header: 'Status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
  ], []);

  const openPipeline = (d: Drive) => { setDriveId(d.id); setTab('pipeline'); };

  return (
    <>
      <div className="no-print"><PageHeader title={label} description="Plan campus drives, set eligibility and move candidates through the selection rounds."
        actions={<Button onClick={() => setCreating(true)}><Plus />New drive</Button>} /></div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList><TabsTrigger value="drives">All drives</TabsTrigger><TabsTrigger value="pipeline">Drive pipeline</TabsTrigger></TabsList>
        <TabsContent value="drives" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Drives this season" value={String(DRIVES.length)} hint="Season 2026-27" />
            <MetricCard label="Registrations open" value={String(DRIVES.filter((d) => d.status === 'Open').length)} />
            <MetricCard label="Students registered" value={String(DRIVES.reduce((a, d) => a + d.registered, 0))} />
            <MetricCard label="Highest CTC" value={`${Math.max(...DRIVES.map((d) => d.ctc)).toFixed(1)} LPA`} />
          </div>
          <EnterpriseDataTable<Drive>
            columns={columns} data={DRIVES} getRowId={(d) => d.id} exportName="placement-drives" searchPlaceholder="Search company or role"
            filters={[{ id: 'status', label: 'Status', type: 'select', options: ['Draft', 'Published', 'Open', 'Closed', 'In progress', 'Completed', 'Cancelled'].map((v) => ({ value: v, label: v })) }, { id: 'mode', label: 'Mode', type: 'select', options: DRIVE_MODES.map((v) => ({ value: v, label: v })) }]}
            rowActions={[{ label: 'Open pipeline', icon: <ArrowRight />, onClick: openPipeline }, { label: 'Edit drive', onClick: (d) => toast.info(`Edit ${d.company} drive`, 'Sample screen: no server is connected') }, { label: 'Cancel drive', destructive: true, onClick: (d) => toast.info(`Cancel ${d.company} drive`, 'A reason is required (sample)') }]} />
        </TabsContent>
        <TabsContent value="pipeline"><Pipeline drive={drive} onPick={setDriveId} candidates={candidates} showRejected={showRejected} onShowRejected={setShowRejected}
          onAdvance={(id) => { update((l) => l.map((c) => (c.id === id ? { ...c, stage: Math.min(4, c.stage + 1) } : c))); toast.success('Moved to next round'); }}
          onReject={(id) => { update((l) => l.map((c) => (c.id === id ? { ...c, rejected: true } : c))); toast.info('Candidate rejected for this drive'); }} /></TabsContent>
      </Tabs>
      <NewDriveDialog open={creating} onOpenChange={setCreating} />
      <p className="mt-3 text-support text-subtle no-print">{MOCK_NOTICE}</p>
    </>
  );
}

function Pipeline({ drive, candidates, onPick, showRejected, onShowRejected, onAdvance, onReject }: {
  drive: Drive; candidates: Candidate[]; onPick: (id: string) => void; showRejected: boolean; onShowRejected: (v: boolean) => void; onAdvance: (id: string) => void; onReject: (id: string) => void;
}) {
  const active = candidates.filter((c) => !c.rejected);
  const offers = active.filter((c) => c.stage === 4).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full max-w-sm"><Field label="Drive">{(a) => <Select {...a} value={drive.id} onValueChange={onPick} options={DRIVES.map((d) => ({ value: d.id, label: `${d.company} - ${d.role}` }))} />}</Field></div>
        <label className="flex items-center gap-2 text-sm"><Switch checked={showRejected} onCheckedChange={onShowRejected} aria-label="Show rejected candidates" />Show rejected candidates</label>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex flex-wrap items-center gap-2"><h2 className="text-section text-navy">{drive.company}</h2><StatusBadge status={drive.status} /></div><p className="text-sm text-text-secondary">{drive.role} - {drive.ctc.toFixed(1)} LPA - {drive.openings} openings</p></div>
          <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-1.5"><CalendarDays className="size-4 text-text-secondary" aria-hidden /><div><dt className="sr-only">Drive date</dt><dd>{fmtDate(drive.date)}</dd></div></div>
            <div className="flex items-center gap-1.5"><MapPin className="size-4 text-text-secondary" aria-hidden /><div><dt className="sr-only">Venue</dt><dd>{drive.venue}</dd></div></div>
            <div className="flex items-center gap-1.5"><Users className="size-4 text-text-secondary" aria-hidden /><div><dt className="sr-only">Registered</dt><dd className="tabular">{drive.registered} of {drive.eligible} eligible</dd></div></div>
          </dl>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4 text-support text-text-secondary">
          <GraduationCap className="size-4" aria-hidden /><span>Eligibility:</span>
          <Badge variant="neutral">CGPA {drive.minCgpa.toFixed(1)} or above</Badge><Badge variant="neutral">Active backlogs up to {drive.maxBacklogs}</Badge>
          {drive.programs.map((pg) => <Badge key={pg} variant="neutral">{pg}</Badge>)}<Badge variant="neutral">Passing year {drive.passingYear}</Badge>
          <span className="ml-auto">Registration closes {fmtDate(drive.deadline)}</span>
        </div>
      </Card>

      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5" aria-label="Selection rounds">
        {ROUND_NAMES.map((name, i) => {
          const st = roundStatus(drive, i);
          const count = active.filter((c) => c.stage === i).length;
          return (
            <li key={name} aria-current={st === 'In progress' ? 'step' : undefined} className={cn('rounded-card border bg-surface p-3', st === 'In progress' ? 'border-primary' : 'border-border')}>
              <div className="flex items-center justify-between gap-2"><span className="text-support text-text-secondary">Round {i + 1}</span><StatusBadge status={st} /></div>
              <p className="mt-1 text-sm font-medium text-navy">{name}</p>
              <p className="text-support text-text-secondary">{i === 4 ? `${offers} offered` : `${count} here`}</p>
            </li>
          );
        })}
      </ol>

      {drive.registered === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-text-secondary">No registrations yet. The pipeline fills once students register, from {fmtDate(drive.date)} for this drive.</CardContent></Card>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2" role="group" aria-label="Candidates by round">
          {ROUND_NAMES.map((name, i) => {
            const inCol = candidates.filter((c) => c.stage === i && (showRejected || !c.rejected));
            const rejectedHere = candidates.filter((c) => c.stage === i && c.rejected).length;
            return (
              <section key={name} aria-label={name} className="flex w-[16.25rem] shrink-0 flex-col rounded-card border border-border bg-background">
                <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2"><h3 className="text-sm font-semibold text-navy">{name}</h3><Badge variant="neutral">{candidates.filter((c) => c.stage === i && !c.rejected).length}</Badge></header>
                <ul className="max-h-[26rem] min-h-24 space-y-2 overflow-y-auto p-2">
                  {inCol.length === 0 && <li className="px-2 py-6 text-center text-support text-text-secondary">No candidates</li>}
                  {inCol.map((c) => (
                    <li key={c.id} className={cn('rounded-control border border-border bg-surface p-2.5', c.rejected && 'opacity-70')}>
                      <div className="flex items-center gap-2"><Avatar name={c.name} size="sm" /><div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-medium">{c.name}</p><p className="text-support text-subtle">{c.program} - CGPA {c.cgpa.toFixed(1)}</p></div></div>
                      <div className="mt-2 flex items-center justify-between gap-1">
                        {c.rejected ? <StatusBadge status="Rejected" /> : i === 4 ? <StatusBadge status="Selected" /> : <span className="text-support text-text-secondary">{drive.status === 'Completed' ? 'Result final' : 'Awaiting result'}</span>}
                        {!c.rejected && i < 4 && drive.status !== 'Completed' && drive.status !== 'Cancelled' && (
                          <span className="flex gap-1">
                            <Button size="icon-sm" variant="outline" aria-label={`Reject ${c.name}`} onClick={() => onReject(c.id)}><X /></Button>
                            <Button size="icon-sm" variant="secondary" aria-label={`Move ${c.name} to ${ROUND_NAMES[i + 1]}`} onClick={() => onAdvance(c.id)}>{i === 3 ? <Check /> : <ArrowRight />}</Button>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {rejectedHere > 0 && !showRejected && <p className="border-t border-border px-3 py-1.5 text-support text-text-secondary">{rejectedHere} not selected after this round</p>}
              </section>
            );
          })}
        </div>
      )}
      <p className="text-support text-text-secondary no-print">Moving a candidate records the round result. Final offers are issued from the Offers screen after TPO verification.</p>
    </div>
  );
}

function NewDriveDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [company, setCompany] = React.useState('');
  const [role, setRole] = React.useState('');
  const [mode, setMode] = React.useState('On campus');
  const [date, setDate] = React.useState<string | undefined>();
  const [deadline, setDeadline] = React.useState<string | undefined>();
  const [ctc, setCtc] = React.useState('');
  const [cgpa, setCgpa] = React.useState('6.0');
  const [backlogs, setBacklogs] = React.useState('0');
  const [programs, setPrograms] = React.useState<string[]>(['B.Tech']);
  const [error, setError] = React.useState('');
  const submit = () => {
    if (!company || !role.trim() || !date || !deadline) { setError('Company, role, drive date and registration deadline are required.'); return; }
    if (deadline > date) { setError('Registration must close on or before the drive date.'); return; }
    setError(''); onOpenChange(false);
    toast.success('Drive saved as draft', `${company}, ${role}. Publish it to open registrations.`);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" title="New placement drive" description="Eligibility is copied to the drive and checked against each student's record when they register."
        footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={submit}>Save as draft</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Company" required>{(a) => <Select {...a} value={company} onValueChange={setCompany} options={[...COMPANIES].map((c) => ({ value: c, label: c }))} placeholder="Select company" />}</Field>
          <Field label="Role" required>{(a) => <Input {...a} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Software engineer" />}</Field>
          <Field label="Drive mode" required>{(a) => <Select {...a} value={mode} onValueChange={setMode} options={DRIVE_MODES.map((m) => ({ value: m, label: m }))} />}</Field>
          <Field label="CTC (LPA)">{(a) => <Input {...a} inputMode="decimal" value={ctc} onChange={(e) => setCtc(e.target.value.replace(/[^\d.]/g, ''))} placeholder="6.5" />}</Field>
          <Field label="Drive date" required>{(a) => <DatePicker {...a} value={date} onValueChange={setDate} />}</Field>
          <Field label="Registration deadline" required>{(a) => <DatePicker {...a} value={deadline} onValueChange={setDeadline} />}</Field>
          <Field label="Minimum CGPA">{(a) => <Input {...a} inputMode="decimal" value={cgpa} onChange={(e) => setCgpa(e.target.value.replace(/[^\d.]/g, ''))} />}</Field>
          <Field label="Active backlogs allowed">{(a) => <Input {...a} inputMode="numeric" value={backlogs} onChange={(e) => setBacklogs(e.target.value.replace(/\D/g, ''))} />}</Field>
          <Field label="Eligible programmes" className="sm:col-span-2">{(a) => <MultiSelect {...a} value={programs} onValueChange={setPrograms} options={[...PROGRAMS].map((p) => ({ value: p, label: p }))} />}</Field>
        </div>
        {error && <p role="alert" className="mt-3 text-support text-danger-fg">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
