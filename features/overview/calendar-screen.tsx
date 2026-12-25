'use client';
import * as React from 'react';
import { CalendarDays } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { useSession } from '@/hooks/use-session';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { fmtDate, MOCK_NOTICE } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';

export const CALENDAR_EVENTS = [
  { date: '2026-12-15', title: 'Data Structures mid-term', type: 'Exam' }, { date: '2026-12-16', title: 'Thermodynamics mid-term', type: 'Exam' },
  { date: '2026-12-18', title: 'Digital Electronics practical', type: 'Exam' }, { date: '2026-12-20', title: 'Fee payment deadline', type: 'Finance' },
  { date: '2026-12-22', title: 'Parent-teacher meeting', type: 'Meeting' }, { date: '2026-12-25', title: 'Christmas', type: 'Holiday' },
  { date: '2026-12-28', title: 'Winter break begins', type: 'Holiday' }, { date: '2027-01-02', title: 'Classes resume', type: 'Academic' },
  { date: '2027-01-14', title: 'Makar Sankranti', type: 'Holiday' }, { date: '2027-01-26', title: 'Republic Day', type: 'Holiday' },
  { date: '2026-12-12', title: 'Campus placement: Infosys', type: 'Placement' }, { date: '2026-12-19', title: 'Business Law mid-term', type: 'Exam' },
] as const;
const tone = (t: string) => (t === 'Holiday' ? 'success' : t === 'Exam' ? 'danger' : t === 'Finance' ? 'warning' : t === 'Meeting' ? 'info' : 'default') as 'success' | 'danger' | 'warning' | 'info' | 'default';

export function CalendarScreen({ label }: CustomProps) {
  const [selected, setSelected] = React.useState('2026-12-15');
  const { data: session } = useSession();
  // the events above are sample data
  if (session?.live) return <><PageHeader title={label} /><Alert variant="info" title="Not available yet">This calendar is not connected to the ERP yet. Use the calendar in your menu.</Alert></>;
  const day = CALENDAR_EVENTS.filter((e) => e.date === selected);
  const month = CALENDAR_EVENTS.filter((e) => e.date.slice(0, 7) === selected.slice(0, 7)).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHeader title={label} description="Days with a dot have scheduled events. Select a day to see its events." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit p-5"><Calendar markers={CALENDAR_EVENTS.map((e) => e.date)} selected={selected} onSelect={setSelected} className="w-full" /></Card>
        <div className="space-y-4">
          <Card><CardHeader><CardTitle>{fmtDate(selected)}</CardTitle></CardHeader><CardContent>
            {day.length === 0 ? <EmptyState icon={<CalendarDays className="size-11" strokeWidth={1.5} />} title="No events on this day" description="Pick a highlighted date to see what is scheduled." className="py-6" />
              : <ul className="space-y-2">{day.map((e) => <li key={e.title} className="flex items-center justify-between gap-3 rounded-control border border-border p-3"><span className="text-sm font-medium">{e.title}</span><Badge variant={tone(e.type)}>{e.type}</Badge></li>)}</ul>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>This month</CardTitle></CardHeader><CardContent><ul className="divide-y divide-border">{month.map((e) => <li key={e.date + e.title} className="flex items-center gap-3 py-2.5"><button className="tabular w-24 shrink-0 text-left text-support font-medium text-primary hover:underline" onClick={() => setSelected(e.date)}>{fmtDate(e.date)}</button><span className="min-w-0 flex-1 truncate text-sm">{e.title}</span><Badge variant={tone(e.type)}>{e.type}</Badge></li>)}</ul></CardContent></Card>
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
