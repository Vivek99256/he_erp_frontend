'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, Plus, Send, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { draftMessage, fetchMessages, saveMessage, sendMessage, setOutcome, suppress, type Channel, type Message, type Messages } from '@/services/tools';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { useRunAndReload } from '@/features/talent/use-run';

/** Outreach (e-mail) and SMS Notifier. A message is written first and sent only when someone presses Send. */
export function MessagesScreen({ channel }: { channel: Channel }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'tools', 'messages', channel], queryFn: () => fetchMessages(channel), enabled: ready });
  const run = useRunAndReload(['tools']);
  const [writing, setWriting] = React.useState(false);
  const [sending, setSending] = React.useState<Message | null>(null);
  const [outcome, setOutcomeFor] = React.useState<Message | null>(null);
  const [blocking, setBlocking] = React.useState(false);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  const { rows, suppressions, sms_ready } = q.data;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-border p-3">
          {channel === 'sms' && !sms_ready && <p className="mr-auto text-support text-text-secondary">The SMS gateway is not set up for this institute, so messages cannot be sent yet.</p>}
          <Button variant="outline" onClick={() => setBlocking(true)}><Ban />Do not contact</Button>
          <Button onClick={() => setWriting(true)}><Plus />New {channel === 'sms' ? 'SMS' : 'e-mail'}</Button>
        </div>
        {!rows.length ? <EmptyState title="No messages yet" description="" /> : (
          <Table head={['To', channel === 'sms' ? 'Message' : 'Subject', 'Written by', 'Status', 'Outcome', 'Actions']}>
            {rows.map((m) => (
              <tr key={m.id}>
                <Td className="font-medium text-navy">{m.to_name ?? m.to_address}<span className="block text-support font-normal text-text-secondary">{m.to_address}</span></Td>
                <Td className="max-w-md truncate">{channel === 'sms' ? m.body : m.subject}</Td>
                <Td>{m.by}<span className="block text-support text-text-secondary">{fmtDate(m.created_at)}</span></Td>
                <Td className="capitalize">{m.status}{m.error && <span className="block text-support text-danger">{m.error}</span>}</Td>
                <Td>{m.outcome ?? '-'}</Td>
                <Td className="whitespace-nowrap">
                  {(m.status === 'draft' || m.status === 'failed') && <Button size="sm" onClick={() => setSending(m)}><Send />Send</Button>}
                  {m.status === 'sent' && <Button variant="outline" size="sm" onClick={() => setOutcomeFor(m)}>Outcome</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {suppressions.length > 0 && (
        <Card className="p-3 text-sm">
          <h2 className="mb-1 font-semibold text-navy">Do not contact</h2>
          {suppressions.map((s) => <p key={s.id}>{s.address}{s.reason ? ` · ${s.reason}` : ''}</p>)}
        </Card>
      )}
      {writing && <Compose channel={channel} people={q.data.people} onClose={() => setWriting(false)} />}
      {outcome && <RecordForm title="Outcome" fields={[{ key: 'outcome', label: 'What happened', required: true }]} initial={{ outcome: outcome.outcome }} onClose={() => setOutcomeFor(null)}
        onSave={(values) => run(async () => setOutcome(channel, outcome.id, String((await values()).outcome)))} />}
      {blocking && <RecordForm title="Do not contact" fields={[{ key: 'address', label: channel === 'sms' ? 'Mobile number' : 'E-mail address', required: true }, { key: 'reason', label: 'Reason' }]} onClose={() => setBlocking(false)}
        onSave={(values) => run(async () => suppress(channel, await values()))} />}
      <ConfirmDialog open={!!sending} onOpenChange={(o) => !o && setSending(null)} title="Send this message now?" description={sending ? `To ${sending.to_address}` : ''} confirmLabel="Send"
        onConfirm={async () => { if (sending && await run(() => sendMessage(channel, sending.id))) setSending(null); }} />
    </div>
  );
}

function Compose({ channel, people, onClose }: { channel: Channel; people: Messages['people']; onClose: () => void }) {
  const run = useRunAndReload(['tools']);
  const [name, setName] = React.useState('');
  const [address, setAddress] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const [about, setAbout] = React.useState('');
  const [picked, setPicked] = React.useState('none');
  const [busy, setBusy] = React.useState(false);
  const reachable = people.filter((p) => (channel === 'sms' ? p.mobile : p.email));
  const pick = (value: string) => {
    setPicked(value);
    const person = reachable[Number(value)];
    if (person) { setName(person.name ?? ''); setAddress((channel === 'sms' ? person.mobile : person.email) ?? ''); }
  };
  const draft = async () => {
    setBusy(true);
    await run(async () => { setBody(await draftMessage(channel, { about, to_name: name || null })); return { message: 'Draft written. Please read it before saving.' }; });
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={channel === 'sms' ? 'New SMS' : 'New e-mail'} description="It is saved as a draft first.">
        <div className="grid max-h-[65vh] gap-3 overflow-y-auto px-0.5 sm:grid-cols-2">
          {reachable.length > 0 && <div className="sm:col-span-2"><Field label="Pick a contact or lead">{(p) => <Select {...p} value={picked} onValueChange={pick} options={[{ value: 'none', label: 'Type it myself' }, ...reachable.map((r, i) => ({ value: String(i), label: `${r.name} (${channel === 'sms' ? r.mobile : r.email})` }))]} />}</Field></div>}
          <Field label="Name">{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label={channel === 'sms' ? 'Mobile number' : 'E-mail address'} required>{(p) => <Input {...p} type={channel === 'sms' ? 'tel' : 'email'} value={address} onChange={(e) => setAddress(e.target.value)} />}</Field>
          {channel === 'email' && <div className="sm:col-span-2"><Field label="Subject" required>{(p) => <Input {...p} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field></div>}
          <div className="flex items-end gap-2 sm:col-span-2">
            <div className="flex-1"><Field label="What is it about? (for a draft by the offline model)">{(p) => <Input {...p} value={about} onChange={(e) => setAbout(e.target.value)} />}</Field></div>
            <Button variant="outline" loading={busy} disabled={!about.trim()} onClick={draft}><Sparkles />Draft</Button>
          </div>
          <div className="sm:col-span-2"><Field label="Message" required>{(p) => <Textarea {...p} rows={6} maxLength={channel === 'sms' ? 1000 : 10000} value={body} onChange={(e) => setBody(e.target.value)} />}</Field></div>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!address.trim() || !body.trim() || (channel === 'email' && !subject.trim())}
            onClick={async () => { if (await run(() => saveMessage(channel, { to_name: name || null, to_address: address.trim(), subject: subject || null, body }))) onClose(); }}>Save draft</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
