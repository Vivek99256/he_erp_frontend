'use client';
import * as React from 'react';
import { RotateCcw, Save, Smartphone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionLabel, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { heProfiles } from '@/config/permissions';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';

/** Mobile app home tiles (legacy: mobileapp_menu_rights, main_title and sub_title per profile). */
const MENU: { group: string; items: { id: string; label: string; hint: string }[] }[] = [
  { group: 'Academics', items: [
    { id: 'attendance', label: 'Attendance', hint: 'Daily attendance and shortage alerts' }, { id: 'timetable', label: 'Timetable', hint: 'Class and faculty schedule' },
    { id: 'homework', label: 'Homework and assignments', hint: 'Posted work and submissions' }, { id: 'results', label: 'Exam results', hint: 'Marksheets and grades' } ] },
  { group: 'Money', items: [
    { id: 'fees', label: 'Fee payment', hint: 'Dues, receipts and online payment' }, { id: 'transport', label: 'Transport', hint: 'Route, stop and bus timing' }, { id: 'hostel', label: 'Hostel', hint: 'Room, mess and leave requests' } ] },
  { group: 'Communication', items: [
    { id: 'circulars', label: 'Circulars and notices', hint: 'Institute announcements' }, { id: 'messages', label: 'Messages', hint: 'Chat with teachers and parents' },
    { id: 'ptm', label: 'Parent-teacher meetings', hint: 'Book and view slots' }, { id: 'gallery', label: 'Gallery', hint: 'Photos and videos' } ] },
  { group: 'Services', items: [
    { id: 'leave', label: 'Leave application', hint: 'Apply and track leave' }, { id: 'library', label: 'Library', hint: 'Issued books and due dates' }, { id: 'idcard', label: 'Digital ID card', hint: 'QR ID for gate entry' } ] },
];
const ALL = MENU.flatMap((g) => g.items.map((i) => i.id));
const PROFILES = heProfiles.map((p) => p.profile);

/** Deterministic defaults per profile so the demo is stable. */
function defaults(profile: string): Record<string, boolean> {
  const off: Record<string, string[]> = {
    Student: [], Teacher: ['fees', 'transport', 'hostel', 'library'], Accountant: ['attendance', 'timetable', 'homework', 'results', 'ptm', 'transport', 'hostel', 'library'],
    Librarian: ['attendance', 'timetable', 'homework', 'results', 'fees', 'transport', 'hostel', 'ptm'], 'Placement Officer': ['attendance', 'timetable', 'homework', 'fees', 'transport', 'hostel', 'ptm', 'library'],
    HR: ['timetable', 'homework', 'results', 'fees', 'transport', 'hostel', 'ptm', 'library'], 'Super Admin': [], Admin: ['homework'], Principal: ['homework'], HOD: ['fees', 'transport', 'hostel'],
  };
  const hidden = off[profile] ?? [];
  return Object.fromEntries(ALL.map((id) => [id, !hidden.includes(id)]));
}

export function MobileRights({ label }: CustomProps) {
  const [profile, setProfile] = React.useState('Student');
  const [saved, setSaved] = React.useState<Record<string, Record<string, boolean>>>(() => Object.fromEntries(PROFILES.map((p) => [p, defaults(p)])));
  const [draft, setDraft] = React.useState<Record<string, Record<string, boolean>>>(() => Object.fromEntries(PROFILES.map((p) => [p, defaults(p)])));
  const cur = draft[profile] ?? {}; const base = saved[profile] ?? {};
  const changed = ALL.filter((id) => cur[id] !== base[id]).length;
  const on = ALL.filter((id) => cur[id]).length;
  const flip = (id: string, v: boolean) => setDraft((d) => ({ ...d, [profile]: { ...d[profile], [id]: v } }));
  const setGroup = (ids: string[], v: boolean) => setDraft((d) => ({ ...d, [profile]: { ...d[profile], ...Object.fromEntries(ids.map((i) => [i, v])) } }));

  return (
    <>
      <PageHeader title={label} description="Choose which tiles each profile sees in the mobile app." actions={<>
        <Button variant="outline" disabled={changed === 0} onClick={() => setDraft((d) => ({ ...d, [profile]: { ...base } }))}><RotateCcw />Discard</Button>
        <Button disabled={changed === 0} onClick={() => { setSaved((s) => ({ ...s, [profile]: { ...cur } })); toast.success('Mobile rights saved', `${profile}: ${on} of ${ALL.length} tiles on (sample)`); }}><Save />Save{changed > 0 && ` (${changed})`}</Button>
      </>} />
      <Alert variant="info" title="Visibility only" className="mb-4">Turning a tile off hides it in the app. The API still enforces the profile rights on every request.</Alert>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <Card className="h-fit space-y-4 p-5">
          <Field label="Profile">{(a) => <Select {...a} value={profile} onValueChange={setProfile} options={PROFILES.map((p) => ({ value: p, label: p }))} />}</Field>
          <div className="flex items-center gap-3 rounded-control bg-primary-soft p-3 text-primary"><Smartphone className="size-5 shrink-0" aria-hidden /><p className="text-sm"><span className="tabular font-semibold">{on}</span> of {ALL.length} tiles visible</p></div>
          <p className="text-support text-text-secondary">Settings are stored per profile (legacy table: mobileapp_menu_rights). Teachers use the teacher app, students and parents the student app.</p>
        </Card>
        <div className="space-y-4">
          {MENU.map((g) => {
            const ids = g.items.map((i) => i.id); const all = ids.every((i) => cur[i]);
            return (
              <Card key={g.group} className="p-5">
                <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-card-title text-navy">{g.group}</h2><Button variant="ghost" size="sm" onClick={() => setGroup(ids, !all)}>{all ? 'Turn all off' : 'Turn all on'}</Button></div>
                <ul className="divide-y divide-border">
                  {g.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-4 py-3">
                      <OptionLabel id={`m-${i.id}`} helper={i.hint}>{i.label}</OptionLabel>
                      <Switch id={`m-${i.id}`} checked={!!cur[i.id]} onCheckedChange={(v) => flip(i.id, v)} aria-label={`${i.label} for ${profile}`} />
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
