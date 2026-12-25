'use client';
import * as React from 'react';
import { Download, Printer, QrCode } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE, fmtDate, phone, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { BLOOD_GROUPS, DIV_LIST, PROGRAM_LIST, SEM_LIST, makeRoster, opts } from '@/features/academics/data';

/** A QR-like pattern (decorative: seeded cells). */
function Qr({ seed }: { seed: string }) {
  const r = rngFor(`qr|${seed}`);
  const cells = Array.from({ length: 49 }, () => r.chance(0.5));
  return <div className="grid size-16 grid-cols-7 gap-px rounded-control border border-border bg-surface p-1" role="img" aria-label="QR code placeholder">{cells.map((on, i) => <span key={i} className={on ? 'bg-navy' : 'bg-surface'} />)}</div>;
}

function IdCard({ name, enrollment, program, sem, div, blood, side }: { name: string; enrollment: string; program: string; sem: string; div: string; blood: string; side: 'front' | 'back' }) {
  return (
    <div className="mx-auto w-full max-w-[17.5rem] overflow-hidden rounded-card border border-border bg-surface shadow-card">
      <div className="flex items-center gap-2 bg-primary px-4 py-3 text-primary-foreground"><span className="flex size-8 items-center justify-center rounded-full bg-surface/20 text-xs font-bold">EV</span><div className="leading-tight"><p className="text-sm font-bold">EduVanta Institute</p><p className="text-support opacity-80">of Technology and Management</p></div></div>
      {side === 'front' ? (
        <div className="space-y-3 p-4 text-center">
          <Avatar name={name} size="lg" className="mx-auto size-20 text-lg" />
          <div><p className="text-base font-bold text-navy">{name}</p><p className="text-support text-text-secondary">{program}</p></div>
          <dl className="grid grid-cols-2 gap-2 text-left text-support"><div><dt className="text-text-secondary">Enrolment</dt><dd className="font-medium tabular">{enrollment}</dd></div><div><dt className="text-text-secondary">Class</dt><dd className="font-medium">Sem {sem} - {div}</dd></div><div><dt className="text-text-secondary">Blood group</dt><dd className="font-medium">{blood}</dd></div><div><dt className="text-text-secondary">Valid till</dt><dd className="font-medium">{fmtDate('2027-06-30')}</dd></div></dl>
        </div>
      ) : (
        <div className="space-y-3 p-4 text-support">
          <div className="flex items-center justify-between gap-3"><div><p className="font-semibold text-navy">If found, return to</p><p className="text-text-secondary">Student office, EduVanta Institute, Ahmedabad 380015</p></div><Qr seed={enrollment} /></div>
          <p className="border-t border-border pt-2 text-text-secondary">Emergency contact: <span className="tabular font-medium text-foreground">{phone(rngFor(`ec|${enrollment}`))}</span></p>
          <p className="text-subtle">This card is the property of the institute and must be carried on campus.</p>
        </div>
      )}
    </div>
  );
}

/** ID cards: choose a class, tick students, preview front and back, then generate. */
export function IdCardsScreen({ label }: CustomProps) {
  const [program, setProgram] = React.useState<string>(PROGRAM_LIST[0]);
  const [sem, setSem] = React.useState('3');
  const [div, setDiv] = React.useState('A');
  const [template, setTemplate] = React.useState('Standard with QR');
  const roster = React.useMemo(() => makeRoster(`idcard|${program}|${sem}|${div}`, 18).map((s) => { const r = rngFor(`idstat|${s.id}`); return { ...s, blood: r.pick(BLOOD_GROUPS), card: r.weighted(['Issued', 'Pending', 'Expired'], [5, 4, 1]) }; }), [program, sem, div]);
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  const [active, setActive] = React.useState<string>('');
  React.useEffect(() => { setPicked(new Set(roster.filter((s) => s.card !== 'Issued').map((s) => s.id))); setActive(roster[0]?.id ?? ''); }, [roster]);
  const cur = roster.find((s) => s.id === active) ?? roster[0];
  const toggle = (id: string, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const allOn = roster.length > 0 && picked.size === roster.length;

  return (
    <>
      <PageHeader title={label} description="Generate and print student identity cards for a class." actions={<><Button variant="outline" disabled={!picked.size} onClick={() => toast.info('Print preview', `${picked.size} cards, sample only`)}><Printer />Print</Button><Button disabled={!picked.size} onClick={() => toast.success('ID cards generated', `Sample: ${picked.size} cards were not saved`)}><Download />Generate {picked.size} cards</Button></>} />
      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Program">{(a) => <Select {...a} value={program} onValueChange={setProgram} options={opts(PROGRAM_LIST)} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={sem} onValueChange={setSem} options={SEM_LIST.map((s) => ({ value: s, label: `Semester ${s}` }))} />}</Field>
          <Field label="Division">{(a) => <Select {...a} value={div} onValueChange={setDiv} options={opts(DIV_LIST)} />}</Field>
          <Field label="Card template">{(a) => <Select {...a} value={template} onValueChange={setTemplate} options={opts(['Standard with QR', 'Standard', 'Hostel resident'])} />}</Field>
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <div className="flex items-center gap-3 border-b border-border px-4 py-3"><Checkbox checked={allOn ? true : picked.size ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? new Set(roster.map((s) => s.id)) : new Set())} aria-label="Select all students" /><span className="text-sm font-medium">{picked.size} of {roster.length} selected</span></div>
          <ul className="max-h-[32.5rem] divide-y divide-border overflow-y-auto">
            {roster.map((s) => (
              <li key={s.id} className={`flex items-center gap-3 px-4 py-2.5 ${s.id === active ? 'bg-primary-soft/50' : ''}`}>
                <Checkbox checked={picked.has(s.id)} onCheckedChange={(v) => toggle(s.id, v === true)} aria-label={`Select ${s.name}`} />
                <button type="button" onClick={() => setActive(s.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar name={s.name} size="sm" /><div className="min-w-0 leading-tight"><p className="truncate text-sm font-medium">{s.name}</p><p className="text-support text-subtle tabular">{s.enrollment}</p></div>
                </button>
                <StatusBadge status={s.card} />
              </li>))}
          </ul>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2"><QrCode className="size-4 text-primary" aria-hidden /><h2 className="text-card-title text-navy">Preview</h2></div>
          {cur && (
            <Tabs defaultValue="front">
              <TabsList><TabsTrigger value="front">Front</TabsTrigger><TabsTrigger value="back">Back</TabsTrigger></TabsList>
              {(['front', 'back'] as const).map((side) => <TabsContent key={side} value={side}><IdCard name={cur.name} enrollment={cur.enrollment} program={program} sem={sem} div={div} blood={cur.blood} side={side} /></TabsContent>)}
            </Tabs>
          )}
          <p className="mt-3 text-center text-support text-text-secondary">Template: {template}</p>
        </Card>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
