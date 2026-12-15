'use client';
import * as React from 'react';
import Link from 'next/link';
import { FileText, Pencil, Printer } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ProfileCard } from '@/components/cards/cards';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Timeline } from '@/components/ui/timeline';
import { toast } from '@/stores/toast-store';
import { MOCK_NOTICE, SUBJECTS, dateBetween, emailFor, fmtDate, fmtMoney, personName, phone, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { BLOOD_GROUPS, CATEGORIES, DOC_TYPES, HOUSES, PROGRAM_LIST, QUOTAS } from '@/features/academics/data';

const CHOICES = Array.from({ length: 8 }, (_, i) => ({ value: String(i), label: personName(rngFor(`profile-name|${i}`)) }));

function makeStudent(i: number) {
  const r = rngFor(`profile|${i}`);
  const name = CHOICES[i].label;
  const sem = r.int(2, 7);
  const last = name.split(' ').slice(-1)[0];
  return {
    name, sem, program: PROGRAM_LIST[r.int(0, 3)], division: r.pick(['A', 'B', 'C']), roll: r.int(1, 60),
    enrollment: `EIT26${r.int(1000, 9999)}`, gr: `GR-${r.int(10000, 49999)}`, dob: dateBetween(r, '2003-01-01', '2007-12-31'), gender: r.pick(['Female', 'Male']),
    blood: r.pick(BLOOD_GROUPS), category: r.pick(CATEGORIES), house: r.pick(HOUSES), quota: r.pick(QUOTAS), admitted: dateBetween(r, '2022-06-01', '2025-08-20'),
    father: `${personName(r).split(' ')[0]} ${last}`, mother: `${personName(r).split(' ')[0]} ${last}`, occupation: r.pick(['Business', 'Government service', 'Engineer', 'Teacher', 'Farmer']), income: r.int(3, 18) * 100000,
    mobile: phone(r), guardianMobile: phone(r), city: r.pick(['Ahmedabad', 'Surat', 'Pune', 'Indore', 'Jaipur']), pin: `${r.int(380, 395)}${String(r.int(1, 999)).padStart(3, '0')}`,
    attendance: r.int(66, 97), cgpa: (r.int(62, 92) / 10).toFixed(2), fee: r.weighted(['Paid', 'Partial', 'Due'], [5, 3, 2]), email: emailFor(name),
    subjects: [...SUBJECTS].sort(() => r.next() - 0.5).slice(0, 5).map((s) => ({ s, att: r.int(58, 98), marks: r.int(48, 94) })),
    docs: DOC_TYPES.map((d) => ({ d, status: r.weighted(['Verified', 'Pending', 'Rejected'], [8, 2, 1]) })),
  };
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div><dt className="text-support text-text-secondary">{k}</dt><dd className="text-sm font-medium">{v}</dd></div>;

/** Student profile: summary card plus tabs for personal, academic, guardian, fees, documents and activity. */
export function StudentProfile({ label }: CustomProps) {
  const [idx, setIdx] = React.useState('0');
  const s = React.useMemo(() => makeStudent(Number(idx)), [idx]);
  const fees = [{ term: 'Semester 1', due: '2024-07-15', amt: 62500 }, { term: 'Semester 2', due: '2025-01-10', amt: 62500 }, { term: `Semester ${s.sem}`, due: '2026-08-20', amt: 68000 }];
  return (
    <>
      <PageHeader title={label} description="Everything about one student in a single view."
        actions={<><Button variant="outline" onClick={() => toast.info('Print preview', 'Sample: no printer connected')}><Printer />Print</Button><Button asChild variant="outline"><Link href="/academics/students/certificates"><FileText />Issue certificate</Link></Button><Button onClick={() => toast.info(`Edit ${s.name}`, 'Sample: editing is not connected')}><Pencil />Edit</Button></>} />
      <Card className="mb-4 p-4"><div className="max-w-xs"><Field label="Student (sample)">{(a) => <Select {...a} value={idx} onValueChange={setIdx} options={CHOICES} />}</Field></div></Card>
      <ProfileCard name={s.name} subtitle={`${s.program} - Semester ${s.sem}, Division ${s.division}`} status="Active" email={s.email} phone={s.mobile}
        meta={[{ label: 'Enrolment no', value: s.enrollment }, { label: 'GR no', value: s.gr }, { label: 'Roll no', value: String(s.roll) }, { label: 'Attendance', value: `${s.attendance}%` }, { label: 'CGPA', value: s.cgpa }, { label: 'House', value: s.house }, { label: 'Category', value: s.category }, { label: 'Fees', value: s.fee }]} />
      <Tabs defaultValue="personal" className="mt-4">
        <TabsList className="max-w-full overflow-x-auto no-scrollbar">{['personal', 'academic', 'guardian', 'fees', 'documents', 'activity'].map((t) => <TabsTrigger key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</TabsTrigger>)}</TabsList>
        <TabsContent value="personal"><Card><CardHeader><CardTitle>Personal details</CardTitle></CardHeader><CardContent><dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Row k="Date of birth" v={fmtDate(s.dob)} /><Row k="Gender" v={s.gender} /><Row k="Blood group" v={s.blood} /><Row k="Category" v={s.category} />
          <Row k="Admission quota" v={s.quota} /><Row k="Admission date" v={fmtDate(s.admitted)} /><Row k="Aadhaar" v="XXXX XXXX 4821" /><Row k="Nationality" v="Indian" />
          <Row k="Mother tongue" v="Gujarati" /><Row k="Religion" v="Hindu" /><Row k="Hostel" v="Not allotted" /><Row k="Transfer certificate" v={<StatusBadge status="Not started" />} />
        </dl></CardContent></Card></TabsContent>
        <TabsContent value="academic"><div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Subject-wise attendance</CardTitle></CardHeader><CardContent className="space-y-3">{s.subjects.map((x) => <div key={x.s}><div className="mb-1 flex justify-between text-sm"><span>{x.s}</span><span className={`tabular ${x.att < 75 ? 'font-semibold text-danger-fg' : ''}`}>{x.att}%</span></div><Progress value={x.att} tone={x.att < 75 ? 'danger' : 'primary'} label={`${x.s} attendance ${x.att}%`} /></div>)}</CardContent></Card>
          <Card><CardHeader><CardTitle>Results by semester</CardTitle></CardHeader><CardContent><Accordion type="single" collapsible defaultValue="cur">{Array.from({ length: Math.min(3, s.sem - 1) }, (_, i) => s.sem - 1 - i).map((n, i) => <AccordionItem key={n} value={i === 0 ? 'cur' : `s${n}`}><AccordionTrigger>Semester {n}</AccordionTrigger><AccordionContent>SGPA {(Number(s.cgpa) + (n % 2 ? 0.12 : -0.08)).toFixed(2)}. All subjects cleared. Grade card issued.</AccordionContent></AccordionItem>)}</Accordion></CardContent></Card>
        </div></TabsContent>
        <TabsContent value="guardian"><Card><CardHeader><CardTitle>Parents and guardian</CardTitle></CardHeader><CardContent><dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Row k="Father" v={s.father} /><Row k="Mother" v={s.mother} /><Row k="Occupation" v={s.occupation} /><Row k="Annual income" v={fmtMoney(s.income)} />
          <Row k="Guardian mobile" v={s.guardianMobile} /><Row k="City" v={s.city} /><Row k="PIN code" v={s.pin} /><Row k="Emergency contact" v={s.guardianMobile} />
        </dl></CardContent></Card></TabsContent>
        <TabsContent value="fees"><Card><CardHeader><CardTitle>Fee instalments</CardTitle></CardHeader><CardContent><ul className="divide-y divide-border">{fees.map((f, i) => <li key={f.term} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-medium">{f.term}</p><p className="text-support text-text-secondary">Due {fmtDate(f.due)}</p></div><div className="flex items-center gap-3"><span className="tabular text-sm font-medium">{fmtMoney(f.amt)}</span><StatusBadge status={i < 2 ? 'Paid' : s.fee} /></div></li>)}</ul></CardContent></Card></TabsContent>
        <TabsContent value="documents"><Card><CardHeader><CardTitle>Documents</CardTitle></CardHeader><CardContent><ul className="divide-y divide-border">{s.docs.map((d) => <li key={d.d} className="flex items-center justify-between py-2.5"><span className="text-sm">{d.d}</span><StatusBadge status={d.status} /></li>)}</ul></CardContent></Card></TabsContent>
        <TabsContent value="activity"><Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent><Timeline items={[
          { id: 1, title: 'Fee instalment paid', detail: `Semester ${s.sem - 1} tuition`, time: '12 Aug 2026', tone: 'success' }, { id: 2, title: 'Attendance warning sent to guardian', detail: `${s.subjects[0].s} below 75%`, time: '03 Aug 2026', tone: 'warning' },
          { id: 3, title: 'Elective registered', detail: s.subjects[1].s, time: '22 Jul 2026' }, { id: 4, title: 'ID card issued', time: '15 Jul 2026', tone: 'info' }]} /></CardContent></Card></TabsContent>
      </Tabs>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
