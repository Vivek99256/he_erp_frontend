'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate } from '@/lib/mock/gen';
import { deleteItem, fetchDocument, fetchJourney, saveItem, saveStage, type Item, type Kind, type OnboardingData } from '@/services/onboarding';
import { toast } from '@/stores/toast-store';
import { Loading } from '@/features/competency/shared';
import type { Run } from './interviews-tab';
import { RecordForm, type FormField } from './record-form';
import { saveBase64 } from './save-file';

export const STAGE_OPTIONS = [
  { value: 'offer_accepted', label: 'Offer Accepted' }, { value: 'preboarding', label: 'Preboarding' }, { value: 'first_day', label: 'First Day' },
  { value: 'orientation', label: 'Orientation & Training' }, { value: 'team_integration', label: 'Team Integration' }, { value: 'probation', label: 'Probation Period' }, { value: 'confirmation', label: 'Confirmation' },
];
const choices = (values: string[]) => values.map((value) => ({ value, label: value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }));
export const nice = (value: unknown) => String(value ?? '').replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** What each list of a journey holds, and how a row of it reads. */
const LISTS: Record<Kind, { label: string; one: string; fields: (staff: FormField['options']) => FormField[]; main: (i: Item) => string; sub: (i: Item) => (string | null | false)[] }> = {
  tasks: {
    label: 'Tasks', one: 'task',
    fields: (staff) => [
      { key: 'title', label: 'Task', required: true }, { key: 'category', label: 'Category', type: 'select', options: choices(['documents', 'compliance', 'it', 'learning', 'payroll', 'benefits', 'personal']) },
      { key: 'owner_id', label: 'Owner (person)', type: 'select', options: staff }, { key: 'owner_label', label: 'Owner (team)' }, { key: 'due_date', label: 'Due date', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: choices(['pending', 'in_progress', 'sent', 'completed', 'blocked']) }, { key: 'description', label: 'Description', type: 'area' },
    ],
    main: (i) => String(i.title), sub: (i) => [i.category ? nice(i.category) : null, i.owner as string, i.due_date ? `Due ${fmtDate(String(i.due_date))}` : null],
  },
  documents: {
    label: 'Documents', one: 'document',
    fields: () => [
      { key: 'title', label: 'Document', required: true }, { key: 'status', label: 'Status', type: 'select', options: choices(['pending', 'sent', 'received', 'verified', 'rejected']) },
      { key: 'is_mandatory', label: 'Needed', type: 'select', options: [{ value: '1', label: 'Mandatory' }, { value: '0', label: 'Optional' }] }, { key: 'due_date', label: 'Due date', type: 'date' },
      { key: 'file', label: 'File (PDF, Word or image, 5 MB)', type: 'file', accept: '.pdf,.doc,.docx,.jpg,.jpeg,.png' }, { key: 'remarks', label: 'Remarks', type: 'area' },
    ],
    main: (i) => String(i.title), sub: (i) => [Number(i.is_mandatory) ? 'Mandatory' : 'Optional', i.file_name as string, i.due_date ? `Due ${fmtDate(String(i.due_date))}` : null, i.remarks as string],
  },
  assets: {
    label: 'Assets', one: 'asset',
    fields: () => [
      { key: 'asset_type', label: 'Asset', type: 'select', required: true, options: choices(['laptop', 'desktop', 'monitor', 'phone', 'sim', 'access_card', 'headset', 'software_licence', 'other']) },
      { key: 'make_model', label: 'Make / model' }, { key: 'serial_no', label: 'Serial' }, { key: 'issued_on', label: 'Issued', type: 'date' },
      { key: 'status', label: 'Status', type: 'select', options: choices(['issued', 'returned', 'lost', 'damaged']) }, { key: 'condition_note', label: 'Condition', type: 'area' },
    ],
    main: (i) => nice(i.asset_type), sub: (i) => [i.make_model as string, i.serial_no as string, i.issued_on ? `Issued ${fmtDate(String(i.issued_on))}` : null],
  },
  benefits: {
    label: 'Benefits', one: 'benefit',
    fields: () => [
      { key: 'benefit_type', label: 'Benefit', type: 'select', required: true, options: choices(['health', 'life', 'accident', 'gratuity', 'meal_card', 'transport', 'other']) },
      { key: 'provider', label: 'Provider' }, { key: 'policy_no', label: 'Policy number' }, { key: 'coverage_amount', label: 'Coverage', type: 'number' }, { key: 'effective_from', label: 'Effective from', type: 'date' },
      { key: 'nominee_name', label: 'Nominee' }, { key: 'nominee_relation', label: 'Nominee relation' }, { key: 'status', label: 'Status', type: 'select', options: choices(['enrolled', 'pending', 'declined', 'ended']) },
    ],
    main: (i) => nice(i.benefit_type), sub: (i) => [i.provider as string, i.policy_no as string, i.nominee_name ? `Nominee ${i.nominee_name}` : null],
  },
  notes: {
    label: 'Notes', one: 'note',
    fields: () => [{ key: 'visibility', label: 'Who it is for', type: 'select', options: choices(['internal', 'shared']) }, { key: 'note', label: 'Note', type: 'area', required: true }],
    main: (i) => String(i.note), sub: (i) => [i.author as string, i.created_at ? fmtDate(String(i.created_at)) : null, nice(i.visibility)],
  },
};

