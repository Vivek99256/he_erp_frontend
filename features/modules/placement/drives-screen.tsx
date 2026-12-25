'use client';
import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, Download, ExternalLink, Eye, Link2, Pencil, Plus, RefreshCw, Trash2, UserPlus, X } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Pair, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { post, put, remove, rows, view, type Can, type Criteria, type DriveForm, type DriveIndex, type DriveShow, type Row } from '@/services/placement';
import { SimpleForm } from './companies-screen';
import { bodyFrom, Chips, columnsFrom, day, Fields, Gate, lpa, Panel, saveDownload, stamp, Status, time, Toolbar, toOptions, useAct, usePlacementQuery, useValues, valuesFrom, words, type FieldDef } from './common';
import { RoundsTab } from './rounds';

export function DrivesScreen() {
  const [open, setOpen] = React.useState<number | null>(null);
  return open ? <DriveDetail id={open} onBack={() => setOpen(null)} /> : <DriveList onOpen={setOpen} />;
}

function DriveList({ onOpen }: { onOpen: (id: number) => void }) {
  const [status, setStatus] = React.useState('');
  const meta = usePlacementQuery(['drives'], () => view<DriveIndex>('drives'));
  const list = usePlacementQuery(['drives-rows', status], () => rows('drives/data', { status }));
  const [editing, setEditing] = React.useState<{ id: number | null } | null>(null);
  const [deleting, setDeleting] = React.useState<Row | null>(null);
  const act = useAct();

  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Campus, off-campus and pool drives, from announcement to selection.">
            {can.write && <Button onClick={() => setEditing({ id: null })}><Plus />New drive</Button>}
          </Toolbar>
          <Chips labels={data.statuses} counts={data.status_counts} value={status} onChange={setStatus} />
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ title: 'Drive', company_name: 'Company', drive_mode: 'Mode', drive_date: 'Date', registration_deadline: 'Register by', applicants: 'Applicants', status: 'Status' }, {
              title: (r) => <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => onOpen(r.id)}>{r.title}</button>,
              drive_date: (r) => day(r.drive_date),
              registration_deadline: (r) => stamp(r.registration_deadline),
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
                { label: 'Delete draft', icon: <Trash2 />, destructive: true, onClick: (r: Row) => setDeleting(r) },
              ] : []),
            ]}
            exportName="Job drives"
            emptyTitle="No drives"
            emptyDescription={can.write ? 'Create a drive for a confirmed company.' : 'No drive has been created.'}
          />
          {editing && <DriveDialog id={editing.id} onClose={() => setEditing(null)} onSaved={(id) => { setEditing(null); if (!editing.id && id) onOpen(id); }} />}
          <ConfirmDelete open={!!deleting} noun="drive" onClose={() => setDeleting(null)} onConfirm={async () => { if (deleting) await act.run(() => remove(`drives/${deleting.id}`), 'Deleted'); }} />
        </div>
      )}
    </Gate>
  );
}

const driveFields = (f: DriveForm): FieldDef[] => [
  { name: 'company_id', label: 'Company', type: 'select', options: f.companies, required: true },
  { name: 'season_id', label: 'Placement season', type: 'select', options: f.seasons },
  { name: 'title', label: 'Drive title', type: 'text', required: true, span: true },
  { name: 'drive_mode', label: 'Mode', type: 'select', options: toOptions(f.modes), required: true },
  { name: 'drive_date', label: 'Drive date', type: 'date' },
  { name: 'start_time', label: 'Starts', type: 'time' },
  { name: 'end_time', label: 'Ends', type: 'time' },
  { name: 'venue', label: 'Venue', type: 'text', help: 'Required for an on-campus drive.' },
  { name: 'registration_deadline', label: 'Register by', type: 'datetime-local' },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'bond_details', label: 'Bond details', type: 'textarea' },
  { name: 'jd_file', label: 'Job description file', type: 'file', accept: '.pdf,.doc,.docx' },
];

function DriveDialog({ id, onClose, onSaved }: { id: number | null; onClose: () => void; onSaved: (id?: number | null) => void }) {
  const q = usePlacementQuery(['drive-form', id], () => view<DriveForm>(id ? `drives/${id}/edit` : 'drives/create'));
  if (!q.data) return <FormDialog open title={id ? 'Edit drive' : 'New drive'} saving={false} size="lg" onClose={onClose} onSubmit={(e) => e.preventDefault()}><Gate q={q}>{() => null}</Gate></FormDialog>;
  return <DriveFormDialog id={id} data={q.data.data} onClose={onClose} onSaved={onSaved} />;
}

