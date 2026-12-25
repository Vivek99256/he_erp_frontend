'use client';
import * as React from 'react';
import { ArrowLeft, BadgeCheck, ExternalLink, Eye, Plus } from 'lucide-react';
import { EnterpriseDataTable } from '@/components/tables/enterprise-data-table';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormDialog } from '@/features/exam/common';
import { Pair } from '@/features/finance/deposit/common';
import { post, rows, view, type OfferForm, type OfferIndex, type OfferShow, type Row } from '@/services/placement';
import { SimpleForm } from './companies-screen';
import { bodyFrom, Chips, columnsFrom, day, Fields, Gate, lpa, Panel, Status, Toolbar, useAct, usePlacementQuery, useValues, valuesFrom, words, type FieldDef } from './common';

export function OffersScreen() {
  const [status, setStatus] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  const [adding, setAdding] = React.useState(false);
  const meta = usePlacementQuery(['offers'], () => view<OfferIndex>('offers'));
  const list = usePlacementQuery(['offers-rows', status], () => rows('offers/data', { status }));

  if (open) return <OfferDetail id={open} onBack={() => setOpen(null)} />;
  return (
    <Gate q={meta}>
      {({ data, can }) => (
        <div className="space-y-4">
          <Toolbar note="Offers made to students, their response and joining.">
            {can.write && <Button onClick={() => setAdding(true)}><Plus />Record an offer</Button>}
          </Toolbar>
          <Chips labels={data.statuses} counts={data.status_counts} value={status} onChange={setStatus} />
          <EnterpriseDataTable<Row>
            columns={columnsFrom<Row>({ enrollment_no: 'Enrollment', student: 'Student', company: 'Company', role_title: 'Role', ctc_total: 'CTC', status: 'Status', offer_date: 'Offered on', verified_at: 'Verified' }, {
              student: (r) => <button type="button" className="font-medium text-primary hover:underline" onClick={() => setOpen(r.id)}>{r.student}</button>,
              ctc_total: (r) => lpa(r.ctc_total),
              offer_date: (r) => day(r.offer_date),
              verified_at: (r) => (r.verified_at ? day(r.verified_at) : <span className="text-text-secondary">Not yet</span>),
            })}
            data={list.data?.data ?? []}
            getRowId={(r) => String(r.id)}
            loading={list.busy}
            error={list.error ? (list.error as Error).message : null}
            onRetry={() => list.refetch()}
            rowActions={[{ label: 'Open', icon: <Eye />, onClick: (r: Row) => setOpen(r.id) }]}
            exportName="Placement offers"
            emptyTitle="No offers"
            emptyDescription={can.write ? 'Record an offer for a shortlisted or selected student.' : 'No offer has been recorded.'}
          />
          {adding && <OfferDialog onClose={() => setAdding(false)} />}
        </div>
      )}
    </Gate>
  );
}

function OfferDialog({ onClose }: { onClose: () => void }) {
  const q = usePlacementQuery(['offer-form'], () => view<OfferForm>('offers/create'));
  if (!q.data) return <FormDialog open title="Record an offer" saving={false} size="lg" onClose={onClose} onSubmit={(e) => e.preventDefault()}><Gate q={q}>{() => null}</Gate></FormDialog>;
  return <OfferFormDialog data={q.data.data} onClose={onClose} />;
}

