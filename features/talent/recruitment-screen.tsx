'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, Mail, Pencil, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import {
  decidePosting, deletePosting, fetchCandidates, fetchRecruitment, saveCareerSite, savePosting, updateCandidates,
  type Candidate, type CareerSite, type Posting, type RecruitmentData,
} from '@/services/recruitment';
import { toast } from '@/stores/toast-store';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import { AssessmentsTab } from './assessments-tab';
import { InterviewsTab } from './interviews-tab';
import { OffersTab } from './offers-tab';
import { AddCandidateDialog, CandidateDialog, EmailDialog, STAGES, stageLabel } from './candidate-dialogs';
import { NONE, PostingForm, picks } from './posting-form';

const POSTING_STATUS = { draft: ['Draft', 'neutral'], active: ['Published', 'success'], inactive: ['On hold', 'warning'], closed: ['Closed', 'neutral'] } as const;
const APPROVAL = { pending: ['Waiting for approval', 'warning'], approved: ['Approved', 'success'], rejected: ['Rejected', 'danger'] } as const;

function useRun() {
  const qc = useQueryClient();
  return async (action: () => Promise<{ message: string }>) => {
    try {
      toast.success((await action()).message);
      ['recruitment', 'candidates', 'candidate', 'interviews', 'offers', 'assessments'].forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
      return true;
    } catch (e) { toast.error((e as Error).message); return false; }
  };
}

/** People & Competency > Talent Management > Recruitment. */
export function RecruitmentScreen() {
  const { ready } = useLive();
  const [tab, setTab] = React.useState('openings');
  const q = useQuery({ queryKey: ['live', 'recruitment'], queryFn: fetchRecruitment, enabled: ready });
  const run = useRun();

  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Recruitment sections">
          <TabsTrigger value="openings">Job openings</TabsTrigger>
          <TabsTrigger value="requisitions">Requisitions</TabsTrigger>
          <TabsTrigger value="candidates">Candidates</TabsTrigger>
          <TabsTrigger value="assessments">Assessments</TabsTrigger>
          <TabsTrigger value="interviews">Interviews</TabsTrigger>
          <TabsTrigger value="offers">Offers</TabsTrigger>
          <TabsTrigger value="careers">Careers page</TabsTrigger>
        </TabsList>
      </Tabs>
      {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />
        : !q.data ? <Loading />
        : tab === 'candidates' ? <Candidates data={q.data} />
        : tab === 'assessments' ? <AssessmentsTab data={q.data} run={run} />
        : tab === 'interviews' ? <InterviewsTab data={q.data} run={run} />
        : tab === 'offers' ? <OffersTab data={q.data} run={run} />
        : tab === 'careers' ? <CareersPage site={q.data.site} />
        : <Postings key={tab} data={q.data} requisitions={tab === 'requisitions'} />}
    </div>
  );
}

