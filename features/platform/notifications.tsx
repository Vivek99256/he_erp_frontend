'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Bell, Mail, MessageCircle, Send, Smartphone } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { TimePicker } from '@/components/ui/pickers';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate, fmtInt, personName, rngFor } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { IconTile, Meta, Page, addDays, BASE_DATE, hhmm, sampleToast } from './shared';

const CHANNELS: { key: string; name: string; icon: LucideIcon; provider: string; status: string; sent: number; rate: number }[] = [
  { key: 'sms', name: 'SMS', icon: Smartphone, provider: 'Sender ID EDUVTA', status: 'Connected', sent: 18420, rate: 97 },
  { key: 'email', name: 'Email', icon: Mail, provider: 'SMTP relay', status: 'Connected', sent: 9310, rate: 99 },
  { key: 'push', name: 'Push', icon: Bell, provider: 'Firebase Cloud Messaging', status: 'Needs attention', sent: 6204, rate: 88 },
  { key: 'whatsapp', name: 'WhatsApp', icon: MessageCircle, provider: 'Business API', status: 'Not connected', sent: 0, rate: 0 },
];
const EVENTS: { name: string; defaults: Record<string, boolean> }[] = [
  { name: 'Fee due reminder', defaults: { sms: true, email: true, push: true, whatsapp: false } },
  { name: 'Fee receipt', defaults: { sms: false, email: true, push: true, whatsapp: false } },
  { name: 'Absence alert to guardian', defaults: { sms: true, email: false, push: true, whatsapp: false } },
  { name: 'Exam timetable published', defaults: { sms: false, email: true, push: true, whatsapp: false } },
  { name: 'Result published', defaults: { sms: true, email: true, push: true, whatsapp: false } },
  { name: 'Leave decision', defaults: { sms: false, email: true, push: true, whatsapp: false } },
  { name: 'Library due date', defaults: { sms: false, email: true, push: false, whatsapp: false } },
];

interface Log { id: string; at: string; time: string; recipient: string; channel: string; template: string; status: string; ref: string }
function buildLog(): Log[] {
  const r = rngFor('platform|notification-log');
  return Array.from({ length: 40 }, (_, i) => ({
    id: `NL-${i}`, at: addDays(BASE_DATE, -r.int(0, 14)), time: hhmm(r.int(7, 20), r.int(0, 59)), recipient: personName(r),
    channel: r.weighted(['SMS', 'Email', 'Push'], [5, 4, 3]), template: r.pick(EVENTS).name,
    status: r.weighted(['Delivered', 'Failed', 'Queued'], [16, 2, 1]), ref: `MSG${r.int(100000, 999999)}`,
  }));
}

