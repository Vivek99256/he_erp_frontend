'use client';
import * as React from 'react';
import { ArrowLeft, Check, ExternalLink, Eye, Link2, Pencil, Plus, Trash2 } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Pair, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { post, put, remove, rows, view, type Can, type Company, type CompanyForm, type CompanyIndex, type CompanyShow, type Row } from '@/services/placement';
import { bodyFrom, Chips, columnsFrom, day, Fields, Gate, Panel, stamp, Status, Toolbar, toOptions, useAct, usePlacementQuery, useValues, valuesFrom, words, type FieldDef } from './common';

export function CompaniesScreen() {
  const [open, setOpen] = React.useState<number | null>(null);
  return open ? <CompanyDetail id={open} onBack={() => setOpen(null)} /> : <CompanyList onOpen={setOpen} />;
}

function CompanyList({ onOpen }: { onOpen: (id: number) => void }) {
  const [status, setStatus] = React.useState('');
  const [industry, setIndustry] = React.useState('all');
  const meta = usePlacementQuery(['companies'], () => view<CompanyIndex>('companies'));
  const list = usePlacementQuery(['companies-rows', status, industry], () => rows('companies/data', { status, industry_id: industry === 'all' ? '' : industry }));
  const [editing, setEditing] = React.useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = React.useState<Row | null>(null);
  const act = useAct();

  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Recruiters, their contacts and every conversation with them.">
            {can.write && <Button onClick={() => setEditing({ id: null })}><Plus />Add company</Button>}
          </Toolbar>
          <Chips labels={data.statuses} counts={data.status_counts} value={status} onChange={setStatus} />
          {data.follow_ups.length > 0 && (
            <Panel title={`Follow-ups due (${data.follow_ups.length})`}>
              <ul className="space-y-2">
                {data.follow_ups.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-center gap-x-3 text-sm">
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => onOpen(f.company_id)}>{f.company?.name ?? `Company ${f.company_id}`}</button>
                    <span className="text-text-secondary">{day(f.follow_up_date)}</span>
                    <span>{f.notes}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ name: 'Company', industry_name: 'Industry', status: 'Status', mou_status: 'MoU', rating: 'Rating' }, {
              name: (r) => <button type="button" className="font-medium text-primary hover:underline" onClick={() => onOpen(r.id)}>{r.name}</button>,
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={[
              { label: 'Open', icon: <Eye />, onClick: (r: Row) => onOpen(r.id) },
              ...(can.write ? [
                { label: 'Edit', icon: <Pencil />, onClick: (r: Row) => setEditing({ id: r.id }) },
                { label: 'Delete', icon: <Trash2 />, destructive: true, onClick: (r: Row) => setDeleting(r) },
              ] : []),
            ]}
            toolbarExtra={<div className="w-52"><Select aria-label="Industry" value={industry} onValueChange={setIndustry} options={[{ value: 'all', label: 'All industries' }, ...data.industries]} /></div>}
            exportName="Companies"
            emptyTitle="No companies"
            emptyDescription={can.write ? 'Add the first recruiter to start planning drives.' : 'No recruiter has been added.'}
          />
          {editing && <CompanyDialog id={editing.id} onClose={() => setEditing(null)} onSaved={(id) => { setEditing(null); if (!editing.id && id) onOpen(id); }} />}
          <ConfirmDelete open={!!deleting} noun="company" onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) await act.run(() => remove(`companies/${deleting.id}`), 'Deleted'); }} />
        </div>
      )}
    </Gate>
  );
}

const companyFields = (f: CompanyForm): FieldDef[] => [
  { name: 'name', label: 'Company name', type: 'text', required: true },
  { name: 'industry_id', label: 'Industry', type: 'select', options: f.industries },
  { name: 'website', label: 'Website', type: 'text' },
  { name: 'hq_location', label: 'Head office location', type: 'text' },
  { name: 'gst_no', label: 'GST number', type: 'text', help: f.has_gst ? 'Already saved. Leave blank to keep it.' : undefined },
  { name: 'pan_no', label: 'PAN', type: 'text', help: f.has_pan ? 'Already saved. Leave blank to keep it.' : undefined },
  { name: 'mou_status', label: 'MoU status', type: 'select', options: toOptions(f.mou_statuses), required: true },
  { name: 'mou_valid_till', label: 'MoU valid till', type: 'date' },
  { name: 'season_id', label: 'Placement season', type: 'select', options: f.seasons },
  { name: 'address', label: 'Address', type: 'textarea' },
  { name: 'visit_history', label: 'Visit history', type: 'textarea' },
  { name: 'logo', label: 'Logo', type: 'file', accept: '.jpg,.jpeg,.png' },
];