function Postings({ data, requisitions }: { data: RecruitmentData; requisitions: boolean }) {
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState(NONE);
  const [edit, setEdit] = React.useState<Posting | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Posting | null>(null);
  const [rejecting, setRejecting] = React.useState<Posting | null>(null);
  const [note, setNote] = React.useState('');
  const run = useRun();
  const all = data.postings.filter((p) => (requisitions ? p.approval_status : true));
  const rows = all.filter((p) => (status === NONE || (requisitions ? p.approval_status : p.status) === status) && `${p.title} ${p.department ?? ''} ${p.location ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
  const states = requisitions ? APPROVAL : POSTING_STATUS;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search openings" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, department or location…" /></div>
        <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: NONE, label: 'Status: all' }, ...Object.entries(states).map(([value, [label]]) => ({ value, label }))]} />
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv(requisitions ? 'requisitions.csv' : 'job-openings.csv',
          ['ID', 'Title', 'Department', 'Location', 'Employment type', 'Positions', 'Applications', 'Priority', 'Status', 'Approval', 'Created by', 'Closing date'],
          rows.map((p) => [String(p.id), p.title, p.department, p.location, p.employment_type, String(p.positions), String(p.applications), p.priority_level, POSTING_STATUS[p.status][0], p.approval_status, p.created_by_name, p.deadline]))}><Download />Export</Button>
        <Button onClick={() => setEdit('new')}><Plus />New opening</Button>
      </div>
      {rows.length === 0 ? <EmptyState title={requisitions ? 'No requisitions' : 'No job openings'} description={requisitions ? 'Openings sent for approval are listed here.' : 'Add an opening and publish it to receive applications.'} />
        : (
          <Table head={['Title', 'Department', 'Location', requisitions ? 'Positions' : 'Applications', requisitions ? 'Created by' : 'Closing date', 'Status', 'Actions']}>
            {rows.map((p) => {
              const [label, variant] = requisitions ? APPROVAL[p.approval_status!] : POSTING_STATUS[p.status];
              return (
                <tr key={p.id}>
                  <Td><span className="font-medium text-navy">{p.title}</span><span className="block text-support text-text-secondary">{[`#${p.id}`, p.employment_type, p.priority_level && `${p.priority_level} priority`].filter(Boolean).join(' · ')}</span></Td>
                  <Td>{p.department ?? '-'}</Td>
                  <Td>{p.location ?? '-'}</Td>
                  <Td className="tabular">{requisitions ? p.positions : p.applications}</Td>
                  <Td className="whitespace-nowrap">{requisitions ? `${p.created_by_name || '-'} · ${fmtDate(p.created_at)}` : p.deadline ? fmtDate(p.deadline) : 'Open ended'}</Td>
                  <Td><Badge variant={variant}>{label}</Badge>{requisitions && p.decision_note && <span className="block text-support text-text-secondary">{p.decision_note}</span>}</Td>
                  <Td className="whitespace-nowrap">
                    {p.approval_status === 'pending' && <>
                      <Button variant="ghost" size="icon-sm" aria-label={`Approve ${p.title}`} onClick={() => run(() => decidePosting(p.id, 'approve', ''))}><Check /></Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Reject ${p.title}`} onClick={() => { setNote(''); setRejecting(p); }}><X /></Button>
                    </>}
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.title}`} onClick={() => setEdit(p)}><Pencil /></Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.title}`} onClick={() => setRemoving(p)}><Trash2 /></Button>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      {edit && <PostingForm posting={edit === 'new' ? null : edit} options={data.options} onClose={() => setEdit(null)} onSave={(body) => run(() => savePosting(edit === 'new' ? null : edit.id, body))} />}
      {rejecting && (
        <Dialog open onOpenChange={(o) => !o && setRejecting(null)}>
          <DialogContent title={`Reject "${rejecting.title}"`} description="Say why, so the person who asked knows.">
            <div className="space-y-3">
              <Field label="Reason" required>{(f) => <Textarea {...f} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
                <Button variant="destructive" disabled={!note.trim()} onClick={async () => { if (await run(() => decidePosting(rejecting.id, 'reject', note.trim()))) setRejecting(null); }}>Reject</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title="Delete this job opening?" description={removing?.title ?? ''} confirmLabel="Delete" destructive
        onConfirm={async () => { if (removing && await run(() => deletePosting(removing.id))) setRemoving(null); }} />
    </Card>
  );
}

function Candidates({ data }: { data: RecruitmentData }) {
  const { ready } = useLive();
  const list = useQuery({ queryKey: ['live', 'candidates'], queryFn: fetchCandidates, enabled: ready });
  const [f, setF] = React.useState({ q: '', job: NONE, stage: NONE, recruiter: NONE });
  const [view, setView] = React.useState('table');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [open, setOpen] = React.useState<number | null>(null);
  const [mailTo, setMailTo] = React.useState<number[] | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [tags, setTags] = React.useState('');
  const run = useRun();
  const set = (patch: Partial<typeof f>) => { setF((v) => ({ ...v, ...patch })); setPicked([]); };
  const needle = f.q.trim().toLowerCase();
  const rows = (list.data ?? []).filter((c) => (f.job === NONE || String(c.job_id) === f.job) && (f.stage === NONE || c.status === f.stage)
    && (f.recruiter === NONE || String(c.recruiter_id) === f.recruiter) && `${c.first_name} ${c.last_name} ${c.email} ${c.mobile} ${c.tags ?? ''} ${c.current_location ?? ''}`.toLowerCase().includes(needle));
  const bulk = async (body: Omit<Parameters<typeof updateCandidates>[0], 'ids'>) => { if (await run(() => updateCandidates({ ids: picked, ...body }))) { setPicked([]); setTags(''); } };
  const name = (c: Candidate) => `${c.first_name} ${c.last_name}`;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <div className="min-w-52 flex-1"><Input aria-label="Search candidates" leading={<Search aria-hidden />} value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Search name, e-mail, tag or place…" /></div>
        <Select className="w-48" aria-label="Job opening" value={f.job} onValueChange={(job) => set({ job })} options={[{ value: NONE, label: 'Job: all' }, ...data.postings.map((p) => ({ value: String(p.id), label: p.title }))]} />
        <Select className="w-48" aria-label="Stage" value={f.stage} onValueChange={(stage) => set({ stage })} options={[{ value: NONE, label: 'Stage: all' }, ...STAGES]} />
        <Select className="w-48" aria-label="Recruiter" value={f.recruiter} onValueChange={(recruiter) => set({ recruiter })} options={picks(data.options.staff, 'Recruiter: all')} />
        <Select className="w-48" aria-label="View" value={view} onValueChange={(x) => { setView(x); setPicked([]); }} options={[{ value: 'table', label: 'Table view' }, { value: 'board', label: 'Board view' }]} />
        <Button variant="outline" disabled={!rows.length} onClick={() => downloadCsv('candidates.csv', ['Candidate', 'E-mail', 'Mobile', 'Job opening', 'Stage', 'Source', 'Recruiter', 'Tags', 'Applied on'],
          rows.map((c) => [name(c), c.email, c.mobile, c.job_title, stageLabel(c.status), c.source, c.recruiter, c.tags, c.applied_date]))}><Download />Export</Button>
        <Button disabled={!data.postings.length} onClick={() => setAdding(true)}><Plus />Add candidate</Button>
      </div>
      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft p-3 text-sm text-navy">
          <span>{picked.length} selected</span>
          <Select className="w-48" aria-label="Assign recruiter" value={NONE} onValueChange={(v) => v !== NONE && bulk({ recruiter_id: Number(v) })} options={picks(data.options.staff, 'Assign recruiter')} />
          <Select className="w-48" aria-label="Move to stage" value={NONE} onValueChange={(v) => v !== NONE && bulk({ status: v })} options={[{ value: NONE, label: 'Move to stage' }, ...STAGES]} />
          <div className="w-40"><Input aria-label="Tag" value={tags} maxLength={100} onChange={(e) => setTags(e.target.value)} placeholder="Tag" /></div>
          <Button size="sm" variant="outline" disabled={!tags.trim()} onClick={() => bulk({ tags: tags.trim() })}><Tag />Add tag</Button>
          <Button size="sm" onClick={() => setMailTo(picked)}><Mail />Send e-mail</Button>
        </div>
      )}
      {list.isError ? <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />
        : !list.data ? <Loading />
        : rows.length === 0 ? <EmptyState title="No candidates" description="Applications from the careers page and candidates you add are listed here." />
        : view === 'board' ? (
          <div className="flex gap-3 overflow-x-auto p-3">
            {STAGES.map((s) => {
              const inStage = rows.filter((c) => c.status === s.value);
              return (
                <section key={s.value} className="w-56 shrink-0 rounded-control bg-background p-2">
                  <h3 className="px-1 pb-2 text-support font-semibold text-text-secondary">{s.label} · {inStage.length}</h3>
                  <ul className="space-y-2">
                    {inStage.map((c) => (
                      <li key={c.id}><button type="button" onClick={() => setOpen(c.id)} className="w-full rounded-control border border-border bg-surface p-2 text-left text-sm hover:border-primary">
                        <span className="block font-medium text-navy">{name(c)}</span><span className="block text-support text-text-secondary">{c.job_title}</span></button></li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        ) : (
          <Table head={['', 'Candidate', 'Job opening', 'Stage', 'Source', 'Recruiter', 'Tags', 'Applied on']}>
            {rows.map((c) => (
              <tr key={c.id}>
                <Td><input type="checkbox" aria-label={`Select ${name(c)}`} checked={picked.includes(c.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, c.id] : s.filter((i) => i !== c.id)))} /></Td>
                <Td><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setOpen(c.id)}>{name(c)}</button><span className="block text-support text-text-secondary">{c.email}</span></Td>
                <Td>{c.job_title ?? '-'}</Td>
                <Td><Badge variant={c.status === 'hired' ? 'success' : c.status === 'rejected' ? 'danger' : 'neutral'}>{stageLabel(c.status)}</Badge></Td>
                <Td>{c.source}</Td>
                <Td>{c.recruiter ?? '-'}</Td>
                <Td>{c.tags ?? ''}</Td>
                <Td className="whitespace-nowrap">{c.applied_date ? fmtDate(c.applied_date) : '-'}</Td>
              </tr>
            ))}
          </Table>
        )}
      {open !== null && <CandidateDialog id={open} run={run} onEmail={(id) => { setOpen(null); setMailTo([id]); }} onClose={() => setOpen(null)} />}
      {mailTo && <EmailDialog ids={mailTo} run={run} onClose={() => setMailTo(null)} />}
      {adding && <AddCandidateDialog postings={data.postings} run={run} onClose={() => setAdding(false)} />}
    </Card>
  );
}

function CareersPage({ site }: { site: CareerSite | null }) {
  const [v, setV] = React.useState({ slug: site?.slug ?? '', enabled: site?.enabled ? '1' : '0', intro: site?.intro ?? '' });
  const [busy, setBusy] = React.useState(false);
  const run = useRun();
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const link = site?.enabled ? `${window.location.origin}/careers/${site.slug}` : '';
  const save = async () => { setBusy(true); await run(() => saveCareerSite({ slug: v.slug, enabled: v.enabled === '1', intro: v.intro || null })); setBusy(false); };

  return (
    <Card className="max-w-2xl space-y-3 p-4">
      <p className="text-sm text-text-secondary">A page anybody can open without signing in. It lists the published openings and takes applications with a résumé.</p>
      <Field label="Page address" required helper="Small letters, digits and hyphens. Example: my-college">{(f) => <Input {...f} maxLength={100} value={v.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />}</Field>
      <Field label="Page">{(f) => <Select {...f} value={v.enabled} onValueChange={(enabled) => set({ enabled })} options={[{ value: '0', label: 'Switched off' }, { value: '1', label: 'Live, open to everybody' }]} />}</Field>
      <Field label="Introduction">{(f) => <Textarea {...f} rows={4} maxLength={2000} value={v.intro} onChange={(e) => set({ intro: e.target.value })} />}</Field>
      {link && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <a href={link} target="_blank" rel="noreferrer" className="break-all text-primary underline">{link}</a>
          <Button variant="ghost" size="icon-sm" aria-label="Copy the link" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success('Link copied.'))}><Copy /></Button>
        </div>
      )}
      <Button loading={busy} disabled={!v.slug} onClick={save}>Save</Button>
    </Card>
  );
}
