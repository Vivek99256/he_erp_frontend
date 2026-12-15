'use client';
import * as React from 'react';
import { Bell, Mail, MessageSquare, Send, Smartphone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel, RadioGroup, RadioGroupItem } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { fmtDate, fmtInt, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { TODAY } from '@/features/campus/data';
import { AUDIENCES, CHANNELS, TEMPLATE_BODIES } from './communication';

const RECIPIENTS: Record<string, number> = { 'All students': 4820, 'All parents': 4310, 'All staff': 612, 'Fee defaulters': 386, 'Hostel residents': 684, 'Transport route': 214, 'Single class': 62 };
const CLASSES = ['B.Tech CSE - Sem 3 - A', 'B.Tech CSE - Sem 5 - B', 'B.Tech ME - Sem 1 - A', 'MBA - Sem 2 - A', 'B.Sc - Sem 4 - A'];
const ROUTES = ['Navrangpura - Campus', 'Satellite - Campus', 'Maninagar - Campus', 'Bopal - Campus'];
const VARIABLES: Record<string, string> = { student_name: 'Aarav Sharma', parent_name: 'Mr. Sharma', class: 'B.Tech CSE Sem 3', amount: '₹42,500', due_date: '15 Aug 2026', date: '12 Aug 2026', time: '10:30', institute_name: 'EduVanta Institute', exam_name: 'Mid-term exams', reason: 'Independence Day', resume_date: '17 Aug 2026', vehicle_no: 'GJ-01-AB-1234', route_name: 'Navrangpura - Campus', delay: '15' };
const CHANNEL_ICON = { SMS: MessageSquare, Email: Mail, Push: Bell } as const;
const SMS_RATE = 0.18;

const fill = (text: string) => text.replace(/\{([a-z_]+)\}/g, (m, k) => VARIABLES[k] ?? m);
/** GSM-7 messages hold 160 characters (153 per part when split); anything outside ASCII switches to Unicode, 70 (67 per part). */
function smsStats(text: string) {
  const unicode = /[^\x00-\x7F]/.test(text);
  const [single, multi] = unicode ? [70, 67] : [160, 153];
  const n = text.length;
  const parts = n === 0 ? 0 : n <= single ? 1 : Math.ceil(n / multi);
  return { n, parts, unicode, single };
}

export function BroadcastComposer({ label }: CustomProps) {
  const [channels, setChannels] = React.useState<string[]>(['SMS']);
  const [audience, setAudience] = React.useState<string>(AUDIENCES[0]);
  const [target, setTarget] = React.useState('');
  const [tplName, setTplName] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [when, setWhen] = React.useState('now');
  const [date, setDate] = React.useState(TODAY);
  const [time, setTime] = React.useState('10:00');
  const [busy, setBusy] = React.useState(false);
  const area = React.useRef<HTMLTextAreaElement>(null);

  const recipients = RECIPIENTS[audience] ?? 0;
  const sms = smsStats(message);
  const toggle = (ch: string, on: boolean) => setChannels((cs) => (on ? [...cs, ch] : cs.filter((x) => x !== ch)));
  const tpl = TEMPLATE_BODIES.find((t) => t.name === tplName);
  const chooseTemplate = (name: string) => { setTplName(name); const t = TEMPLATE_BODIES.find((x) => x.name === name); if (t) { setMessage(t.body); if (!subject) setSubject(t.name); } };
  const insert = (v: string) => {
    const el = area.current; const token = `{${v}}`;
    if (!el) { setMessage((m) => m + token); return; }
    const s = el.selectionStart ?? message.length; const e = el.selectionEnd ?? message.length;
    setMessage(message.slice(0, s) + token + message.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  };
  const needsSubject = channels.includes('Email');
  const issues = [
    channels.length === 0 && 'Choose at least one channel',
    !message.trim() && 'Write a message',
    needsSubject && !subject.trim() && 'Email needs a subject',
    audience === 'Single class' && !target && 'Choose a class',
    audience === 'Transport route' && !target && 'Choose a route',
  ].filter(Boolean) as string[];
  const smsCost = channels.includes('SMS') ? recipients * Math.max(sms.parts, 1) * SMS_RATE : 0;

  const send = async () => {
    setBusy(true); await new Promise((r) => setTimeout(r, 700)); setBusy(false);
    toast.success(when === 'now' ? 'Broadcast queued' : 'Broadcast scheduled', `${fmtInt(recipients)} recipients via ${channels.join(', ')}${when === 'later' ? `, ${fmtDate(date)} at ${time}` : ''} (sample, nothing was sent)`);
    setMessage(''); setSubject(''); setTplName('');
  };

  return (
    <>
      <PageHeader title={label} description="Compose once and send to an audience over SMS, email and push notification." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="space-y-5 p-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Channels</legend>
            <div className="flex flex-wrap gap-3">
              {CHANNELS.map((ch) => { const Icon = CHANNEL_ICON[ch]; const on = channels.includes(ch); return (
                <div key={ch} className={`flex items-center gap-2 rounded-control border px-3 py-2 ${on ? 'border-primary bg-primary-soft' : 'border-border bg-surface'}`}>
                  <Checkbox id={`ch-${ch}`} checked={on} onCheckedChange={(v) => toggle(ch, v === true)} />
                  <OptionLabel id={`ch-${ch}`}><span className="flex items-center gap-1.5"><Icon className="size-4 text-primary" aria-hidden />{ch === 'Push' ? 'Push notification' : ch}</span></OptionLabel>
                </div>); })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Audience" required>{(a) => <Select {...a} value={audience} onValueChange={(v) => { setAudience(v); setTarget(''); }} options={AUDIENCES.map((x) => ({ value: x, label: x }))} />}</Field>
            {audience === 'Single class' && <Field label="Class" required>{(a) => <Select {...a} value={target} onValueChange={setTarget} options={CLASSES.map((x) => ({ value: x, label: x }))} placeholder="Select class" />}</Field>}
            {audience === 'Transport route' && <Field label="Route" required>{(a) => <Select {...a} value={target} onValueChange={setTarget} options={ROUTES.map((x) => ({ value: x, label: x }))} placeholder="Select route" />}</Field>}
            <Field label="Template" helper="Optional. Pre-fills the message from an approved template">{(a) => <Select {...a} value={tplName || undefined} onValueChange={chooseTemplate} options={TEMPLATE_BODIES.map((t) => ({ value: t.name, label: `${t.name} (${t.channel})` }))} placeholder="Choose a template" />}</Field>
          </div>
          <p className="text-sm text-text-secondary">Estimated recipients: <span className="tabular font-semibold text-navy">{fmtInt(recipients)}</span></p>

          {needsSubject && <Field label="Email subject" required>{(a) => <Input {...a} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject line" />}</Field>}

          <Field label="Message" required helper="Click a variable to insert it at the cursor. Variables are replaced for each recipient.">
            {(a) => <Textarea {...a} ref={area} rows={6} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type your message" />}
          </Field>
          <div className="flex flex-wrap gap-1.5" aria-label="Variables">
            {['student_name', 'parent_name', 'class', 'amount', 'due_date', 'date', 'institute_name'].map((v) => <button key={v} type="button" onClick={() => insert(v)} className="rounded-full border border-border bg-background px-2.5 py-0.5 text-support text-text-secondary hover:border-primary hover:text-primary">{`{${v}}`}</button>)}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-support" aria-live="polite">
            <span className="tabular text-text-secondary">{sms.n} characters{channels.includes('SMS') && `, ${sms.parts} SMS ${sms.parts === 1 ? 'part' : 'parts'} (${sms.single} per part${sms.unicode ? ', Unicode text' : ''})`}</span>
            {sms.n > 0 && channels.includes('SMS') && sms.parts > 1 && <Badge variant="warning">Longer than one SMS</Badge>}
          </div>
          {channels.includes('SMS') && !tpl && <Alert variant="warning" title="DLT template required">Operators only deliver SMS that match a registered DLT template. Pick an approved template or confirm that this text is registered.</Alert>}

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Send</legend>
            <RadioGroup value={when} onValueChange={setWhen} className="flex flex-wrap gap-5" aria-label="When to send">
              {[['now', 'Send now'], ['later', 'Schedule']].map(([v, l]) => <div key={v} className="flex items-center gap-2"><RadioGroupItem id={`when-${v}`} value={v} /><OptionLabel id={`when-${v}`}>{l}</OptionLabel></div>)}
            </RadioGroup>
            {when === 'later' && <div className="mt-3 grid gap-3 sm:grid-cols-2"><Field label="Date">{(a) => <DatePicker {...a} value={date} onValueChange={setDate} min={TODAY} />}</Field><Field label="Time">{(a) => <TimePicker {...a} value={time} onValueChange={setTime} />}</Field></div>}
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-support text-text-secondary">{issues.length ? issues[0] : smsCost ? `Estimated SMS cost about ${fmtMoney(Math.round(smsCost))}` : 'Ready to send'}</p>
            <Button onClick={send} loading={busy} disabled={issues.length > 0}><Send />{when === 'now' ? 'Send broadcast' : 'Schedule broadcast'}</Button>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-1 text-card-title text-navy">Preview</h2>
            <p className="mb-3 text-support text-text-secondary">Shown with sample values for Aarav Sharma.</p>
            {channels.length === 0 && <p className="rounded-control border border-dashed border-border p-4 text-sm text-text-secondary">Choose a channel to see a preview.</p>}
            {message.trim() === '' && channels.length > 0 && <p className="rounded-control border border-dashed border-border p-4 text-sm text-text-secondary">Start typing to see the preview.</p>}
            {message.trim() !== '' && (
              <div className="space-y-4">
                {channels.includes('SMS') && (
                  <div><p className="mb-1 flex items-center gap-1.5 text-support font-medium text-text-secondary"><Smartphone className="size-3.5" aria-hidden />SMS from EDUVNT</p>
                    <div className="max-w-[90%] rounded-card rounded-tl-none bg-primary-soft px-3.5 py-2.5 text-sm text-foreground">{fill(message)}</div></div>
                )}
                {channels.includes('Email') && (
                  <div><p className="mb-1 flex items-center gap-1.5 text-support font-medium text-text-secondary"><Mail className="size-3.5" aria-hidden />Email</p>
                    <div className="rounded-card border border-border bg-background p-3"><p className="text-sm font-semibold text-navy">{fill(subject) || 'No subject'}</p><p className="mt-0.5 text-support text-subtle">From: office@eduvanta.edu</p><p className="mt-2 whitespace-pre-wrap text-sm">{fill(message)}</p></div></div>
                )}
                {channels.includes('Push') && (
                  <div><p className="mb-1 flex items-center gap-1.5 text-support font-medium text-text-secondary"><Bell className="size-3.5" aria-hidden />Push notification</p>
                    <div className="flex gap-3 rounded-card border border-border bg-surface p-3 shadow-card"><span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primary text-support font-semibold text-primary-foreground" aria-hidden>EV</span><div className="min-w-0"><p className="truncate text-sm font-semibold">{fill(subject) || 'EduVanta'}</p><p className="line-clamp-2 text-support text-text-secondary">{fill(message)}</p></div></div></div>
                )}
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 text-card-title text-navy">Summary</h2>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <dt className="text-text-secondary">Channels</dt><dd className="text-right font-medium">{channels.length ? channels.join(', ') : 'None'}</dd>
              <dt className="text-text-secondary">Audience</dt><dd className="text-right font-medium">{audience}{target && ` (${target})`}</dd>
              <dt className="text-text-secondary">Recipients</dt><dd className="tabular text-right font-medium">{fmtInt(recipients)}</dd>
              <dt className="text-text-secondary">Delivery</dt><dd className="text-right font-medium">{when === 'now' ? 'Immediately' : `${fmtDate(date)}, ${time}`}</dd>
            </dl>
          </Card>
        </div>
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
