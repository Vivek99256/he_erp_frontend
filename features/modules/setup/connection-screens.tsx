'use client';
import * as React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel, Switch } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, PasswordInput } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { deleteSmsApi, deleteSmtp, fetchSmsApi, fetchSmtp, saveSmsApi, saveSmtp, type SmsRow, type SmtpRow } from '@/services/setup-screens';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { FormDialog } from '@/features/exam/common';
import { Loading } from '@/features/finance/deposit/common';
import { useRefresh, useSave, useSetupQuery } from './common';

function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-support text-text-secondary">{k}</dt><dd className="break-all text-sm font-medium text-foreground">{v || '-'}</dd></div>)}
    </dl>
  );
}

function RowActions({ noun, onEdit, onDelete }: { noun: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
      <Button size="sm" variant="outline" onClick={onDelete}><Trash2 className="size-3.5" />Delete</Button>
      <Button size="sm" onClick={onEdit}><Pencil className="size-3.5" />Edit {noun}</Button>
    </div>
  );
}

// ───────────────────────────── SMTP ─────────────────────────────

export function SmtpSettingScreen() {
  const refresh = useRefresh();
  const [editing, setEditing] = React.useState<SmtpRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<SmtpRow | null>(null);
  const q = useSetupQuery(['smtp'], fetchSmtp);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <div className="max-w-3xl space-y-4">
      {q.data.length === 0 && <Card><EmptyState title="No mail server yet" description="Add the SMTP account the ERP sends mail from." action={<Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add SMTP setting</Button>} /></Card>}
      {q.data.map((r, i) => (
        <Card key={r.id} className="p-4">
          {i > 0 && <p className="mb-2 text-support text-warning-fg">Only the first setting is used to send mail.</p>}
          <Facts items={[['Sender email', r.email], ['Server address', r.server_address], ['Port', r.port], ['Password', r.has_password ? 'Saved (hidden)' : 'Not set']]} />
          <RowActions noun="setting" onEdit={() => setEditing(r)} onDelete={() => setRemoving(r)} />
        </Card>
      ))}
      <p className="text-support text-text-secondary">Saving does not send a test mail.</p>
      {editing && <SmtpDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh('smtp'); }} />}
      <ConfirmDelete open={!!removing} noun="SMTP setting" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteSmtp(removing.id)).message); refresh('smtp'); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function SmtpDialog({ row, onClose, onSaved }: { row: SmtpRow | null; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ email: row?.email ?? '', server_address: row?.server_address ?? '', port: row?.port ?? '587', password: '' });
  const { saving, errors, submit } = useSave();
  const set = (k: keyof typeof v, x: string) => setV((s) => ({ ...s, [k]: x }));
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (await submit(() => saveSmtp(row?.id ?? null, v))) onSaved(); };
  return (
    <FormDialog open size="md" title={row ? 'Edit SMTP setting' : 'Add SMTP setting'} onClose={onClose} onSubmit={send} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Sender email" required error={errors.email} className="sm:col-span-2">{(a) => <Input {...a} type="email" maxLength={190} autoComplete="off" value={v.email} onChange={(e) => set('email', e.target.value)} />}</Field>
        <Field label="Server address" required error={errors.server_address}>{(a) => <Input {...a} maxLength={190} placeholder="smtp.gmail.com" value={v.server_address} onChange={(e) => set('server_address', e.target.value)} />}</Field>
        <Field label="Port" required error={errors.port}>{(a) => <Input {...a} inputMode="numeric" maxLength={5} value={v.port} onChange={(e) => set('port', e.target.value)} />}</Field>
        <Field label="Password" required={!row} error={errors.password} helper={row ? 'Leave blank to keep the saved password.' : 'For Gmail use an app password.'} className="sm:col-span-2">{(a) => <PasswordInput {...a} maxLength={190} autoComplete="new-password" value={v.password} onChange={(e) => set('password', e.target.value)} />}</Field>
      </div>
    </FormDialog>
  );
}

// ───────────────────────────── SMS gateway ─────────────────────────────