function OfferFormDialog({ data, onClose }: { data: OfferForm; onClose: () => void }) {
  const [ppo, setPpo] = React.useState(false);
  const fields: FieldDef[] = [
    ...(ppo
      ? [
          { name: 'enrollment_no', label: 'Enrollment number', type: 'text' as const, required: true },
          { name: 'company_id', label: 'Company', type: 'select' as const, required: true, options: data.companies },
        ]
      : [{ name: 'application_id', label: 'Application', type: 'select' as const, required: true, span: true, options: data.applications.map((a) => ({ value: String(a.id), label: a.label })), help: 'Shortlisted and selected applications.' }]),
    { name: 'role_title', label: 'Role', type: 'text', required: true },
    { name: 'location', label: 'Location', type: 'text' },
    { name: 'ctc_fixed', label: 'Fixed CTC (LPA)', type: 'number' },
    { name: 'ctc_variable', label: 'Variable (LPA)', type: 'number' },
    { name: 'joining_bonus', label: 'Joining bonus (LPA)', type: 'number' },
    { name: 'offer_date', label: 'Offer date', type: 'date' },
    { name: 'joining_date', label: 'Joining date', type: 'date' },
    { name: 'offer_letter', label: 'Offer letter (PDF)', type: 'file', accept: '.pdf' },
    { name: 'bond_details', label: 'Bond details', type: 'textarea' },
    { name: 'override_reason', label: 'Override reason', type: 'textarea', help: 'Only needed if a placement policy blocks this offer.' },
  ];
  const form = useValues(valuesFrom(fields));
  const act = useAct();
  const set = (name: string, v: string | string[] | File[]) => {
    form.set(name, v);
    if (name === 'application_id') {
      const title = data.applications.find((a) => String(a.id) === v)?.role_title;
      if (title) form.set('role_title', title);
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = await bodyFrom(fields, form.values);
    if (await act.run(() => post('offers', { ...body, is_ppo: ppo ? 1 : 0 }))) onClose();
  };
  return (
    <FormDialog open title="Record an offer" size="lg" saving={act.busy} onClose={onClose} onSubmit={submit}>
      <Tabs value={ppo ? 'ppo' : 'drive'} onValueChange={(v) => setPpo(v === 'ppo')}>
        <TabsList><TabsTrigger value="drive">From a drive</TabsTrigger><TabsTrigger value="ppo">Pre-placement offer (PPO)</TabsTrigger></TabsList>
      </Tabs>
      <Fields fields={fields} values={form.values} onChange={set} errors={{ ...act.errors, ...(act.errors.student_id ? { enrollment_no: act.errors.student_id } : {}) }} />
    </FormDialog>
  );
}

function OfferDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const q = usePlacementQuery(['offer', id], () => view<OfferShow>(`offers/${id}`));
  const [next, setNext] = React.useState('');
  const act = useAct();
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft />All offers</Button>
      <Gate q={q}>
        {({ data, can }) => {
          const o = data.offer;
          return (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div><h2 className="text-section text-navy">{data.student?.name}</h2><p className="text-sm text-text-secondary">{data.student?.enrollment_no} · {o.company?.name} · {o.role_title}</p></div>
                <Status value={o.status} labels={data.statuses} />
                <div className="ml-auto flex flex-wrap items-end gap-2">
                  {can.write && !o.verified_at && <Button variant="secondary" loading={act.busy} onClick={() => void act.run(() => post(`offers/${id}/verify`), 'Offer verified')}><BadgeCheck />Mark verified</Button>}
                  {can.write && data.next.length > 0 && (
                    <Field label="Record response" className="w-52">
                      {(a) => <Select {...a} value={next} onValueChange={setNext} placeholder="Choose status" options={data.next.map((s) => ({ value: s, label: data.statuses[s] ?? words(s) }))} />}
                    </Field>
                  )}
                </div>
              </div>
              <Panel title="Offer">
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Pair label="Drive">{o.drive?.title ?? (o.is_ppo ? 'Pre-placement offer' : '')}</Pair>
                  <Pair label="Total CTC">{lpa(o.ctc_total)}</Pair>
                  <Pair label="Fixed + variable + bonus">{[o.ctc_fixed, o.ctc_variable, o.joining_bonus].map((v) => Number(v ?? 0)).join(' + ')}</Pair>
                  <Pair label="Offered on">{day(o.offer_date)}</Pair>
                  <Pair label="Joining on">{day(o.joining_date)}</Pair>
                  <Pair label="Location">{o.location}</Pair>
                  <Pair label="Verified">{o.verified_at ? day(o.verified_at) : 'Not yet'}</Pair>
                  <Pair label="Offer letter">{data.letter_url && <a className="inline-flex items-center gap-1 text-primary hover:underline" href={data.letter_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" />Open letter</a>}</Pair>
                  <Pair label="Bond">{o.bond_details}</Pair>
                  {o.status_reason && <Pair label="Reason">{o.status_reason}</Pair>}
                  {o.override_reason && <Pair label="Override reason">{o.override_reason}</Pair>}
                </dl>
              </Panel>
              {next && (
                <SimpleForm title={`Mark as ${(data.statuses[next] ?? words(next)).toLowerCase()}`} path={`offers/${id}/status`} record={{ status: next }} onClose={() => setNext('')} fields={[
                  { name: 'status', label: 'Status', type: 'select', required: true, options: data.next.map((s) => ({ value: s, label: data.statuses[s] ?? words(s) })) },
                  { name: 'reason', label: 'Reason', type: 'textarea', help: 'Required when rejected, revoked or not joined.' },
                  { name: 'override_reason', label: 'Override reason', type: 'textarea', help: 'Only needed if a placement policy blocks this.' },
                ]} />
              )}
            </>
          );
        }}
      </Gate>
    </div>
  );
}
