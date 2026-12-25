'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Lock, MessageSquare, PenLine, Unlock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { ACR_FIELDS, addPbasComment, fetchHod, fetchPrincipal, saveAcr, setPbasLock, type Acr, type PbasFacultyRow } from '@/services/pbas-appraisal';
import { toast } from '@/stores/toast-store';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { fieldErrors } from './common';
import { PbasReportDialog } from './report-screen';

const lockBadge = (locked: boolean | null) => (locked ? <Badge variant="warning"><Lock className="size-3" aria-hidden />Locked</Badge> : <Badge variant="neutral"><Unlock className="size-3" aria-hidden />Open</Badge>);

/** Faculty of one department with a name search; the last column is supplied by the screen. */
function FacultyTable<T extends PbasFacultyRow>({ rows, head, cells, actions }: { rows: T[]; head?: React.ReactNode; cells?: (r: T) => React.ReactNode; actions: (r: T) => React.ReactNode }) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const term = search.trim().toLowerCase();
  const found = term ? rows.filter((r) => `${r.name} ${r.code ?? ''}`.toLowerCase().includes(term)) : rows;
  const pages = Math.max(1, Math.ceil(found.length / size));
  const current = Math.min(page, pages);
  return (
    <div className="space-y-3">
      <div className="w-72 max-w-full"><SearchInput aria-label="Search faculty" placeholder="Search faculty" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} onClear={() => setSearch('')} /></div>
      {found.length === 0 ? <Card><EmptyState title={term ? 'Nothing matches' : 'No faculty in this department'} description={term ? 'Try a different name.' : 'Staff appear here when their department is set in their user record.'} /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[40rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Faculty</th><th className={TH}>Data</th>{head}<th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {found.slice((current - 1) * size, current * size).map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}><span className="font-medium">{r.name}</span>{r.code && <span className="block text-support text-text-secondary">{r.code}</span>}</td>
                    <td className={TD}>{lockBadge(r.locked)}</td>
                    {cells?.(r)}
                    <td className={`${TD} text-right`}><span className="inline-flex flex-wrap justify-end gap-1">{actions(r)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {found.length > 25 && <Pagination page={current - 1} pageCount={pages} pageSize={size} total={found.length} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />}
        </Card>
      )}
    </div>
  );
}

const CommentList = ({ row }: { row: PbasFacultyRow }) => (row.comments.length === 0 ? <p className="text-sm text-text-secondary">No comments yet.</p> : (
  <ul className="divide-y divide-border rounded-control border border-border text-sm">
    {row.comments.map((c) => <li key={c.id} className="p-3"><p className="whitespace-pre-wrap break-words">{c.comment}</p><p className="mt-1 text-support text-text-secondary">{c.year} · {c.author ?? 'Unknown'} · {day(c.created_at)}</p></li>)}
  </ul>
));

