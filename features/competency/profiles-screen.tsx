'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ExternalLink, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { cn } from '@/lib/utils';
import { addEvidence, fetchProfile, fetchProfilePeople, rateItem, removeEvidence, saveNote, type Profile, type ProfileCompetency } from '@/services/employee-profiles';
import { toast } from '@/stores/toast-store';
import { kindLabel } from './competency-dialog';
import { Loading, Table, Td } from './shared';

const NONE = 'none';
const SOURCE: Record<string, string> = { manager: 'Manager', self: 'Self', assessment: 'Assessment' };
const TYPES = ['document', 'certification', 'project', 'endorsement', 'training'];

/** People & Competency > Capability Intelligence > Employee Profiles. */
export function EmployeeProfilesScreen() {
  const { ready } = useLive();
  const [search, setSearch] = React.useState('');
  // The person is kept in the address (?user=), so a page can be shared or reloaded.
  const [user, setUser] = React.useState<number | null>(() => (typeof window === 'undefined' ? null : Number(new URLSearchParams(window.location.search).get('user')) || null));
  const people = useQuery({ queryKey: ['live', 'profile-people'], queryFn: fetchProfilePeople, enabled: ready });
  const shown = (people.data ?? []).filter((p) => `${p.name} ${p.employee_no ?? ''} ${p.jobrole ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const pick = (id: number) => {
    setUser(id);
    const url = new URL(window.location.href); url.searchParams.set('user', String(id));
    window.history.replaceState(null, '', url);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <Card className="h-fit overflow-hidden">
        <div className="border-b border-border p-3"><Input aria-label="Search employees" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search employees…" /></div>
        <div className="max-h-[34rem] divide-y divide-border overflow-y-auto">
          {people.isError ? <ErrorState description={(people.error as Error).message} onRetry={() => people.refetch()} />
            : !people.data ? <Loading />
            : shown.length === 0 ? <p className="p-3 text-sm text-text-secondary">No employee matches that search.</p>
            : shown.map((p) => (
              <button key={p.id} type="button" onClick={() => pick(p.id)} aria-pressed={user === p.id} className={cn('block w-full px-3 py-2 text-left text-sm hover:bg-background', user === p.id && 'bg-primary-soft')}>
                <span className="block font-medium text-navy">{p.name}</span>
                <span className="block text-support text-text-secondary">{p.jobrole ?? 'No job role'}</span>
              </button>
            ))}
        </div>
      </Card>
      {user === null ? <Card><EmptyState title="Choose an employee" description="Their competency ratings, evidence and notes appear here." /></Card> : <ProfileView key={user} id={user} ready={ready} />}
    </div>
  );
}

function ProfileView({ id, ready }: { id: number; ready: boolean }) {
  const qc = useQueryClient();
  const record = useQuery({ queryKey: ['live', 'profile', id], queryFn: () => fetchProfile(id), enabled: ready });
  const [tab, setTab] = React.useState('ratings');
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'profile', id] });
  const d = record.data;
  if (record.isError) return <Card><ErrorState description={(record.error as Error).message} onRetry={() => record.refetch()} /></Card>;
  if (!d) return <Card><Loading /></Card>;
  const e = d.employee;

  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div>
          <h2 className="text-lg font-semibold text-navy">{e.name}</h2>
          <p className="text-support text-text-secondary">{[e.employee_no, e.jobrole ?? 'No job role', e.department, e.joined_date && `Joined ${fmtDate(e.joined_date)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div><dt className="text-support text-text-secondary">Capability score</dt><dd className="text-lg font-semibold tabular text-navy">{d.score === null ? '-' : `${d.score}%`}</dd></div>
          <div><dt className="text-support text-text-secondary">Latest assessment</dt><dd className="font-medium text-navy">{d.latest_assessment ? `${d.latest_assessment.title} · ${Number(d.latest_assessment.percent)}%` : '-'}</dd></div>
        </dl>
      </Card>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Profile sections">
          <TabsTrigger value="ratings">Competency ratings</TabsTrigger>
          <TabsTrigger value="evidence">Evidence repository</TabsTrigger>
          {d.note !== null && <TabsTrigger value="notes">Notes</TabsTrigger>}
        </TabsList>
      </Tabs>
      {tab === 'ratings' && <Ratings d={d} onChanged={refresh} />}
      {tab === 'evidence' && <EvidenceTab d={d} onChanged={refresh} />}
      {tab === 'notes' && d.note !== null && <Notes id={id} saved={d.note} onChanged={refresh} />}
    </div>
  );
}

function status(c: ProfileCompetency) {
  if (c.level === null) return <Badge variant="neutral">Not rated</Badge>;
  if (c.self_only) return <Badge variant="warning">Self rated only</Badge>;
  if (c.required === null) return <Badge variant="neutral">Not required</Badge>;
  return c.level >= c.required ? <Badge variant="success">Meets</Badge> : <Badge variant="danger">Below</Badge>;
}

function Ratings({ d, onChanged }: { d: Profile; onChanged: () => void }) {
  const [open, setOpen] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const rate = async (item: number, value: string) => {
    setBusy(true);
    try { const res = await rateItem(d.employee.id, item, value === NONE ? null : Number(value)); toast.success('Done', res.message); onChanged(); }
    catch (err) { toast.error('Not saved', (err as Error).message); } finally { setBusy(false); }
  };
  if (d.competencies.length === 0) {
    return <Card><EmptyState title="Nothing to rate yet" description={d.employee.jobrole ? 'Add requirements for this job role in Frameworks & Requirements.' : 'Give this employee a job role (designation) first.'} /></Card>;
  }
  const choices = [{ value: NONE, label: 'Not rated' }, ...d.level_names.map((n, i) => ({ value: String(i + 1), label: `${i + 1} · ${n}` }))];

  return (
    <Card className="divide-y divide-border">
      {d.competencies.map((c) => (
        <section key={c.id}>
          <button type="button" className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left text-sm" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
            <span><span className="font-medium text-navy">{c.name}</span><span className="block text-support text-text-secondary">{[c.category, c.mandatory && 'Mandatory', `${c.coverage}% of items rated`].filter(Boolean).join(' · ')}</span></span>
            <span className="flex flex-wrap items-center gap-3 tabular">
              <span>Required {c.required ?? '-'}</span><span>Current {c.level ?? '-'}</span><span>Gap {c.gap ?? '-'}</span>{status(c)}
              <ChevronDown className={cn('size-4 transition-transform', open === c.id && 'rotate-180')} />
            </span>
          </button>
          {open === c.id && (
            <ul className="space-y-2 bg-background px-4 py-3 text-sm">
              {c.items.length === 0 && <li className="text-text-secondary">This competency has no capability items, so it cannot be rated. Add them in Competency Library.</li>}
              {c.items.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{kindLabel(i.kasba_type)}: {i.label}{i.source && <span className="block text-support text-text-secondary">{SOURCE[i.source] ?? i.source}{i.rated_at ? ` · ${fmtDate(i.rated_at)}` : ''}</span>}</span>
                  <Select aria-label={`Rating for ${i.label}`} className="w-60" disabled={busy} value={i.rating ? String(i.rating) : NONE} onValueChange={(v) => rate(i.id, v)} options={choices} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </Card>
  );
}

function EvidenceTab({ d, onChanged }: { d: Profile; onChanged: () => void }) {
  const [adding, setAdding] = React.useState(false);
  const remove = async (id: number) => {
    try { const res = await removeEvidence(d.employee.id, id); toast.success('Removed', res.message); onChanged(); } catch (err) { toast.error('Not removed', (err as Error).message); }
  };
  return (
    <Card className="overflow-hidden">
      <div className="flex justify-end border-b border-border p-3"><Button size="sm" onClick={() => setAdding(true)}><Plus className="size-3.5" />Add evidence</Button></div>
      {d.evidence.length === 0 ? <EmptyState title="No evidence yet" description="" /> : (
        <Table head={['Evidence', 'Type', 'Competency', 'Status', 'Added', '']}>
          {d.evidence.map((x) => (
            <tr key={x.id}>
              <Td><p className="font-medium text-navy">{x.title}</p>{x.description && <p className="text-support text-text-secondary">{x.description}</p>}
                {x.link && /^https?:\/\//i.test(x.link) && <a href={x.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-support text-primary">Open <ExternalLink className="size-3" /></a>}</Td>
              <Td>{kindLabel(x.evidence_type)}</Td><Td>{x.competency ?? '-'}</Td><Td><Badge variant={x.status === 'verified' ? 'success' : 'warning'}>{kindLabel(x.status)}</Badge></Td>
              <Td>{x.created_at ? fmtDate(x.created_at) : '-'}</Td>
              <Td><Button size="icon-sm" variant="ghost" aria-label={`Remove ${x.title}`} onClick={() => remove(x.id)}><Trash2 /></Button></Td>
            </tr>
          ))}
        </Table>
      )}
      {adding && <EvidenceDialog d={d} onClose={() => setAdding(false)} onSaved={onChanged} />}
    </Card>
  );
}

function EvidenceDialog({ d, onClose, onSaved }: { d: Profile; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ title: '', evidence_type: 'document', competency_id: NONE, description: '', link: '', status: 'pending' });
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.title.trim()) return setError('Title is required.');
    setSaving(true); setError('');
    try {
      const res = await addEvidence(d.employee.id, { ...v, competency_id: v.competency_id === NONE ? '' : Number(v.competency_id) });
      toast.success('Saved', res.message); onSaved(); onClose();
    } catch (err) { setError((err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="Add evidence">
        <form onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Title" required>{(a) => <Input {...a} value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
          <Field label="Type">{(a) => <Select {...a} value={v.evidence_type} onValueChange={(evidence_type) => set({ evidence_type })} options={TYPES.map((t) => ({ value: t, label: kindLabel(t) }))} />}</Field>
          <Field label="Competency">{(a) => <Select {...a} value={v.competency_id} onValueChange={(competency_id) => set({ competency_id })} options={[{ value: NONE, label: 'Not linked' }, ...d.competencies.map((c) => ({ value: String(c.id), label: c.name }))]} />}</Field>
          <Field label="Link">{(a) => <Input {...a} value={v.link} onChange={(e) => set({ link: e.target.value })} placeholder="https://…" />}</Field>
          <Field label="Description">{(a) => <Textarea {...a} value={v.description} onChange={(e) => set({ description: e.target.value })} />}</Field>
          <Field label="Status">{(a) => <Select {...a} value={v.status} onValueChange={(status) => set({ status })} options={[{ value: 'pending', label: 'Pending' }, { value: 'verified', label: 'Verified' }]} />}</Field>
          {error && <p role="alert" className="text-sm text-danger-fg">{error}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={saving}>Save</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Notes({ id, saved, onChanged }: { id: number; saved: string; onChanged: () => void }) {
  const [note, setNote] = React.useState(saved);
  const [saving, setSaving] = React.useState(false);
  const save = async () => {
    setSaving(true);
    try { const res = await saveNote(id, note); toast.success('Saved', res.message); onChanged(); } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <Card className="space-y-3 p-4">
      <Field label="Private note" helper="Not shown on the person's own profile.">{(a) => <Textarea {...a} value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)} />}</Field>
      <div className="flex justify-end"><Button loading={saving} disabled={note === saved} onClick={save}>Save note</Button></div>
    </Card>
  );
}