function DriveFormDialog({ id, data, onClose, onSaved }: { id: number | null; data: DriveForm; onClose: () => void; onSaved: (id?: number | null) => void }) {
  const fields = driveFields(data);
  const form = useValues(valuesFrom(fields, data.drive));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    const res = await act.run(() => (id ? put(`drives/${id}`, body) : post('drives', body)));
    if (res) onSaved(res.id);
  };
  return (
    <FormDialog open title={id ? 'Edit drive' : 'New drive'} size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}

function DriveDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const q = usePlacementQuery(['drive', id], () => view<DriveShow>(`drives/${id}`));
  const [tab, setTab] = React.useState('overview');
  const [dialog, setDialog] = React.useState<'edit' | 'status' | null>(null);
  const [link, setLink] = React.useState('');
  const act = useAct();

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All drives</Button>
      <Gate q={q}>
        {({ data, can }) => {
          const d = data.drive;
          return (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div><h2 className="text-section text-navy">{d.title}</h2><p className="text-sm text-text-secondary">{d.company?.name}</p></div>
                <Status value={d.status} labels={data.statuses} />
                <div className="ml-auto flex flex-wrap gap-2">
                  {can.write && data.editable && <Button variant="outline" onClick={() => setDialog('edit')}><Pencil />Edit</Button>}
                  {can.write && data.next_statuses.length > 0 && <Button onClick={() => setDialog('status')}>Move to next stage</Button>}
                  {can.write && <Button variant="secondary" loading={act.busy} onClick={async () => { const res = await act.run(() => post(`drives/${id}/portal-link`), 'Recruiter link created'); if (res) setLink(res.message); }}><Link2 />Recruiter link</Button>}
                </div>
              </div>
              {link && <p className="break-all rounded-card border border-border bg-primary-soft px-4 py-3 text-sm" role="status">{link}</p>}
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Eligible students" value={data.counts.eligible} />
                <Stat label="Applications" value={data.counts.applications} />
                <Stat label="Shortlisted or selected" value={data.counts.shortlisted} />
              </div>
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="h-auto max-w-full flex-wrap">
                  <TabsTrigger value="overview">Details and eligibility</TabsTrigger>
                  <TabsTrigger value="eligible">Eligible list</TabsTrigger>
                  <TabsTrigger value="applicants">Applicants</TabsTrigger>
                  <TabsTrigger value="rounds">Selection rounds</TabsTrigger>
                </TabsList>
                <TabsContent value="overview" className="space-y-4">
                  <Panel title="Details">
                    <dl className="grid gap-4 sm:grid-cols-3">
                      <Pair label="Mode">{data.modes[d.drive_mode] ?? words(d.drive_mode)}</Pair>
                      <Pair label="Date">{d.drive_date ? `${day(d.drive_date)}${d.start_time ? ` · ${time(d.start_time)}${d.end_time ? ` to ${time(d.end_time)}` : ''}` : ''}` : ''}</Pair>
                      <Pair label="Venue">{d.venue}</Pair>
                      <Pair label="Register by">{d.registration_deadline ? stamp(d.registration_deadline) : ''}</Pair>
                      <Pair label="Job description">{data.jd_url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={data.jd_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open file</a>}</Pair>
                      <Pair label="Bond">{d.bond_details}</Pair>
                      {d.description && <div className="sm:col-span-3"><Pair label="Description"><span className="whitespace-pre-line">{d.description}</span></Pair></div>}
                      {d.cancel_reason && <Pair label="Cancel reason">{d.cancel_reason}</Pair>}
                    </dl>
                  </Panel>
                  <Roles id={id} data={data} can={can} />
                  <Eligibility id={id} data={data} can={can} />
                </TabsContent>
                <TabsContent value="eligible"><EligibleList id={id} /></TabsContent>
                <TabsContent value="applicants"><Applicants id={id} data={data} can={can} /></TabsContent>
                <TabsContent value="rounds"><RoundsTab driveId={id} can={can} /></TabsContent>
              </Tabs>

              {dialog === 'edit' && <DriveDialog id={id} onClose={() => setDialog(null)} onSaved={() => setDialog(null)} />}
              {dialog === 'status' && (
                <SimpleForm title="Move drive" path={`drives/${id}/status`} onClose={() => setDialog(null)} fields={[
                  { name: 'status', label: 'New stage', type: 'select', required: true, options: data.next_statuses.map((s) => ({ value: s, label: data.statuses[s] ?? words(s) })) },
                  { name: 'reason', label: 'Reason', type: 'textarea', help: 'Required when cancelling.' },
                ]} />
              )}
            </>
          );
        }}
      </Gate>
    </div>
  );
}

