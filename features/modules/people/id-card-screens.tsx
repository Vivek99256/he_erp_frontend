'use client';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { SearchInput } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { day, Loading } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { fetchDrivers, fetchStaffCards, fetchStaffProfiles, fetchStudentCards, type CardData, type CardPerson } from '@/services/people-records';
import { ClassFilter, useClassScope } from './common';

const ALL = 'all';

// The cards are printed from a copy placed directly under <body>, so nothing of the app's layout can clip or split them.
const PRINT_CSS = `.people-print{display:none}
@page{size:A4 portrait;margin:8mm}
@media print{
  body > *:not(.people-print){display:none !important}
  .people-print{display:flex !important;flex-wrap:wrap;gap:4mm;align-content:flex-start}
  .people-print .idcard{break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}
}`;

function PrintCopy({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  return mounted ? createPortal(<div className="people-print theme-paper bg-white"><style>{PRINT_CSS}</style>{children}</div>, document.body) : null;
}

function IdCard({ p, data, staff }: { p: CardPerson; data: CardData; staff: boolean }) {
  const rows: [string, React.ReactNode][] = staff
    ? [['Staff no.', p.employee_no], ['Department', p.department], ['Mobile', p.mobile], ['Email', p.email], ['Birth date', p.dob ? day(p.dob) : null], ['Blood group', p.blood_group], ['Address', p.address]]
    : [['Enrolment', p.enrollment_no], ['Class', p.class], ['Roll no.', p.roll_no], ['Father', p.father_name], ['Mobile', p.mobile || p.mother_mobile], ['Birth date', p.dob ? day(p.dob) : null], ['Blood group', p.blood_group], ['Address', p.address],
      ['Vehicle', p.vehicle_number], ['Driver', [p.driver_name, p.driver_mobile].filter(Boolean).join(' ')]];
  return (
    <div className="idcard theme-paper flex h-[86mm] w-[54mm] shrink-0 flex-col overflow-hidden rounded-control border border-border bg-white text-center text-foreground">
      <div className="flex items-center gap-[1.5mm] border-b-2 border-navy px-[2mm] py-[1.5mm] text-left">
        {data.institute.logo && <img src={data.institute.logo} alt="" className="size-[9mm] shrink-0 object-contain" />}
        <div className="min-w-0">
          <p className="line-clamp-2 text-[7.5pt] font-bold leading-tight text-navy">{data.institute.name}</p>
          <p className="line-clamp-2 text-[5pt] leading-tight text-text-secondary">{data.institute.address}{data.institute.phone ? ` · ${data.institute.phone}` : ''}</p>
        </div>
      </div>
      <p className="bg-primary-soft py-[0.6mm] text-[6pt] font-semibold uppercase tracking-wide text-navy">{staff ? 'Staff identity card' : 'Student identity card'} · {data.academic_year}</p>
      <div className="mx-auto mt-[1.5mm] flex h-[22mm] w-[18mm] shrink-0 items-center justify-center overflow-hidden border border-border bg-background">
        {p.photo ? <img src={p.photo} alt={`Photo of ${p.name}`} className="size-full object-cover" /> : <span className="text-[6pt] text-text-muted">No photo</span>}
      </div>
      <p className="mt-[1mm] line-clamp-2 px-[2mm] text-[8pt] font-bold leading-tight">{p.name}</p>
      {staff && p.profile && <p className="text-[6pt] leading-tight text-text-secondary">{p.profile}</p>}
      <dl className="mt-[1mm] min-h-0 flex-1 overflow-hidden px-[2mm] text-left text-[6pt] leading-[1.35]">
        {rows.filter(([, x]) => x !== null && x !== undefined && x !== '').map(([label, x]) => (
          <div key={label} className="flex gap-[1mm]"><dt className="w-[15mm] shrink-0 text-text-secondary">{label}</dt><dd className="line-clamp-2 min-w-0 break-words font-medium">{x}</dd></div>
        ))}
      </dl>
      <p className="px-[2mm] pb-[1mm] text-right text-[5.5pt] text-text-secondary">Principal</p>
    </div>
  );
}

/** Tick the people, look at their cards, print. Nothing is saved. */
function CardSheet({ data, staff }: { data: CardData; staff: boolean }) {
  const [picked, setPicked] = React.useState<Set<number>>(() => new Set(data.data.map((p) => p.id)));
  const [search, setSearch] = React.useState('');
  React.useEffect(() => { setPicked(new Set(data.data.map((p) => p.id))); setSearch(''); }, [data]);
  const needle = search.trim().toLowerCase();
  const list = needle ? data.data.filter((p) => `${p.name} ${p.enrollment_no ?? ''} ${p.employee_no ?? ''}`.toLowerCase().includes(needle)) : data.data;
  const chosen = data.data.filter((p) => picked.has(p.id));
  const toggle = (id: number, on: boolean) => setPicked((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  if (data.data.length === 0) return <Card><EmptyState title="Nobody to print" description="No one matches these choices." /></Card>;
  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <Card className="flex max-h-[36rem] flex-col overflow-hidden">
        <div className="space-y-2 border-b border-border p-3">
          <SearchInput aria-label="Find in the list" placeholder="Find by name or number" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={chosen.length === data.data.length} onCheckedChange={(c) => setPicked(new Set(c ? data.data.map((p) => p.id) : []))} />Select all ({data.data.length})</label>
        </div>
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
          {list.map((p) => (
            <li key={p.id}><label className="flex items-center gap-2 px-3 py-2 text-sm"><Checkbox checked={picked.has(p.id)} onCheckedChange={(c) => toggle(p.id, c === true)} />
              <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-support text-text-secondary">{staff ? p.profile : p.enrollment_no}{p.photo ? '' : ' · no photo'}</span></span></label></li>
          ))}
        </ul>
      </Card>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-text-secondary">{chosen.length} card{chosen.length === 1 ? '' : 's'} of 54 × 86 mm.</p>
          <Button onClick={() => window.print()} disabled={chosen.length === 0}><Printer className="size-3.5" />Print cards</Button>
        </div>
        <div className="flex max-h-[40rem] flex-wrap gap-3 overflow-auto">{chosen.map((p) => <IdCard key={p.id} p={p} data={data} staff={staff} />)}</div>
      </div>
      <PrintCopy>{chosen.map((p) => <IdCard key={p.id} p={p} data={data} staff={staff} />)}</PrintCopy>
    </div>
  );
}

export function StudentCardsScreen() {
  const { ready, institute_id } = useLive();
  const { scope, setScope, params, key } = useClassScope();
  const [driver, setDriver] = React.useState(ALL);
  React.useEffect(() => setDriver(ALL), [institute_id]);
  const drivers = useQuery({ queryKey: ['live', 'people-card-drivers', institute_id], queryFn: fetchDrivers, enabled: ready, retry: false });
  const q = useQuery({
    queryKey: ['live', 'people-student-cards', ...key, driver],
    queryFn: () => fetchStudentCards({ ...params, driver_id: driver === ALL ? undefined : driver }), enabled: ready && !!scope.standardId, retry: false,
  });
  return (
    <div className="space-y-4">
      <ClassFilter value={scope} onChange={setScope}>
        <Field label="Transport driver">{(a) => <Select {...a} value={driver} onValueChange={setDriver} options={[{ value: ALL, label: 'Any / no transport' }, ...(drivers.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))]} />}</Field>
      </ClassFilter>
      {!scope.standardId ? <Card><EmptyState title="Choose a semester" description="Its students' identity cards are prepared here for printing." /></Card>
        : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Card><Loading /></Card> : <CardSheet data={q.data} staff={false} />}
    </div>
  );
}

export function StaffCardsScreen() {
  const { ready, institute_id } = useLive();
  const [profile, setProfile] = React.useState('');
  React.useEffect(() => setProfile(''), [institute_id]);
  const profiles = useQuery({ queryKey: ['live', 'people-card-profiles', institute_id], queryFn: fetchStaffProfiles, enabled: ready, retry: false });
  const q = useQuery({ queryKey: ['live', 'people-staff-cards', institute_id, profile], queryFn: () => fetchStaffCards(profile), enabled: ready && !!profile, retry: false });
  return (
    <div className="space-y-4">
      <Card className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="User profile" required>{(a) => <Select {...a} value={profile} placeholder="Choose a profile" onValueChange={setProfile} options={(profiles.data ?? []).map((p) => ({ value: String(p.id), label: p.name }))} />}</Field>
      </Card>
      {profiles.error ? <ErrorState description={(profiles.error as Error).message} onRetry={() => profiles.refetch()} />
        : !profile ? <Card><EmptyState title="Choose a user profile" description="The staff of that profile and their identity cards appear here." /></Card>
          : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Card><Loading /></Card> : <CardSheet data={q.data} staff />}
    </div>
  );
}