function CompanyDialog({ id, onClose, onSaved }: { id: number | null; onClose: () => void; onSaved: (id?: number | null) => void }) {
  const form = usePlacementQuery(['company-form', id], () => view<CompanyForm>(id ? `companies/${id}/edit` : 'companies/create'));
  if (!form.data) return <FormDialog open title={id ? 'Edit company' : 'Add company'} saving={false} size="lg" onClose={onClose} onSubmit={(e) => e.preventDefault()}><Gate q={form}>{() => null}</Gate></FormDialog>;
  return <CompanyFormDialog id={id} data={form.data.data} onClose={onClose} onSaved={onSaved} />;
}

function CompanyFormDialog({ id, data, onClose, onSaved }: { id: number | null; data: CompanyForm; onClose: () => void; onSaved: (id?: number | null) => void }) {
  const fields = companyFields(data);
  const form = useValues(valuesFrom(fields, data.company));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    const res = await act.run(() => (id ? put(`companies/${id}`, body) : post('companies', body)));
    if (res) onSaved(res.id);
  };
  return (
    <FormDialog open title={id ? 'Edit company' : 'Add company'} size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}

type Dialogs = 'edit' | 'status' | 'feedback' | 'contact' | 'communication' | null;

function CompanyDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const q = usePlacementQuery(['company', id], () => view<CompanyShow>(`companies/${id}`));
  const [dialog, setDialog] = React.useState<Dialogs>(null);
  const [link, setLink] = React.useState('');
  const act = useAct();
  const close = () => setDialog(null);

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All companies</Button>
      <Gate q={q}>
        {({ data, can }) => {
          const c = data.company;
          return (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-section text-navy">{c.name}</h2>
                <Status value={c.status} labels={data.statuses} />
                <div className="ml-auto flex flex-wrap gap-2">
                  {can.write && <Button variant="outline" onClick={() => setDialog('edit')}><Pencil />Edit</Button>}
                  {can.write && data.next_statuses.length > 0 && <Button variant="outline" onClick={() => setDialog('status')}>Change status</Button>}
                  {can.write && <Button variant="outline" onClick={() => setDialog('feedback')}>Rate</Button>}
                  {can.write && <Button variant="secondary" loading={act.busy} onClick={async () => { const res = await act.run(() => post(`companies/${id}/portal-link`), 'Recruiter link created'); if (res) setLink(res.message); }}><Link2 />Recruiter link</Button>}
                </div>
              </div>
              {link && <p className="break-all rounded-card border border-border bg-primary-soft px-4 py-3 text-sm" role="status">{link}</p>}
              <Panel title="Profile">
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Pair label="Industry">{data.industry}</Pair>
                  <Pair label="Website">{c.website}</Pair>
                  <Pair label="Head office">{c.hq_location}</Pair>
                  <Pair label="MoU">{words(c.mou_status)}{c.mou_valid_till ? ` · till ${day(c.mou_valid_till)}` : ''}</Pair>
                  <Pair label="GST number">{data.gst_no}</Pair>
                  <Pair label="PAN">{data.pan_no}</Pair>
                  <Pair label="Address">{c.address}</Pair>
                  <Pair label="Visit history">{c.visit_history}</Pair>
                  <Pair label="Rating">{c.rating ? `${Number(c.rating)} of 5` : ''}{c.feedback ? ` · ${c.feedback}` : ''}</Pair>
                  {c.blacklist_reason && <Pair label="Blacklist reason">{c.blacklist_reason}</Pair>}
                  {data.logo_url && <Pair label="Logo"><a className="inline-flex items-center gap-1 text-primary hover:underline" href={data.logo_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open</a></Pair>}
                </dl>
              </Panel>
              <Contacts id={id} company={c} can={can} onAdd={() => setDialog('contact')} />
              <Communications id={id} company={c} can={can} onAdd={() => setDialog('communication')} />

              {dialog === 'edit' && <CompanyDialog id={id} onClose={close} onSaved={close} />}
              {dialog === 'status' && (
                <SimpleForm title="Change status" path={`companies/${id}/status`} onClose={close} fields={[
                  { name: 'status', label: 'New status', type: 'select', required: true, options: data.next_statuses.map((s) => ({ value: s, label: data.statuses[s] ?? words(s) })) },
                  { name: 'reason', label: 'Reason', type: 'textarea', help: 'Required when blacklisting.' },
                ]} />
              )}
              {dialog === 'feedback' && (
                <SimpleForm title="Rate this company" path={`companies/${id}/feedback`} onClose={close} record={{ rating: c.rating ? String(Math.round(Number(c.rating))) : '', feedback: c.feedback }} fields={[
                  { name: 'rating', label: 'Rating', type: 'select', required: true, options: ['1', '2', '3', '4', '5'].map((v) => ({ value: v, label: `${v} of 5` })) },
                  { name: 'feedback', label: 'Feedback', type: 'textarea' },
                ]} />
              )}
              {dialog === 'contact' && (
                <SimpleForm title="Add contact" path={`companies/${id}/contacts`} onClose={close} record={{ contact_type: 'hr' }} fields={[
                  { name: 'name', label: 'Name', type: 'text', required: true },
                  { name: 'designation', label: 'Designation', type: 'text' },
                  { name: 'contact_type', label: 'Type', type: 'select', required: true, options: [{ value: 'hr', label: 'HR' }, { value: 'poc', label: 'Point of contact' }, { value: 'other', label: 'Other' }] },
                  { name: 'email', label: 'Email', type: 'text' },
                  { name: 'mobile', label: 'Mobile', type: 'text' },
                  { name: 'is_primary', label: 'Primary contact', type: 'check' },
                ]} />
              )}
              {dialog === 'communication' && (
                <SimpleForm title="Log a conversation" path={`companies/${id}/communications`} onClose={close} record={{ mode: 'call' }} fields={[
                  { name: 'mode', label: 'Mode', type: 'select', required: true, options: ['email', 'call', 'meeting', 'visit', 'other'].map((v) => ({ value: v, label: words(v) })) },
                  { name: 'contact_id', label: 'Contact', type: 'select', options: c.contacts.map((x) => ({ value: String(x.id), label: x.name })) },
                  { name: 'subject', label: 'Subject', type: 'text' },
                  { name: 'communicated_at', label: 'When', type: 'datetime-local', required: true },
                  { name: 'follow_up_date', label: 'Follow up on', type: 'date' },
                  { name: 'notes', label: 'Notes', type: 'textarea', required: true },
                ]} />
              )}
            </>
          );
        }}
      </Gate>
    </div>
  );
}

