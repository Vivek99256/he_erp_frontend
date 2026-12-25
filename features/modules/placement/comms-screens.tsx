'use client';
import * as React from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckList, FormDialog } from '@/features/exam/common';
import { post, rows, view, type NotifyForm, type Row, type Settings } from '@/services/placement';
import { SimpleForm } from './companies-screen';
import { Chips, columnsFrom, Courses, Gate, Panel, stamp, Toolbar, useAct, usePlacementQuery, words } from './common';

// ───────────── recruiter requirements ─────────────
export function RequirementsScreen() {
  const [status, setStatus] = React.useState('');
  const [deciding, setDeciding] = React.useState<Row | null>(null);
  const meta = usePlacementQuery(['requirements'], () => view<{ counts: Record<string, number> }>('requirements'));
  const list = usePlacementQuery(['requirements-rows', status], () => rows('requirements/data', { status }));
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Openings sent in by recruiters through their link. Accepting one creates a draft drive." />
          <Chips labels={{ pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected' }} counts={data.counts} value={status} onChange={setStatus} />
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ company: 'Company', title: 'Requirement', openings: 'Openings', ctc_range: 'CTC', skills: 'Skills', contact_name: 'Contact', status: 'Status', created_at: 'Received' }, {
              created_at: (r) => stamp(r.created_at),
              title: (r) => <span className="block max-w-sm whitespace-pre-line">{r.title}</span>,
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={can.write ? [{ label: 'Accept or reject', onClick: (r: Row) => setDeciding(r) }] : []}
            exportName="Recruiter requirements"
            emptyTitle="No requirements"
            emptyDescription="Nothing has been sent in."
          />
          {deciding && (
            <SimpleForm title={`Requirement from ${deciding.company}`} path={`requirements/${deciding.id}`} record={{ decision: 'accepted' }} onClose={() => setDeciding(null)} fields={[
              { name: 'decision', label: 'Decision', type: 'select', required: true, options: [{ value: 'accepted', label: 'Accept and create a draft drive' }, { value: 'rejected', label: 'Reject' }] },
              { name: 'review_note', label: 'Note', type: 'textarea' },
            ]} />
          )}
        </div>
      )}
    </Gate>
  );
}

// ───────────── notifications ─────────────
const AUDIENCES = [
  { value: 'registered', label: 'All registered students' }, { value: 'verified', label: 'Verified students' },
  { value: 'drive_eligible', label: 'Eligible for a drive' }, { value: 'drive_applicants', label: 'Applicants of a drive' }, { value: 'drive_shortlisted', label: 'Shortlisted in a drive' },
];
const CHANNELS = [{ value: 'all', label: 'All channels' }, { value: 'email', label: 'Email' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'inapp', label: 'In-app' }];
const SENT = [{ value: 'all', label: 'All results' }, ...['queued', 'sent', 'failed', 'skipped'].map((v) => ({ value: v, label: words(v) }))];

export function NotificationsScreen() {
  const [channel, setChannel] = React.useState('all');
  const [status, setStatus] = React.useState('all');
  const [sending, setSending] = React.useState(false);
  const meta = usePlacementQuery(['notifications'], () => view<NotifyForm>('notifications'));
  const list = usePlacementQuery(['notifications-rows', channel, status], () => rows('notifications/data', { channel: channel === 'all' ? '' : channel, status: status === 'all' ? '' : status }));
  const act = useAct();
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Every message the placement cell has sent, and whether it arrived.">
            {can.write && <Button onClick={() => setSending(true)}><Send />Send a message</Button>}
          </Toolbar>
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ created_at: 'Sent on', enrollment_no: 'Enrollment', student: 'Student', channel: 'Channel', event_key: 'Event', recipient: 'To', status: 'Status', error: 'Problem' }, {
              created_at: (r) => stamp(r.created_at), event_key: (r) => words(r.event_key), channel: (r) => (r.channel === 'inapp' ? 'In-app' : words(r.channel)),
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={can.write ? [{ label: 'Resend if failed', icon: <RotateCcw />, onClick: (r: Row) => { void act.run(() => post(`notifications/${r.id}/resend`), 'Queued'); } }] : []}
            toolbarExtra={<>
              <div className="w-40"><Select aria-label="Channel" value={channel} onValueChange={setChannel} options={CHANNELS} /></div>
              <div className="w-40"><Select aria-label="Result" value={status} onValueChange={setStatus} options={SENT} /></div>
            </>}
            exportName="Placement messages"
            emptyTitle="Nothing sent"
            emptyDescription="Messages appear here once the placement cell sends one."
          />
          {sending && <SendDialog data={data} onClose={() => setSending(false)} />}
        </div>
      )}
    </Gate>
  );
}