export function JourneyDialog({ id, data, run, onClose }: { id: number; data: OnboardingData; run: Run; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'journey', id], queryFn: () => fetchJourney(id) });
  const [tab, setTab] = React.useState<'stages' | Kind>('stages');
  const [edit, setEdit] = React.useState<Item | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Item | null>(null);
  const j = q.data;
  const staff = data.options.staff.map((s) => ({ value: String(s.id), label: s.name }));
  const list = tab === 'stages' ? null : LISTS[tab];
  const download = async (item: number) => { try { saveBase64(await fetchDocument(item)); } catch (e) { toast.error((e as Error).message); } };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={j?.candidate_name ?? 'Onboarding'} description={j ? [j.position, j.department, j.joining_date && `Joining ${fmtDate(j.joining_date)}`].filter(Boolean).join(' · ') : ''}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !j ? <Loading /> : (
          <div className="space-y-3 text-sm">
            <p className="text-text-secondary">{[j.candidate_email, j.candidate_phone, j.manager && `Manager ${j.manager}`, j.buddy && `Buddy ${j.buddy}`].filter(Boolean).join(' · ')}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs value={tab} onValueChange={(t) => setTab(t as typeof tab)}>
                <TabsList aria-label="Journey sections">
                  <TabsTrigger value="stages">Stages</TabsTrigger>
                  {(Object.keys(LISTS) as Kind[]).map((k) => <TabsTrigger key={k} value={k}>{LISTS[k].label}</TabsTrigger>)}
                </TabsList>
              </Tabs>
              {list && <Button size="sm" onClick={() => setEdit('new')}><Plus />Add {list.one}</Button>}
            </div>
            <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto">
              {tab === 'stages' ? j.stages.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="text-navy">{String(s.title)}</span>
                  <Select className="w-48" aria-label={`Status of ${s.title}`} value={String(s.status)} onValueChange={(status) => run(() => saveStage(s.id, { status }))} options={choices(['pending', 'in_progress', 'completed', 'skipped'])} />
                </li>
              )) : j[tab].length === 0 ? <li className="py-6 text-center text-text-secondary">Nothing here yet.</li> : j[tab].map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="whitespace-pre-line break-words text-navy">{list!.main(i)}</p>
                    <p className="text-support text-text-secondary">{list!.sub(i).filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {'status' in i && tab !== 'notes' && <Badge variant={['completed', 'verified', 'enrolled', 'issued'].includes(String(i.status)) ? 'success' : ['blocked', 'rejected', 'lost', 'damaged'].includes(String(i.status)) ? 'danger' : 'neutral'}>{nice(i.status)}</Badge>}
                    {tab === 'tasks' && i.status !== 'completed' && <Button variant="ghost" size="icon-sm" aria-label={`Complete ${i.title}`} onClick={() => run(() => saveItem(id, 'tasks', i.id, { status: 'completed' }))}><Check /></Button>}
                    {tab === 'documents' && !!i.has_file && <Button variant="ghost" size="icon-sm" aria-label={`Download ${i.title}`} onClick={() => download(i.id)}><Download /></Button>}
                    <Button variant="ghost" size="icon-sm" aria-label="Edit" onClick={() => setEdit(i)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => setRemoving(i)}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {edit && list && <RecordForm title={`${edit === 'new' ? 'Add' : 'Edit'} ${list.one}`} fields={list.fields(staff)} initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)}
          onSave={(values) => run(async () => saveItem(id, tab as Kind, edit === 'new' ? null : edit.id, await values()))} />}
        <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={`Remove this ${list?.one ?? 'record'}?`} description={removing && list ? list.main(removing) : ''} confirmLabel="Remove" destructive
          onConfirm={async () => { if (removing && await run(() => deleteItem(tab as Kind, removing.id))) setRemoving(null); }} />
      </DialogContent>
    </Dialog>
  );
}
