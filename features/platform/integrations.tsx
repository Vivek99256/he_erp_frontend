'use client';
import * as React from 'react';
import { Bell, CreditCard, Fingerprint, Mail, MessageCircle, Settings2, Smartphone, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/checkbox';
import { Alert } from '@/components/ui/alert';
import type { CustomProps } from '@/features/engine/types';
import { toast } from '@/stores/toast-store';
import { IconTile, Meta, Page, SecretField } from './shared';

type FieldDef =
  | { kind: 'text'; name: string; label: string; value?: string; helper?: string }
  | { kind: 'select'; name: string; label: string; options: string[]; value: string }
  | { kind: 'secret'; name: string; label: string; hint: string };
interface Integration { key: string; name: string; icon: LucideIcon; description: string; status: string; meta: [string, string][]; fields: FieldDef[] }

const INTEGRATIONS: Integration[] = [
  { key: 'sms', name: 'SMS gateway', icon: Smartphone, description: 'Fee reminders, absence alerts and OTPs to guardians.', status: 'Connected', meta: [['Provider', 'MSG91'], ['Last test', '12 Dec 2026']],
    fields: [{ kind: 'select', name: 'provider', label: 'Provider', options: ['MSG91', 'Textlocal', 'Twilio'], value: 'MSG91' }, { kind: 'text', name: 'sender', label: 'Sender ID', value: 'EDUVTA', helper: 'Six characters, approved on the DLT portal.' }, { kind: 'text', name: 'dlt', label: 'DLT entity ID', value: '1101234567890' }, { kind: 'secret', name: 'key', label: 'API key', hint: 'sk-••••••••3f9a' }] },
  { key: 'whatsapp', name: 'WhatsApp', icon: MessageCircle, description: 'Template messages for fee, exam and notice updates.', status: 'Not connected', meta: [['Provider', 'Not set'], ['Last test', 'Never']],
    fields: [{ kind: 'select', name: 'provider', label: 'Provider', options: ['Meta Cloud API', 'Gupshup'], value: 'Meta Cloud API' }, { kind: 'text', name: 'phone', label: 'Phone number ID' }, { kind: 'text', name: 'waba', label: 'Business account ID' }, { kind: 'secret', name: 'token', label: 'Access token', hint: 'Not set' }, { kind: 'secret', name: 'verify', label: 'Webhook verify token', hint: 'Not set' }] },
  { key: 'smtp', name: 'SMTP email', icon: Mail, description: 'Outgoing mail for receipts, notices and password resets.', status: 'Connected', meta: [['Host', 'smtp.eduvanta.edu'], ['Last test', '14 Dec 2026']],
    fields: [{ kind: 'text', name: 'host', label: 'SMTP host', value: 'smtp.eduvanta.edu' }, { kind: 'text', name: 'port', label: 'Port', value: '587' }, { kind: 'select', name: 'enc', label: 'Encryption', options: ['TLS', 'SSL', 'None'], value: 'TLS' }, { kind: 'text', name: 'user', label: 'Username', value: 'noreply@eduvanta.edu' }, { kind: 'secret', name: 'pass', label: 'Password', hint: '••••••••••••' }, { kind: 'text', name: 'from', label: 'From name', value: 'EduVanta Institute' }] },
  { key: 'push', name: 'Push (FCM)', icon: Bell, description: 'Mobile app alerts through Firebase Cloud Messaging.', status: 'Needs attention', meta: [['Project', 'eduvanta-app'], ['Last test', '2 Dec 2026']],
    fields: [{ kind: 'text', name: 'project', label: 'Firebase project ID', value: 'eduvanta-app' }, { kind: 'text', name: 'sender', label: 'Sender ID', value: '482910377145' }, { kind: 'secret', name: 'server', label: 'Server key', hint: 'AAAA••••••••k2Qx' }] },
  { key: 'bio', name: 'Biometric attendance', icon: Fingerprint, description: 'Pull punches from fingerprint and face devices.', status: 'Connected', meta: [['Devices', '6 online'], ['Last sync', '15 Dec 2026']],
    fields: [{ kind: 'select', name: 'vendor', label: 'Device vendor', options: ['eSSL', 'ZKTeco', 'Realtime'], value: 'eSSL' }, { kind: 'text', name: 'url', label: 'Server URL', value: 'https://bio.eduvanta.edu' }, { kind: 'select', name: 'interval', label: 'Sync interval', options: ['5 minutes', '15 minutes', '30 minutes'], value: '15 minutes' }, { kind: 'secret', name: 'secret', label: 'API secret', hint: '••••••••••••' }] },
  { key: 'pay', name: 'Online fee gateway', icon: CreditCard, description: 'Collect fees online by UPI, card and net banking.', status: 'Connected', meta: [['Provider', 'Razorpay'], ['Mode', 'Live']],
    fields: [{ kind: 'select', name: 'provider', label: 'Provider', options: ['Razorpay', 'PayU', 'CCAvenue'], value: 'Razorpay' }, { kind: 'select', name: 'mode', label: 'Mode', options: ['Test', 'Live'], value: 'Live' }, { kind: 'text', name: 'merchant', label: 'Merchant ID', value: 'MID48217' }, { kind: 'text', name: 'keyid', label: 'Key ID', value: 'rzp_live_••••92' }, { kind: 'secret', name: 'secret', label: 'Key secret', hint: '••••••••••••••••' }] },
];

export function IntegrationsScreen({ label }: CustomProps) {
  const [editing, setEditing] = React.useState<Integration | null>(null);
  const [vals, setVals] = React.useState<Record<string, string>>({});
  const [active, setActive] = React.useState(true);
  const [testing, setTesting] = React.useState(false);
  const openIt = (i: Integration) => { setEditing(i); setActive(i.status !== 'Not connected'); setVals(Object.fromEntries(i.fields.filter((f) => f.kind !== 'secret').map((f) => [f.name, (f as { value?: string }).value ?? '']))); };
  const test = async () => { setTesting(true); await new Promise((r) => setTimeout(r, 900)); setTesting(false); toast.info('Test finished', 'Sample screen: no request was sent to the provider'); };
  return (
    <Page title={label} description="Connect the outside services the ERP depends on. Secrets are write-only and never shown after saving.">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {INTEGRATIONS.map((i) => (
          <Card key={i.key} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3"><IconTile icon={i.icon} /><StatusBadge status={i.status} /></div>
            <h3 className="mt-3 text-card-title text-navy">{i.name}</h3>
            <p className="text-support text-text-secondary">{i.description}</p>
            <div className="mt-3 border-t border-border pt-3"><Meta items={i.meta} /></div>
            <div className="mt-auto pt-4"><Button variant="outline" size="sm" onClick={() => openIt(i)}><Settings2 />Configure</Button></div>
          </Card>
        ))}
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <DialogContent kind="drawer" size="lg" title={`Configure ${editing.name}`} description={editing.description}
            footer={<><Button variant="ghost" loading={testing} onClick={test}><Zap />Send test</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={() => { toast.success(`${editing.name} settings saved`, 'Sample screen: nothing was stored'); setEditing(null); }}>Save</Button></>}>
            <div className="space-y-4">
              <Alert variant="info">Secret values are write-only. Use Replace to set a new one; leave it alone to keep the stored value.</Alert>
              <div className="flex items-center gap-3"><Switch id="int-active" checked={active} onCheckedChange={setActive} aria-label={`Enable ${editing.name}`} /><label htmlFor="int-active" className="text-sm">{active ? 'Enabled' : 'Disabled'}</label></div>
              {editing.fields.map((fl) => fl.kind === 'secret'
                ? <SecretField key={`${editing.key}-${fl.name}`} label={fl.label} hint={fl.hint} />
                : fl.kind === 'select'
                  ? <Field key={`${editing.key}-${fl.name}`} label={fl.label}>{(a) => <Select {...a} value={vals[fl.name]} onValueChange={(v) => setVals((s) => ({ ...s, [fl.name]: v }))} options={fl.options.map((o) => ({ value: o, label: o }))} />}</Field>
                  : <Field key={`${editing.key}-${fl.name}`} label={fl.label} helper={fl.helper}>{(a) => <Input {...a} value={vals[fl.name] ?? ''} onChange={(e) => setVals((s) => ({ ...s, [fl.name]: e.target.value }))} />}</Field>)}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </Page>
  );
}