export function NotificationsScreen({ label }: CustomProps) {
  const log = React.useMemo(buildLog, []);
  const [enabled, setEnabled] = React.useState<Record<string, boolean>>({ sms: true, email: true, push: true, whatsapp: false });
  const [prefs, setPrefs] = React.useState(() => Object.fromEntries(EVENTS.map((e) => [e.name, e.defaults])));
  const [quiet, setQuiet] = React.useState({ from: '21:00', to: '07:00' });
  const cols = React.useMemo<ColumnDef<Log, any>[]>(() => [
    { id: 'when', header: 'Time', accessorFn: (l) => `${l.at} ${l.time}`, cell: ({ row }) => <span className="tabular text-subtle">{fmtDate(row.original.at)} {row.original.time}</span> },
    { accessorKey: 'recipient', header: 'Recipient' },
    { accessorKey: 'channel', header: 'Channel', filterFn: 'equalsString' },
    { accessorKey: 'template', header: 'Event' },
    { accessorKey: 'status', header: 'Status', filterFn: 'equalsString', cell: ({ getValue }) => <StatusBadge status={getValue<string>()} /> },
    { accessorKey: 'ref', header: 'Provider reference', cell: ({ getValue }) => <span className="tabular text-text-secondary">{getValue<string>()}</span> },
  ], []);

  return (
    <Page title={label} description="Channels, who gets which message, and what was sent.">
      <Tabs3 channels={
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {CHANNELS.map((c) => (
            <Card key={c.key} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3"><IconTile icon={c.icon} /><StatusBadge status={c.status} /></div>
              <h3 className="mt-3 text-card-title text-navy">{c.name}</h3>
              <p className="text-support text-text-secondary">{c.provider}</p>
              <div className="mt-3 border-t border-border pt-3"><Meta items={[['Sent (30 days)', fmtInt(c.sent)], ['Delivered', c.sent ? `${c.rate}%` : 'No data']]} /></div>
              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                <label className="flex items-center gap-2 text-sm"><Switch checked={enabled[c.key]} disabled={c.status === 'Not connected'} onCheckedChange={(v) => { setEnabled((s) => ({ ...s, [c.key]: v })); toast.success(`${c.name} ${v ? 'enabled' : 'disabled'}`, 'Sample screen: no server is connected'); }} aria-label={`Enable ${c.name}`} />{enabled[c.key] ? 'On' : 'Off'}</label>
                <Button size="sm" variant="outline" disabled={c.status === 'Not connected'} onClick={() => sampleToast(`Test ${c.name} message sent`)}><Send />Send test</Button>
              </div>
            </Card>
          ))}
        </div>}
        prefs={
          <div className="space-y-4">
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[35rem] text-sm">
                <caption className="sr-only">Notification preferences by event and channel</caption>
                <thead><tr className="border-b border-border text-left text-support text-text-secondary"><th scope="col" className="px-5 py-3 font-medium">Event</th>{CHANNELS.map((c) => <th key={c.key} scope="col" className="px-3 py-3 text-center font-medium">{c.name}</th>)}</tr></thead>
                <tbody>
                  {EVENTS.map((e) => (
                    <tr key={e.name} className="border-b border-border last:border-0">
                      <th scope="row" className="px-5 py-3 text-left font-medium">{e.name}</th>
                      {CHANNELS.map((c) => (
                        <td key={c.key} className="px-3 py-3 text-center">
                          <span className="inline-flex"><Checkbox checked={prefs[e.name][c.key]} disabled={c.status === 'Not connected'} aria-label={`${e.name} by ${c.name}`} onCheckedChange={(v) => setPrefs((s) => ({ ...s, [e.name]: { ...s[e.name], [c.key]: v === true } }))} /></span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card className="p-5">
              <h3 className="text-card-title text-navy">Quiet hours</h3>
              <p className="text-support text-text-secondary">SMS and push messages are held during this window and sent when it ends. Email is not affected.</p>
              <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
                <Field label="From">{(a) => <TimePicker {...a} value={quiet.from} onValueChange={(v) => setQuiet((q) => ({ ...q, from: v }))} />}</Field>
                <Field label="Until">{(a) => <TimePicker {...a} value={quiet.to} onValueChange={(v) => setQuiet((q) => ({ ...q, to: v }))} />}</Field>
              </div>
              <div className="mt-4 flex justify-end"><Button onClick={() => toast.success('Preferences saved', 'Sample screen: no server is connected')}>Save preferences</Button></div>
            </Card>
          </div>}
        log={<EnterpriseDataTable<Log> columns={cols} data={log} getRowId={(l) => l.id} exportName="delivery-log" searchPlaceholder="Search recipient or event..."
          filters={[{ id: 'channel', label: 'Channel', type: 'select', options: ['SMS', 'Email', 'Push'].map((v) => ({ value: v, label: v })) }, { id: 'status', label: 'Status', type: 'select', options: ['Delivered', 'Failed', 'Queued'].map((v) => ({ value: v, label: v })) }]}
          rowActions={[{ label: 'Resend', onClick: (l) => sampleToast(`Resend to ${l.recipient}`) }]} />}
      />
    </Page>
  );
}

function Tabs3({ channels, prefs, log }: { channels: React.ReactNode; prefs: React.ReactNode; log: React.ReactNode }) {
  return (
    <Tabs defaultValue="channels">
      <TabsList className="max-w-full overflow-x-auto no-scrollbar"><TabsTrigger value="channels">Channels</TabsTrigger><TabsTrigger value="prefs">Preferences</TabsTrigger><TabsTrigger value="log">Delivery log</TabsTrigger></TabsList>
      <TabsContent value="channels">{channels}</TabsContent>
      <TabsContent value="prefs">{prefs}</TabsContent>
      <TabsContent value="log">{log}</TabsContent>
    </Tabs>
  );
}