function Roles({ id, data, can }: { id: number; data: DriveShow; can: Can }) {
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<number | null>(null);
  const act = useAct();
  const editable = can.write && data.editable;
  const label = (list: DriveShow['job_types'], v: number | null) => list.find((o) => o.value === String(v))?.label;
  return (
    <Panel title="Job roles" action={editable && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus />Add role</Button>}>
      {data.drive.roles.length === 0 ? <p className="text-sm text-text-secondary">Add at least one role before publishing the drive.</p> : (
        <div className="overflow-x-auto">
          <table className={TABLE}>
            <thead className={HEAD}><tr><th className={TH}>Role</th><th className={TH}>Job type</th><th className={TH}>CTC</th><th className={TH}>Stipend</th><th className={TH}>Location</th><th className={TH}>Openings</th><th className={TH}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-border">
              {data.drive.roles.map((r) => (
                <tr key={r.id}>
                  <td className={TD}>{r.title}</td><td className={TD}>{label(data.job_types, r.job_type_id) ?? '-'}</td>
                  <td className={TD}>{r.ctc_min || r.ctc_max ? `${[r.ctc_min, r.ctc_max].filter(Boolean).map(Number).join(' to ')} LPA` : '-'}</td>
                  <td className={TD}>{r.stipend ? Number(r.stipend) : '-'}</td><td className={TD}>{r.location ?? '-'}</td><td className={TD}>{r.openings ?? '-'}</td>
                  <td className={`${TD} text-right`}>{editable && <Button size="icon-sm" variant="ghost" aria-label={`Delete ${r.title}`} onClick={() => setDeleting(r.id)}><Trash2 className="text-danger-fg" /></Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {adding && (
        <SimpleForm title="Add role" path={`drives/${id}/roles`} size="lg" onClose={() => setAdding(false)} fields={[
          { name: 'title', label: 'Role title', type: 'text', required: true },
          { name: 'role_master_id', label: 'Designation', type: 'select', options: data.job_roles },
          { name: 'job_type_id', label: 'Job type', type: 'select', options: data.job_types },
          { name: 'location', label: 'Location', type: 'text' },
          { name: 'ctc_min', label: 'CTC from (LPA)', type: 'number' },
          { name: 'ctc_max', label: 'CTC to (LPA)', type: 'number' },
          { name: 'stipend', label: 'Stipend', type: 'number' },
          { name: 'openings', label: 'Openings', type: 'number' },
        ]} />
      )}
      <ConfirmDelete open={deleting !== null} noun="role" onClose={() => setDeleting(null)} onConfirm={async () => { await act.run(() => remove(`drives/${id}/roles/${deleting}`), 'Deleted'); }} />
    </Panel>
  );
}

const rule = (c: Criteria) => [
  c.min_cgpa && `CGPA ${Number(c.min_cgpa)}+`,
  c.min_10th_percent && `10th ${Number(c.min_10th_percent)}%+`,
  c.min_12th_percent && `12th ${Number(c.min_12th_percent)}%+`,
  c.max_active_backlogs !== null && `up to ${c.max_active_backlogs} backlog${c.max_active_backlogs === 1 ? '' : 's'}`,
  c.passing_year && `batch ${c.passing_year}`,
  c.gender && `${words(c.gender)} only`,
].filter(Boolean).join(' · ') || 'No academic limit';

function Eligibility({ id, data, can }: { id: number; data: DriveShow; can: Can }) {
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<number | null>(null);
  const act = useAct();
  const editable = can.write && data.editable;
  const course = (ids: Criteria['standard_ids']) => (ids?.length ? ids.map((s) => data.standards.find((o) => o.value === String(s))?.label ?? s).join(', ') : 'All courses');
  return (
    <Panel title="Eligibility rules" action={can.write && (
      <div className="flex gap-2">
        <Button size="sm" variant="outline" loading={act.busy} onClick={() => void act.run(() => post(`drives/${id}/recompute`), 'Eligibility checked again')}><RefreshCw />Recheck students</Button>
        {editable && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus />Add rule</Button>}
      </div>
    )}>
      {data.drive.eligibilities.length === 0 ? <p className="text-sm text-text-secondary">No rule yet: every verified student qualifies.</p> : (
        <ul className="space-y-2">
          {data.drive.eligibilities.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 rounded-control border border-border px-3 py-2 text-sm">
              <div>
                <p className="font-medium">{c.role_id ? data.drive.roles.find((r) => r.id === c.role_id)?.title ?? 'Role' : 'All roles'}</p>
                <p>{rule(c)}</p>
                <p className="text-support text-text-secondary">{course(c.standard_ids)}</p>
              </div>
              {editable && <Button size="icon-sm" variant="ghost" aria-label="Delete rule" onClick={() => setDeleting(c.id)}><Trash2 className="text-danger-fg" /></Button>}
            </li>
          ))}
        </ul>
      )}
      {adding && <EligibilityForm id={id} data={data} onClose={() => setAdding(false)} />}
      <ConfirmDelete open={deleting !== null} noun="rule" onClose={() => setDeleting(null)} onConfirm={async () => { await act.run(() => remove(`drives/${id}/eligibility/${deleting}`), 'Deleted'); }} />
    </Panel>
  );
}

function EligibilityForm({ id, data, onClose }: { id: number; data: DriveShow; onClose: () => void }) {
  const fields: FieldDef[] = [
    { name: 'role_id', label: 'Applies to', type: 'select', options: data.drive.roles.map((r) => ({ value: String(r.id), label: r.title })), help: 'Not set means all roles.' },
    { name: 'template_id', label: 'Start from template', type: 'select', options: data.templates.map((t) => ({ value: String(t.id), label: t.name })) },
    { name: 'min_cgpa', label: 'Minimum CGPA', type: 'number' },
    { name: 'max_active_backlogs', label: 'Maximum active backlogs', type: 'number' },
    { name: 'min_10th_percent', label: 'Minimum 10th %', type: 'number' },
    { name: 'min_12th_percent', label: 'Minimum 12th %', type: 'number' },
    { name: 'passing_year', label: 'Passing year', type: 'number' },
    { name: 'gender', label: 'Gender', type: 'select', options: [{ value: 'male', label: 'Male only' }, { value: 'female', label: 'Female only' }] },
    { name: 'standard_ids', label: 'Courses', type: 'multiselect', options: data.standards, help: 'None ticked means all courses.' },
  ];
  const form = useValues(valuesFrom(fields));
  const act = useAct();
  const set = (name: string, v: string | string[] | File[]) => {
    form.set(name, v);
    const t = name === 'template_id' ? data.templates.find((x) => String(x.id) === v) : undefined;
    if (t) form.setValues((old) => ({ ...old, ...valuesFrom(fields.filter((f) => f.name !== 'role_id' && f.name !== 'template_id'), t) }));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => post(`drives/${id}/eligibility`, body))) onClose();
  };
  return (
    <FormDialog open title="Add eligibility rule" size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={set} errors={act.errors} />
    </FormDialog>
  );
}

function EligibleList({ id }: { id: number }) {
  const list = usePlacementQuery(['drive-eligible', id], () => rows('drives/' + id + '/eligible-data'));
  return (
    <EnterpriseDataTable<Row>
      columns={columnsFrom<Row>({ enrollment_no: 'Enrollment', student: 'Student', course: 'Course', role: 'Role', is_eligible: 'Result', reasons: 'Why not' })}
      data={list.data?.data ?? []}
      getRowId={(r) => String(r.id)}
      loading={list.busy}
      error={list.error ? (list.error as Error).message : null}
      onRetry={() => list.refetch()}
      exportName="Eligibility"
      emptyTitle="Not checked yet"
      emptyDescription="Publish the drive or use Recheck students."
    />
  );
}

function Applicants({ id, data, can }: { id: number; data: DriveShow; can: Can }) {
  const [status, setStatus] = React.useState('');
  const list = usePlacementQuery(['drive-applicants', id, status], () => rows(`drives/${id}/applicants-data`, { status }));
  const [decide, setDecide] = React.useState<{ status: 'shortlisted' | 'rejected' | 'applied'; rows: Row[] } | null>(null);
  const [override, setOverride] = React.useState(false);
  const act = useAct();
  const columns = columnsFrom<Row>({ enrollment_no: 'Enrollment', student: 'Student', course: 'Course', role: 'Role', cgpa: 'CGPA', active_backlogs: 'Backlogs', status: 'Status', applied_at: 'Applied', override_reason: 'Override note' }, {
    applied_at: (r) => stamp(r.applied_at),
    status: (r) => <Status value={r.status} />,
  }) as ColumnDef<Row, any>[];

  return (
    <div className="space-y-3">
      <Toolbar note={can.act ? 'Tick students to shortlist or reject them.' : undefined}>
        {can.write && <Button variant="outline" onClick={() => setOverride(true)}><UserPlus />Add an ineligible student</Button>}
        <Button variant="outline" onClick={() => void saveDownload(`drives/${id}/applicants-export`)}><Download />Excel</Button>
      </Toolbar>
      <Chips labels={{ applied: 'Applied', shortlisted: 'Shortlisted', rejected: 'Rejected', selected: 'Selected' }} counts={status ? {} : (list.data?.data ?? []).reduce<Record<string, number>>((acc, r) => { const k = String(r.status).split(' ')[0].toLowerCase(); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {})} value={status} onChange={setStatus} />
      <EnterpriseDataTable<Row>
        columns={columns}
        data={list.data?.data ?? []}
        getRowId={(r) => String(r.id)}
        loading={list.busy}
        error={list.error ? (list.error as Error).message : null}
        onRetry={() => list.refetch()}
        selectable={can.act}
        bulkActions={can.act ? [
          { label: 'Shortlist', onClick: (r) => setDecide({ status: 'shortlisted', rows: r }) },
          { label: 'Reject', icon: <X />, destructive: true, onClick: (r) => setDecide({ status: 'rejected', rows: r }) },
          { label: 'Back to applied', onClick: (r) => setDecide({ status: 'applied', rows: r }) },
        ] : []}
        exportName={`Applicants ${data.drive.title}`}
        emptyTitle="No applicants"
        emptyDescription="Nobody has applied yet."
      />
      {decide && <BulkStatus id={id} decide={decide} onClose={() => setDecide(null)} />}
      {override && (
        <SimpleForm title="Add an ineligible student" path={`drives/${id}/applicants/override`} onClose={() => setOverride(false)} fields={[
          { name: 'enrollment_no', label: 'Enrollment number', type: 'text', required: true },
          { name: 'role_id', label: 'Role', type: 'select', required: true, options: data.drive.roles.map((r) => ({ value: String(r.id), label: `${r.title}${r.ctc_max ? ` (${lpa(r.ctc_max)})` : ''}` })) },
          { name: 'override_reason', label: 'Why is this allowed?', type: 'textarea', required: true, help: 'Kept in the audit log. At least 10 characters.' },
        ]} />
      )}
      {act.busy && <span className="sr-only">Working</span>}
    </div>
  );
}

function BulkStatus({ id, decide, onClose }: { id: number; decide: { status: 'shortlisted' | 'rejected' | 'applied'; rows: Row[] }; onClose: () => void }) {
  const fields: FieldDef[] = [
    { name: 'remarks', label: 'Remarks', type: 'textarea' },
    { name: 'override_reason', label: 'Override reason', type: 'textarea', help: 'Only needed if a placement policy blocks one of these students.' },
  ];
  const form = useValues(valuesFrom(fields));
  const act = useAct();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => post(`drives/${id}/applicants/status`, { ...body, status: decide.status, application_ids: decide.rows.map((r) => r.id) }), 'Updated')) onClose();
  };
  const verb = { shortlisted: 'Shortlist', rejected: 'Reject', applied: 'Move back to applied' }[decide.status];
  return (
    <FormDialog open title={`${verb}: ${decide.rows.length} student${decide.rows.length === 1 ? '' : 's'}`} size="md" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Fields fields={fields} values={form.values} onChange={form.set} errors={act.errors} />
    </FormDialog>
  );
}