export function SmsApiScreen() {
  const refresh = useRefresh();
  const [editing, setEditing] = React.useState<SmsRow | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<SmsRow | null>(null);
  const q = useSetupQuery(['sms-api'], fetchSmsApi);
  if (!q.ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <div className="max-w-3xl space-y-4">
      {q.data.length === 0 && <Card><EmptyState title="No SMS gateway yet" description="Add the web address and parameters your SMS provider gave you." action={<Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add SMS gateway</Button>} /></Card>}
      {q.data.map((r, i) => (
        <Card key={r.id} className="p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Badge variant={r.is_active && r.url_display ? 'success' : 'neutral'}>{!r.url_display ? 'Not configured' : r.is_active ? 'Active' : 'Inactive'}</Badge>
            {i > 0 && <p className="text-support text-warning-fg">Only the first gateway is used.</p>}
          </div>
          <Facts items={[['Gateway URL', r.url_display], ['Login parameters', r.params_display], ['Mobile number parameter', r.mobile_var], ['Message parameter', r.text_var], ['Extra parameters', r.last_display]]} />
          <RowActions noun="gateway" onEdit={() => setEditing(r)} onDelete={() => setRemoving(r)} />
        </Card>
      ))}
      <p className="text-support text-text-secondary">Passwords and keys stay on the server and are shown as dots. Saving does not send a message.</p>
      {editing && <SmsDialog row={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh('sms-api'); }} />}
      <ConfirmDelete open={!!removing} noun="SMS gateway" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { toast.success('Deleted', (await deleteSmsApi(removing.id)).message); refresh('sms-api'); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function SmsDialog({ row, onClose, onSaved }: { row: SmsRow | null; onClose: () => void; onSaved: () => void }) {
  // a saved row without an address is an empty placeholder: everything has to be typed
  const keepUrl = !!row && !!row.url_display;
  const keepParams = !!row?.has_params;
  const [v, setV] = React.useState({ url: row?.url ?? '', params: '', mobile_var: row?.mobile_var ?? '', text_var: row?.text_var ?? '', last_var: '', is_active: row?.is_active ?? true, clear_last: false });
  const { saving, errors, submit } = useSave();
  const set = (k: keyof typeof v, x: string | boolean) => setV((s) => ({ ...s, [k]: x }));
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (await submit(() => saveSmsApi(row?.id ?? null, v))) onSaved(); };
  return (
    <FormDialog open size="lg" title={row ? 'Edit SMS gateway' : 'Add SMS gateway'} onClose={onClose} onSubmit={send} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Gateway URL" required={!keepUrl} error={errors.url} className="sm:col-span-2" helper={row?.url_hidden ? `Saved: ${row.url_display}. Leave blank to keep it.` : 'Starts with http:// or https://'}>{(a) => <Input {...a} maxLength={1000} autoComplete="off" value={v.url} onChange={(e) => set('url', e.target.value)} />}</Field>
        <Field label="Login parameters" required={!keepParams} error={errors.params} className="sm:col-span-2" helper={keepParams ? `Saved: ${row?.params_display}. Leave blank to keep them.` : 'For example user=NAME&password=SECRET'}>{(a) => <PasswordInput {...a} maxLength={1000} autoComplete="new-password" value={v.params} onChange={(e) => set('params', e.target.value)} />}</Field>
        <Field label="Mobile number parameter" required error={errors.mobile_var} helper="For example &number=">{(a) => <Input {...a} maxLength={100} value={v.mobile_var} onChange={(e) => set('mobile_var', e.target.value)} />}</Field>
        <Field label="Message parameter" required error={errors.text_var} helper="For example &message=">{(a) => <Input {...a} maxLength={100} value={v.text_var} onChange={(e) => set('text_var', e.target.value)} />}</Field>
        <Field label="Extra parameters" error={errors.last_var} className="sm:col-span-2" helper={row?.has_last ? `Saved: ${row.last_display}. Leave blank to keep them.` : 'Added at the end of the address, if your provider needs any.'}>{(a) => <Input {...a} maxLength={1000} disabled={v.clear_last} value={v.last_var} onChange={(e) => set('last_var', e.target.value)} />}</Field>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-2"><Switch id="sms-active" checked={v.is_active} onCheckedChange={(x) => set('is_active', x)} /><OptionLabel id="sms-active">Use this gateway</OptionLabel></div>
        {row?.has_last && <div className="flex items-center gap-2"><Checkbox id="sms-clear" checked={v.clear_last} onCheckedChange={(x) => set('clear_last', !!x)} /><OptionLabel id="sms-clear">Remove the saved extra parameters</OptionLabel></div>}
      </div>
    </FormDialog>
  );
}
