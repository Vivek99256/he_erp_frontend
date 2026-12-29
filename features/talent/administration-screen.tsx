'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { addMember, deleteTemplate, fetchTalentAdmin, removeMember, saveTemplate, type HiringRole, type OfferTemplate, type TalentAdmin } from '@/services/talent-admin';
import { Loading, Table, Td } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { nice } from './journey-dialog';
import { useRunAndReload } from './use-run';

const ROLES: HiringRole[] = ['recruiter', 'hiring_manager', 'interviewer'];
const SAMPLE: Record<string, string> = { '{name}': 'Asha', '{position}': 'Assistant Professor', '{salary}': '6,00,000', '{start_date}': '2027-01-15', '{answer_by}': '2026-12-31', '{institute}': 'Your institute' };
const START = 'Dear {name},\n\nWe are pleased to offer you the position of {position} at {institute}.\nSalary: {salary}\nJoining date: {start_date}\nPlease answer by {answer_by}.\n\nRegards,\n{institute}';
const fill = (body: string) => body.replace(/\{\w+\}/g, (m) => SAMPLE[m] ?? m);

/** People & Competency > Talent Management > Administration. */
export function AdministrationScreen() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'talent-admin'], queryFn: fetchTalentAdmin, enabled: ready });
  const run = useRunAndReload(['talent-admin']);
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <div className="space-y-4"><Team data={q.data} run={run} /><Templates data={q.data} run={run} /></div>;
}

function Team({ data, run }: { data: TalentAdmin; run: Run }) {
  const [person, setPerson] = React.useState('0');
  const [role, setRole] = React.useState<HiringRole>('recruiter');
  const [find, setFind] = React.useState('');
  const rows = data.team.filter((t) => t.name.toLowerCase().includes(find.trim().toLowerCase()));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end gap-2 border-b border-border p-3">
        <h2 className="mr-auto self-center font-semibold text-navy">Hiring team</h2>
        <Input aria-label="Search the hiring team" placeholder="Search" className="w-44" value={find} onChange={(e) => setFind(e.target.value)} />
        <Select className="w-48" aria-label="Person" value={person} onValueChange={setPerson} options={[{ value: '0', label: 'Choose a person' }, ...data.staff.map((s) => ({ value: String(s.id), label: s.name }))]} />
        <Select className="w-48" aria-label="Role" value={role} onValueChange={(v) => setRole(v as HiringRole)} options={ROLES.map((r) => ({ value: r, label: nice(r) }))} />
        <Button disabled={person === '0'} onClick={async () => { if (await run(() => addMember({ user_id: Number(person), role }))) setPerson('0'); }}><Plus />Add</Button>
      </div>
      {!rows.length ? <EmptyState title="No one here" description="Add the people who take part in hiring." /> : (
        <Table head={['Name', 'Role', 'Actions']}>
          {rows.map((t) => (
            <tr key={t.id}>
              <Td><span className="font-medium text-navy">{t.name}</span></Td>
              <Td>{nice(t.role)}</Td>
              <Td><Button variant="ghost" size="icon-sm" aria-label={`Remove ${t.name} as ${nice(t.role)}`} onClick={() => run(() => removeMember(t.id))}><Trash2 /></Button></Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function Templates({ data, run }: { data: TalentAdmin; run: Run }) {
  const [edit, setEdit] = React.useState<OfferTemplate | 'new' | null>(null);
  const [gone, setGone] = React.useState<OfferTemplate | null>(null);

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border p-3">
        <h2 className="font-semibold text-navy">Offer letter templates</h2>
        <Button onClick={() => setEdit('new')}><Plus />New template</Button>
      </div>
      {!data.templates.length ? <EmptyState title="No templates" description="Without one, the offer e-mail uses the standard wording." /> : (
        <Table head={['Title', 'Status', 'Actions']}>
          {data.templates.map((t) => (
            <tr key={t.id}>
              <Td><span className="font-medium text-navy">{t.title}</span></Td>
              <Td><Badge variant={t.status === 'active' ? 'success' : 'neutral'}>{nice(t.status)}</Badge></Td>
              <Td className="whitespace-nowrap">
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.title}`} onClick={() => setEdit(t)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${t.title}`} onClick={() => setGone(t)}><Trash2 /></Button>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {edit && <TemplateForm template={edit === 'new' ? null : edit} run={run} onClose={() => setEdit(null)} />}
      <ConfirmDialog open={!!gone} onOpenChange={(o) => !o && setGone(null)} destructive title="Delete this template?" description={gone?.title ?? ''} confirmLabel="Delete"
        onConfirm={async () => { if (gone && await run(() => deleteTemplate(gone.id))) setGone(null); }} />
    </Card>
  );
}

function TemplateForm({ template: t, run, onClose }: { template: OfferTemplate | null; run: Run; onClose: () => void }) {
  const [title, setTitle] = React.useState(t?.title ?? '');
  const [status, setStatus] = React.useState<OfferTemplate['status']>(t?.status ?? 'active');
  const [body, setBody] = React.useState(t?.body ?? START);
  const [busy, setBusy] = React.useState(false);
  const save = async () => {
    setBusy(true);
    const ok = await run(() => saveTemplate(t?.id ?? null, { title: title.trim(), status, body }));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={t ? `Edit ${t.title}` : 'New template'} description={`Plain text. These words are replaced when the offer is sent: ${Object.keys(SAMPLE).join(' ')}`}>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" required>{(f) => <Input {...f} maxLength={191} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
            <Field label="Status">{(f) => <Select {...f} value={status} onValueChange={(v) => setStatus(v as OfferTemplate['status'])} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />}</Field>
          </div>
          <Field label="Letter" required>{(f) => <Textarea {...f} rows={10} maxLength={10000} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
          <div><p className="text-support text-text-secondary">Preview with sample values</p><p className="whitespace-pre-wrap rounded-md border border-border p-3">{fill(body)}</p></div>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={!title.trim() || !body.trim()} onClick={save}>Save template</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
