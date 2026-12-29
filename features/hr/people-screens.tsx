'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Download, FileText, RefreshCw, Search, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { fmtDate } from '@/lib/mock/gen';
import {
  fetchLedger, fetchMyHr, fetchMyPayslip, fetchSelfie, fetchStatement, fetchVisit, fetchVisits, myCertificate, paySalary, reversePayment, type MyPayslip, type Visit,
} from '@/services/hr';
import { downloadCsv } from '@/features/competency/csv';
import { Loading, Table, Td } from '@/features/competency/shared';
import { RecordForm } from '@/features/talent/record-form';
import { saveBase64 } from '@/features/talent/save-file';
import { useRunAndReload } from '@/features/talent/use-run';
import { label, Load, money, Tiles } from './parts';

export function LedgerScreen() {
  const [search, setSearch] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  return (
    <Load name={['ledger']} get={fetchLedger}>
      {(rows) => {
        const shown = rows.filter((r) => `${r.name} ${r.employee_no ?? ''} ${r.department ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()));
        const sum = (f: (r: (typeof rows)[number]) => number) => money(rows.reduce((s, r) => s + f(r), 0));
        return (
          <div className="space-y-4">
            <Tiles items={[['Salary due to employees', sum((r) => r.salary_earned - r.salary_paid)], ['Expenses to be paid', sum((r) => r.expense_approved - r.expense_paid)], ['Advances not yet claimed', sum((r) => r.advance_paid - r.advance_settled)], ['Net balance', sum((r) => r.net)]]} />
            <Card className="overflow-hidden">
              <div className="border-b border-border p-3"><Input aria-label="Search employees" leading={<Search aria-hidden />} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, department or code" /></div>
              <Table head={['Employee', 'Salary due', 'Advance unclaimed', 'Expense to pay', 'Net balance', '']}>
                {shown.map((r) => (
                  <tr key={r.id}>
                    <Td className="font-medium text-navy">{r.name}<span className="block text-support font-normal text-text-secondary">{[r.department, r.active ? '' : 'Inactive'].filter(Boolean).join(' · ')}</span></Td>
                    <Td className="tabular">{money(r.salary_earned - r.salary_paid)}</Td><Td className="tabular">{money(r.advance_paid - r.advance_settled)}</Td><Td className="tabular">{money(r.expense_approved - r.expense_paid)}</Td>
                    <Td className="tabular font-semibold">{money(Math.abs(r.net))} {r.net >= 0 ? 'Cr' : 'Dr'}</Td>
                    <Td><Button variant="outline" size="sm" onClick={() => setOpen(r.id)}>Account</Button></Td>
                  </tr>
                ))}
              </Table>
            </Card>
            {open !== null && <Account id={open} onClose={() => setOpen(null)} />}
          </div>
        );
      }}
    </Load>
  );
}

function Account({ id, onClose }: { id: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'hr', 'statement', id], queryFn: () => fetchStatement(id) });
  const run = useRunAndReload(['hr']);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [paying, setPaying] = React.useState(false);
  const d = q.data;
  const balanceText = (n: number) => `${money(Math.abs(n))} ${n >= 0 ? 'Cr' : 'Dr'}`;
  let running = 0;
  const lines = (d?.lines ?? []).map((l) => ({ ...l, balance: (running += l.credit - l.debit) }));
  const opening = lines.filter((l) => from && l.date < from).at(-1)?.balance ?? 0;
  const shown = lines.filter((l) => (!from || l.date >= from) && (!to || l.date <= to));
  const closing = shown.at(-1)?.balance ?? opening;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={d?.employee.name ?? 'Account'} description={d ? (d.totals.net >= 0 ? `The institute owes ${money(d.totals.net)}.` : `The employee holds ${money(-d.totals.net)} of the institute's money.`) : ''}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !d ? <Loading /> : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto">
            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <Card className="p-3"><b>Salary</b><p>Earned {money(d.totals.salary_earned)} · Paid {money(d.totals.salary_paid)}</p><p>Still due {money(d.totals.salary_earned - d.totals.salary_paid)}</p></Card>
              <Card className="p-3"><b>Advance</b><p>Paid out {money(d.totals.advance_paid)} · Settled {money(d.totals.advance_settled)}</p><p>Unclaimed {money(d.totals.advance_paid - d.totals.advance_settled)}</p></Card>
              <Card className="p-3"><b>Expenses</b><p>Approved {money(d.totals.expense_approved)} · Paid {money(d.totals.expense_paid)}</p><p>Still to pay {money(d.totals.expense_approved - d.totals.expense_paid)}</p></Card>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input aria-label="From" type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
              <Input aria-label="To" type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
              <Button variant="outline" onClick={() => downloadCsv(`ledger-${d.employee.name}.csv`, ['Date', 'Particulars', 'Reference', 'Debit', 'Credit', 'Balance (Cr+/Dr-)'], shown.map((l) => [l.date, l.particulars, l.reference, String(l.debit || ''), String(l.credit || ''), String(l.balance)]))}><Download />Export</Button>
              <Button className="ml-auto" disabled={!d.due.length} onClick={() => setPaying(true)}>Record salary payment</Button>
            </div>
            <Table head={['Date', 'Particulars', 'Debit', 'Credit', 'Balance']}>
              <tr><Td> </Td><Td className="font-medium">Opening balance</Td><Td> </Td><Td> </Td><Td className="tabular">{balanceText(opening)}</Td></tr>
              {shown.map((l, i) => (
                <tr key={i}>
                  <Td>{fmtDate(l.date)}</Td>
                  <Td>{l.particulars}{l.reference && <span className="block text-support text-text-secondary">{l.reference}</span>}
                    {l.payment_id && <Button variant="ghost" size="icon-sm" aria-label="Reverse this payment" onClick={() => run(() => reversePayment(l.payment_id!))}><Undo2 /></Button>}</Td>
                  <Td className="tabular">{l.debit ? money(l.debit) : ''}</Td><Td className="tabular">{l.credit ? money(l.credit) : ''}</Td><Td className="tabular">{balanceText(l.balance)}</Td>
                </tr>
              ))}
              <tr><Td> </Td><Td className="font-medium">Closing balance</Td><Td> </Td><Td> </Td><Td className="tabular font-semibold">{balanceText(closing)}</Td></tr>
            </Table>
          </div>
        )}
        {paying && d && <RecordForm title="Record salary payment" onClose={() => setPaying(false)}
          initial={{ month: `${d.due[0].month}-${d.due[0].year}`, amount: d.due[0].due, paid_on: new Date().toISOString().slice(0, 10) }}
          fields={[{ key: 'month', label: 'Month', type: 'select', required: true, options: d.due.map((x) => ({ value: `${x.month}-${x.year}`, label: `${x.month} ${x.year} (due ${money(x.due)})` })) },
            { key: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { key: 'paid_on', label: 'Paid on', type: 'date', required: true }, { key: 'payment_reference', label: 'Reference' }, { key: 'note', label: 'Note' }]}
          onSave={(values) => run(async () => { const v = await values(); const [month, year] = String(v.month).split('-'); return paySalary({ ...v, employee_id: id, month, year: Number(year) }); })} />}
      </DialogContent>
    </Dialog>
  );
}

export function MyHrScreen() {
  const run = useRunAndReload(['hr']);
  const [open, setOpen] = React.useState<number | null>(null);
  const [year, setYear] = React.useState('');
  return (
    <Load name={['my']} get={fetchMyHr}>
      {(d) => {
        const last: MyPayslip | undefined = d.payslips[0];
        const chosen = year || String(d.structure_years[0] ?? '');
        return (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">Your leave, your pay and your documents for the {d.year}–{(d.year + 1) % 100} leave year.</p>
            <Tiles items={[['Leave remaining', money(d.balances.reduce((s, b) => s + Math.max(0, b.remaining), 0))], ['Waiting on someone', d.waiting.length], ['Last payslip', last ? `₹${money(last.net)}` : '-'], ['For', last ? `${last.month} ${last.year}` : '-']]} />
            {d.waiting.length > 0 && <Card className="p-4 text-sm"><h2 className="mb-1 font-semibold text-navy">Where your requests have got to</h2>{d.waiting.map((w) => <p key={w.id}>{w.leave_type}: {fmtDate(w.from)} – {fmtDate(w.to)} · waiting for approval</p>)}</Card>}
            <Card className="overflow-hidden">
              <h2 className="border-b border-border p-3 font-semibold text-navy">My leave balance</h2>
              {!d.balances.length ? <EmptyState title="No leave days given yet" description="" /> : (
                <Table head={['Leave type', 'Entitled', 'Used', 'Remaining']}>{d.balances.map((b) => <tr key={b.leave_type_id}><Td className="font-medium text-navy">{b.leave_type}</Td><Td>{b.total}</Td><Td>{b.used}</Td><Td>{b.remaining}</Td></tr>)}</Table>
              )}
            </Card>
            <Card className="overflow-hidden">
              <h2 className="border-b border-border p-3 font-semibold text-navy">My pay</h2>
              {!d.payslips.length ? <EmptyState title="No payslips yet" description="" /> : d.payslips.map((p) => (
                <div key={p.id} className="border-b border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" size="icon-sm" aria-label={`Details of ${p.month} ${p.year}`} aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}><ChevronDown /></Button>
                    <span className="flex-1"><b className="text-navy">{p.month} {p.year}</b> · Gross {money(p.gross)} · Deductions {money(p.deductions)} · Net {money(p.net)} · {p.days} days paid</span>
                    <Button variant="outline" size="sm" onClick={() => run(async () => { saveBase64(await fetchMyPayslip(p.id)); return { message: 'Downloaded.' }; })}><FileText />Payslip</Button>
                  </div>
                  {open === p.id && (
                    <div className="grid gap-3 pt-2 sm:grid-cols-2">
                      {[1, 2].map((kind) => <div key={kind}><b>{kind === 1 ? 'Earnings' : 'Deductions'}</b>{p.heads.filter((h) => h.kind === kind).map((h) => <p key={h.name} className="flex justify-between"><span>{h.name}</span><span className="tabular">{money(h.amount)}</span></p>)}</div>)}
                    </div>
                  )}
                </div>
              ))}
            </Card>
            <Card className="flex flex-wrap items-center gap-2 p-4">
              <h2 className="mr-auto font-semibold text-navy">My documents</h2>
              {!d.structure_years.length ? <p className="text-sm text-text-secondary">No salary structure yet.</p> : (
                <>
                  <Select className="w-48" aria-label="Year" value={chosen} onValueChange={setYear} options={d.structure_years.map((y) => ({ value: String(y), label: String(y) }))} />
                  <Button variant="outline" onClick={() => run(async () => { saveBase64(await myCertificate(Number(chosen))); return { message: 'Downloaded.' }; })}><Download />Salary certificate (PDF)</Button>
                </>
              )}
            </Card>
          </div>
        );
      }}
    </Load>
  );
}

const when = (s: string | null) => (s ? `${fmtDate(s)} ${s.slice(11, 16)}` : '-');
const duration = (v: Visit) => {
  const minutes = Math.max(0, Math.round((new Date((v.end_at ?? new Date().toISOString()).replace(' ', 'T')).getTime() - new Date(v.start_at.replace(' ', 'T')).getTime()) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export function TravelScreen() {
  const [status, setStatus] = React.useState('all');
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [open, setOpen] = React.useState<number | null>(null);
  return (
    <div className="space-y-4">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <p className="mr-auto text-sm text-text-secondary">Trips are started and ended from the mobile app.</p>
        <Select className="w-48" aria-label="Status" value={status} onValueChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'ongoing', label: 'Ongoing' }, { value: 'completed', label: 'Completed' }]} />
        <Input aria-label="From date" type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input aria-label="To date" type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
      </Card>
      <Load name={['travel', status, from, to]} get={() => fetchVisits({ status: status === 'all' ? undefined : status, from: from || undefined, to: to || undefined })}>
        {(rows) => (
          <>
            <Tiles items={[['Trips', rows.length], ['Ongoing now', rows.filter((r) => r.status === 'ongoing').length], ['Total distance (km)', rows.reduce((s, r) => s + r.distance, 0).toFixed(2)]]} />
            <Card className="overflow-hidden">
              <div className="flex justify-end border-b border-border p-2"><Button variant="ghost" size="sm" onClick={() => location.reload()}><RefreshCw />Refresh</Button></div>
              {!rows.length ? <EmptyState title="No trips yet" description="" /> : (
                <Table head={['Visit', 'Employee', 'Started', 'Ended', 'Time', 'Distance (km)', 'Status', '']}>
                  {rows.map((v) => (
                    <tr key={v.id}>
                      <Td className="font-medium text-navy">{v.visit_no}<span className="block text-support font-normal text-text-secondary">{v.purpose}</span></Td>
                      <Td>{v.employee}</Td><Td>{when(v.start_at)}</Td><Td>{when(v.end_at)}</Td><Td>{duration(v)}</Td><Td className="tabular">{v.distance.toFixed(2)}</Td><Td>{label(v.status)}</Td>
                      <Td><Button variant="outline" size="sm" onClick={() => setOpen(v.id)}>View</Button></Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          </>
        )}
      </Load>
      {open !== null && <Trip id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Selfie({ id, which }: { id: number; which: 'start' | 'end' }) {
  const q = useQuery({ queryKey: ['live', 'hr', 'selfie', id, which], queryFn: () => fetchSelfie(id, which) });
  // eslint-disable-next-line @next/next/no-img-element
  return q.data ? <img src={`data:image/${q.data.name.endsWith('png') ? 'png' : 'jpeg'};base64,${q.data.data}`} alt={`${which} selfie`} className="max-h-48 rounded-control border border-border" /> : <Loading />;
}

function Trip({ id, onClose }: { id: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['live', 'hr', 'visit', id], queryFn: () => fetchVisit(id) });
  const v = q.data;
  const place = (p: Visit['from']) => (p ? <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`}>{p.address || `${p.lat}, ${p.lng}`}</a> : '-');
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={v?.visit_no ?? 'Trip'} description={v?.employee ?? ''}>
        {q.isError ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !v ? <Loading /> : (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto text-sm">
            <div className="flex flex-wrap gap-3">{v.has_selfie && <Selfie id={id} which="start" />}{v.has_end_selfie && <Selfie id={id} which="end" />}</div>
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {([['Purpose', v.purpose], ['Vehicle', v.vehicle_type], ['Duration', duration(v)], ['Started', when(v.start_at)], ['Ended', when(v.end_at)], ['Distance (km)', v.distance.toFixed(2)], ['App distance (km)', v.app_distance], ['From', place(v.from)], ['To', place(v.to)], ['Start remarks', v.remarks], ['End remarks', v.end_remarks]] as [string, React.ReactNode][])
                .map(([k, x]) => <div key={k}><dt className="text-support text-text-secondary">{k}</dt><dd>{x ?? '-'}</dd></div>)}
            </dl>
            <h3 className="font-semibold text-navy">Travel route history</h3>
            <Table head={['No.', 'Date time', 'Lat', 'Long']}>
              {v.points.map((p, i) => <tr key={i}><Td>{i + 1}</Td><Td>{when(p.recorded_at)}</Td><Td className="tabular">{p.lat}</Td><Td className="tabular">{p.lng}</Td></tr>)}
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
