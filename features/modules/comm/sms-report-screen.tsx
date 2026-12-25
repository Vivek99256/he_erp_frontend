'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { DatePicker } from '@/components/ui/pickers';
import { Select } from '@/components/ui/select';
import { fetchSmsReport, type SmsReportRow } from '@/services/comm-sms';
import { toast } from '@/stores/toast-store';
import { ListCard, ListFilters, TD, TH, useListState } from './common';

export function downloadCsv(name: string, head: string[], rows: unknown[][]) {
  // A leading = + - @ would be run as a formula by spreadsheet programs
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const blob = new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

const when = (s?: string | null) => (s ? new Date(s.replace(' ', 'T')).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');

/** SMS already sent to parents or staff (legacy: send_sms_report). */
export function SmsReportScreen() {
  const list = useListState();
  const [audience, setAudience] = React.useState('parents');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { list.setPage(1); }, [audience, from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const params = { audience, from: from || undefined, to: to || undefined, q: list.params.q, page: list.page, per_page: list.size };
  const q = useQuery({ queryKey: ['live', 'comm-sms-report', list.institute_id, params], queryFn: () => fetchSmsReport(params), enabled: list.ready, staleTime: 0, retry: false });
  const staff = audience === 'staff';
  const exportCsv = async () => {
    setBusy(true);
    try {
      const all = await fetchSmsReport({ ...params, export: 1 });
      downloadCsv(`sms-report-${audience}.csv`, ['Sent on', 'Name', ...(staff ? [] : ['Enrolment no.', 'Class']), 'Mobile', 'Text', 'Module', 'Message id', 'Response', 'Status detail', 'Delivered'],
        all.data.map((r) => [r.sent_on, r.name, ...(staff ? [] : [r.enrollment_no, r.class]), r.number, r.text, r.module, r.message_id, r.status, r.status_detail, r.delivered_at]));
      if (all.meta.total > all.data.length) toast.info('Partly downloaded', `The file has the newest ${all.data.length} of ${all.meta.total}. Narrow the dates for the rest.`);
    } catch (err) { toast.error('Not downloaded', (err as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <ListFilters search={list.search} onSearch={list.setSearch} placeholder="Search name, number or text"
        action={<Button variant="outline" onClick={exportCsv} disabled={busy || !q.data?.meta.total}><Download className="size-3.5" />{busy ? 'Preparing' : 'Download CSV'}</Button>}>
        <Field label="Sent to" className="w-36">{(a) => <Select {...a} value={audience} onValueChange={setAudience} options={[{ value: 'parents', label: 'Parents' }, { value: 'staff', label: 'Staff' }]} />}</Field>
        <Field label="From date" className="w-40">{(a) => <DatePicker id={a.id} value={from} onValueChange={setFrom} placeholder="Any" />}</Field>
        <Field label="To date" className="w-40">{(a) => <DatePicker id={a.id} value={to} min={from || undefined} onValueChange={setTo} placeholder="Any" />}</Field>
        {(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
      </ListFilters>
      <ListCard<SmsReportRow> query={q} list={list} rows={q.data?.data} meta={q.data?.meta} filtered={!!(list.params.q || from || to)} minWidth="min-w-[60rem]"
        empty={{ title: `No SMS sent to ${audience} yet`, description: 'Messages sent from the Send SMS screens are listed here.' }}
        head={<><th className={TH}>Sent on</th><th className={TH}>Name</th>{!staff && <th className={TH}>Class</th>}<th className={TH}>Mobile</th><th className={TH}>Text</th><th className={TH}>Module</th><th className={TH}>Response</th><th className={TH}>Delivered</th></>}
        row={(r) => (
          <tr key={r.id} className="hover:bg-background/60">
            <td className={`${TD} whitespace-nowrap`}>{when(r.sent_on)}</td>
            <td className={TD}><span className="font-medium">{r.name ?? '-'}</span>{r.enrollment_no && <span className="block text-support text-text-secondary">{r.enrollment_no}</span>}</td>
            {!staff && <td className={TD}>{r.class ?? '-'}</td>}
            <td className={TD}>{r.number}</td>
            <td className={TD}><span className="block max-w-sm whitespace-pre-wrap">{r.text}</span>{r.message_id && <span className="text-support text-text-secondary">ID {r.message_id}</span>}</td>
            <td className={TD}>{r.module}</td>
            <td className={TD}>{r.status ?? '-'}{r.status_detail && <span className="block text-support text-text-secondary">{r.status_detail}</span>}</td>
            <td className={TD}>{r.delivered_at || '-'}</td>
          </tr>
        )} />
    </div>
  );
}