/** A small dialog that posts its fields to one path. */
export function SimpleForm({ title, path, fields, record = {}, size = 'md', done, onClose, onSaved }: {
  title: string; path: string; fields: FieldDef[]; record?: object; size?: 'sm' | 'md' | 'lg'; done?: string; onClose: () => void; onSaved?: () => void;
}) {
  const form = useValues(valuesFrom(fields, record));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => post(path, body), done)) { onSaved?.(); onClose(); }
  };
  return (
    <FormDialog open title={title} size={size} saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}

function Contacts({ id, company, can, onAdd }: { id: number; company: Company & CompanyShow['company']; can: Can; onAdd: () => void }) {
  const [deleting, setDeleting] = React.useState<number | null>(null);
  const act = useAct();
  return (
    <Panel title="Contacts" action={can.write && <Button size="sm" variant="outline" onClick={onAdd}><Plus />Add contact</Button>}>
      {company.contacts.length === 0 ? <p className="text-sm text-text-secondary">No contact saved yet.</p> : (
        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead className={HEAD}><tr><th className={TH}>Name</th><th className={TH}>Type</th><th className={TH}>Email</th><th className={TH}>Mobile</th><th className={TH}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-border">
              {company.contacts.map((x) => (
                <tr key={x.id}>
                  <td className={TD}>{x.name}{x.designation ? <span className="text-text-secondary"> · {x.designation}</span> : null}{x.is_primary ? <span className="text-text-secondary"> · Primary</span> : null}</td>
                  <td className={TD}>{x.contact_type === 'hr' ? 'HR' : words(x.contact_type)}</td>
                  <td className={TD}>{x.email ?? '-'}</td>
                  <td className={TD}>{x.mobile ?? '-'}</td>
                  <td className={`${TD} text-right`}>{can.write && <Button size="icon-sm" variant="ghost" aria-label={`Delete ${x.name}`} onClick={() => setDeleting(x.id)}><Trash2 className="text-danger-fg" /></Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDelete open={deleting !== null} noun="contact" onClose={() => setDeleting(null)} onConfirm={async () => { await act.run(() => remove(`companies/${id}/contacts/${deleting}`), 'Deleted'); }} />
    </Panel>
  );
}

function Communications({ id, company, can, onAdd }: { id: number; company: CompanyShow['company']; can: Can; onAdd: () => void }) {
  const act = useAct();
  return (
    <Panel title="Communication history" action={can.write && <Button size="sm" variant="outline" onClick={onAdd}><Plus />Log conversation</Button>}>
      {company.communications.length === 0 ? <p className="text-sm text-text-secondary">Nothing logged yet.</p> : (
        <ol className="space-y-3 border-l border-border pl-4">
          {company.communications.map((m) => (
            <li key={m.id} className="text-sm">
              <p><span className="font-medium">{words(m.mode)}</span>{m.subject ? ` · ${m.subject}` : ''} <span className="text-support text-text-secondary">{stamp(m.communicated_at)}</span></p>
              <p className="whitespace-pre-line">{m.notes}</p>
              {m.follow_up_date && (
                <p className="mt-1 flex flex-wrap items-center gap-2 text-support text-text-secondary">
                  Follow up {day(m.follow_up_date)}{m.follow_up_done ? ' · done' : ''}
                  {can.write && !m.follow_up_done && <Button size="sm" variant="ghost" loading={act.busy} onClick={() => void act.run(() => post(`companies/${id}/communications/${m.id}/done`), 'Follow-up closed')}><Check />Mark done</Button>}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