function SendDialog({ data, onClose }: { data: NotifyForm; onClose: () => void }) {
  const [audience, setAudience] = React.useState('registered');
  const [drive, setDrive] = React.useState('');
  const [courses, setCourses] = React.useState<string[]>([]);
  const [templates, setTemplates] = React.useState<number[]>([]);
  const [confirming, setConfirming] = React.useState(false);
  const act = useAct();
  const needsDrive = audience.startsWith('drive_');
  const send = async () => {
    setConfirming(false);
    if (await act.run(() => post('notifications/send', { audience, drive_id: needsDrive ? drive : '', standard_ids: courses.length ? courses : null, template_ids: templates }), 'Queued')) onClose();
  };
  return (
    <FormDialog open title="Send a message" submitLabel="Send" size="lg" saving={act.busy} onClose={onClose} onSubmit={(e) => { e.preventDefault(); setConfirming(true); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Send to" required>{(a) => <Select {...a} value={audience} onValueChange={setAudience} options={AUDIENCES} />}</Field>
        {needsDrive && <Field label="Drive" required error={act.errors.drive_id}>{(a) => <Select {...a} value={drive} onValueChange={setDrive} options={data.drives} placeholder="Choose a drive" />}</Field>}
      </div>
      <Courses label="Only these courses (none ticked means all)" options={data.standards} selected={courses} onChange={setCourses} />
      <CheckList label="Templates" items={data.templates.map((t) => ({ id: t.id, name: `${t.name} · ${t.channel === 'inapp' ? 'In-app' : words(t.channel)}` }))} selected={templates} onChange={setTemplates} />
      {act.errors.template_ids && <p role="alert" className="text-support text-danger-fg">{act.errors.template_ids}</p>}
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title="Send this message now?" description="It goes to the chosen students by every ticked channel and cannot be taken back." confirmLabel="Send" onConfirm={() => void send()} />
    </FormDialog>
  );
}

// ───────────── settings and audit log ─────────────
export function SettingsScreen() {
  const q = usePlacementQuery(['settings'], () => view<Settings>('settings'));
  return (
    <Gate q={q}>
      {({ data, can }) => (
        <Tabs defaultValue="settings">
          <TabsList><TabsTrigger value="settings">Notification settings</TabsTrigger><TabsTrigger value="audit">Audit log</TabsTrigger></TabsList>
          <TabsContent value="settings"><SettingsForm key={JSON.stringify(data.values)} data={data} canSave={can.write} /></TabsContent>
          <TabsContent value="audit"><AuditLog entities={data.entities} /></TabsContent>
        </Tabs>
      )}
    </Gate>
  );
}

function SettingsForm({ data, canSave }: { data: Settings; canSave: boolean }) {
  const [values, setValues] = React.useState<Record<string, string>>(data.values);
  const act = useAct();
  const flags = Object.entries(data.labels).filter(([k]) => k !== 'reminder_hours_before');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void act.run(() => post('settings', { reminder_hours_before: values.reminder_hours_before, ...Object.fromEntries(flags.filter(([k]) => values[k] === '1').map(([k]) => [k, '1'])) }));
  };
  return (
    <form onSubmit={submit}>
      <Panel title="How students are told">
        <div className="space-y-3">
          {flags.map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-sm">
              <Checkbox disabled={!canSave} checked={values[key] === '1'} onCheckedChange={(v) => setValues((s) => ({ ...s, [key]: v === true ? '1' : '0' }))} />{label}
            </label>
          ))}
          <Field label={data.labels.reminder_hours_before ?? 'Reminder hours'} className="max-w-xs" error={act.errors.reminder_hours_before}>
            {(a) => <Input {...a} type="number" min={1} disabled={!canSave} value={values.reminder_hours_before ?? ''} onChange={(e) => setValues((s) => ({ ...s, reminder_hours_before: e.target.value }))} />}
          </Field>
          {canSave && <Button type="submit" loading={act.busy}>Save settings</Button>}
        </div>
      </Panel>
    </form>
  );
}

function AuditLog({ entities }: { entities: string[] }) {
  const [entity, setEntity] = React.useState('all');
  const list = usePlacementQuery(['audit', entity], () => rows('settings/audit-data', { entity: entity === 'all' ? '' : entity }));
  return (
    <EnterpriseDataTable<Row>
      columns={columnsFrom<Row>({ created_at: 'When', user_name: 'Who', entity_type: 'Record', entity_id: 'No.', reason: 'Reason', old_values: 'Before', new_values: 'After' }, {
        created_at: (r) => stamp(r.created_at), entity_type: (r) => words(r.entity_type),
        old_values: (r) => <span className="block max-w-xs break-all text-support text-text-secondary">{r.old_values || '-'}</span>,
        new_values: (r) => <span className="block max-w-xs break-all text-support text-text-secondary">{r.new_values || '-'}</span>,
      })}
      data={list.data?.data ?? []}
      getRowId={(r) => String(r.id)}
      loading={list.busy}
      error={list.error ? (list.error as Error).message : null}
      onRetry={() => list.refetch()}
      toolbarExtra={<div className="w-52"><Select aria-label="Record type" value={entity} onValueChange={setEntity} options={[{ value: 'all', label: 'All records' }, ...entities.map((v) => ({ value: v, label: words(v) }))]} /></div>}
      exportName="Placement audit log"
      emptyTitle="Nothing logged"
      emptyDescription="Changes made in the placement module appear here."
    />
  );
}