/** PBAS > HOD Activities > Lock / Unlock data. */
export function PbasHodScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [department, setDepartment] = React.useState('');
  const [viewing, setViewing] = React.useState<PbasFacultyRow | null>(null);
  const [commenting, setCommenting] = React.useState<number | null>(null);
  const [locking, setLocking] = React.useState<PbasFacultyRow | null>(null);
  const [busy, setBusy] = React.useState(false);
  const q = useQuery({ queryKey: ['live', 'pbas-hod', institute_id, syear, department], queryFn: () => fetchHod(department || undefined), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'pbas-hod'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const d = q.data;
  const commented = d.faculty.find((f) => f.id === commenting);

  const toggle = async () => {
    if (!locking) return;
    setBusy(true);
    try { toast.success('Saved', (await setPbasLock(locking.id, !locking.locked)).message); setLocking(null); refresh(); } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {d.can_choose_department ? (
        <Card className="p-4"><div className="max-w-sm"><Field label="Department">{(a) => <Select {...a} value={d.department_id ? String(d.department_id) : ''} placeholder="Choose department" options={(d.departments ?? []).map((x) => ({ value: String(x.id), label: x.name }))} onValueChange={setDepartment} />}</Field></div></Card>
      ) : <p className="text-sm text-text-secondary">Department: <b className="text-foreground">{d.department_name || 'not set on your user record'}</b></p>}
      {!d.department_id ? <Card><EmptyState title="Choose a department" description="Its faculty members are listed here." /></Card> : (
        <FacultyTable rows={d.faculty} actions={(r) => (
          <>
            <Button size="sm" variant="ghost" onClick={() => setViewing(r)}><FileText className="size-3.5" />API form</Button>
            <Button size="sm" variant="ghost" onClick={() => setCommenting(r.id)}><MessageSquare className="size-3.5" />Comments ({r.comments.length})</Button>
            <Button size="sm" variant="outline" onClick={() => setLocking(r)}>{r.locked ? <Unlock className="size-3.5" /> : <Lock className="size-3.5" />}{r.locked ? 'Unlock' : 'Lock'}</Button>
          </>
        )} />
      )}
      {viewing && <PbasReportDialog userId={viewing.id} name={viewing.name} onClose={() => setViewing(null)} />}
      {commented && <CommentDialog row={commented} years={d.years} year={d.current_year} onClose={() => setCommenting(null)} onSaved={refresh} />}
      <Dialog open={!!locking} onOpenChange={(o) => !o && setLocking(null)}>
        {locking && (
          <DialogContent size="sm" title={`${locking.locked ? 'Unlock' : 'Lock'} data of ${locking.name}?`}
            footer={<><Button variant="outline" onClick={() => setLocking(null)}>Cancel</Button><Button loading={busy} onClick={toggle}>{locking.locked ? 'Unlock' : 'Lock'}</Button></>}>
            <p className="text-sm text-text-secondary">{locking.locked ? 'The faculty member can add and delete PBAS records again.' : 'The faculty member will not be able to add, change or delete PBAS records until you unlock.'}</p>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function CommentDialog({ row, years, year, onClose, onSaved }: { row: PbasFacultyRow; years: string[]; year: string; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({ year: years.includes(year) ? year : '', comment: '' });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    if (!v.year) bad.year = 'Choose an academic year.';
    if (!v.comment.trim()) bad.comment = 'Write a comment.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { toast.success('Saved', (await addPbasComment({ faculty_id: row.id, year: v.year, comment: v.comment.trim() })).message); setV((s) => ({ ...s, comment: '' })); onSaved(); } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={`Comments: ${row.name}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <CommentList row={row} />
      <Field label="Academic year" required error={errors.year}>{(a) => <Select {...a} value={v.year} placeholder="Choose year" options={years.map((y) => ({ value: y, label: y }))} onValueChange={(x) => setV((s) => ({ ...s, year: x }))} />}</Field>
      <Field label="New comment" required error={errors.comment}>{(a) => <Textarea {...a} rows={3} maxLength={2000} value={v.comment} onChange={(e) => setV((s) => ({ ...s, comment: e.target.value }))} />}</Field>
    </FormDialog>
  );
}

/** PBAS > Principal > View data and input ACR (marks are for the academic year in the header). */
export function PbasPrincipalScreen() {
  const qc = useQueryClient();
  const { ready, institute_id, syear } = useLive();
  const [department, setDepartment] = React.useState('');
  const [viewing, setViewing] = React.useState<PbasFacultyRow | null>(null);
  const [commenting, setCommenting] = React.useState<PbasFacultyRow | null>(null);
  const [rating, setRating] = React.useState<(PbasFacultyRow & { acr: Acr | null }) | null>(null);
  const q = useQuery({ queryKey: ['live', 'pbas-principal', institute_id, syear, department], queryFn: () => fetchPrincipal(department || undefined), enabled: ready, staleTime: 0, retry: false });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'pbas-principal'] });
  if (!ready || q.isLoading) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  const d = q.data;
  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="max-w-sm"><Field label="Department" helper={`ACR marks are saved for ${d.year}.`}>{(a) => <Select {...a} value={d.department_id ? String(d.department_id) : ''} placeholder="Choose department" options={d.departments.map((x) => ({ value: String(x.id), label: x.name }))} onValueChange={setDepartment} />}</Field></div>
      </Card>
      {!d.department_id ? <Card><EmptyState title="Choose a department" description="Its faculty members are listed here." /></Card> : (
        <FacultyTable rows={d.faculty}
          head={ACR_FIELDS.map(([k, l]) => <th key={k} className={`${TH} text-right`}>{l}</th>)}
          cells={(r) => ACR_FIELDS.map(([k]) => <td key={k} className={`${TD} text-right`}>{r.acr?.[k] ?? '-'}</td>)}
          actions={(r) => (
            <>
              <Button size="sm" variant="ghost" onClick={() => setViewing(r)}><FileText className="size-3.5" />API form</Button>
              <Button size="sm" variant="ghost" onClick={() => setCommenting(r)}><MessageSquare className="size-3.5" />Comments ({r.comments.length})</Button>
              <Button size="sm" variant="outline" onClick={() => setRating(r)}><PenLine className="size-3.5" />ACR</Button>
            </>
          )} />
      )}
      {viewing && <PbasReportDialog userId={viewing.id} name={viewing.name} onClose={() => setViewing(null)} />}
      <Dialog open={!!commenting} onOpenChange={(o) => !o && setCommenting(null)}>
        {commenting && <DialogContent size="md" title={`Comments: ${commenting.name}`}><CommentList row={commenting} /></DialogContent>}
      </Dialog>
      {rating && <AcrDialog row={rating} year={String(d.year)} onClose={() => setRating(null)} onSaved={() => { setRating(null); refresh(); }} />}
    </div>
  );
}

function AcrDialog({ row, year, onClose, onSaved }: { row: PbasFacultyRow & { acr: Acr | null }; year: string; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(ACR_FIELDS.map(([k]) => [k, String(row.acr?.[k] ?? '')])));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Record<string, string> = {};
    ACR_FIELDS.forEach(([k, l]) => { const n = Number(v[k]); if (v[k] === '' || Number.isNaN(n) || n < 0 || n > 100) bad[k] = `${l} must be a number from 0 to 100.`; });
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { toast.success('Saved', (await saveAcr({ faculty_id: row.id, ...Object.fromEntries(ACR_FIELDS.map(([k]) => [k, Number(v[k])])) })).message); onSaved(); } catch (err) { setErrors(fieldErrors(err)); toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="md" title={`ACR ${year}: ${row.name}`} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        {ACR_FIELDS.map(([k, l]) => <Field key={k} label={l} required error={errors[k]}>{(a) => <Input {...a} type="number" min={0} max={100} step="any" value={v[k]} onChange={(e) => setV((s) => ({ ...s, [k]: e.target.value }))} />}</Field>)}
      </div>
    </FormDialog>
  );
}
