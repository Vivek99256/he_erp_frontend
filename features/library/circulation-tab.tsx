'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookMarked, CalendarPlus, RotateCcw, ScanLine, Search, User } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import {
  fetchBooks, fetchCopies, fetchLoans, fetchMembers, issueBook, renewLoan, returnBook, type LibraryBook, type LibraryLoan, type LibraryMember,
} from '@/services/library';
import { toast } from '@/stores/toast-store';

const DEFAULT_LOAN_DAYS = 14;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

/** Issue, return and renew. Every rule (one copy per book per student, copy already on loan, dates) is enforced again on the server. */
export function CirculationTab() {
  const qc = useQueryClient();
  const { ready } = useLive();

  // ── quick return by copy code ──
  const [code, setCode] = React.useState('');
  const [returning, setReturning] = React.useState(false);
  const [lastReturn, setLastReturn] = React.useState<string | null>(null);
  const afterChange = () => {
    qc.invalidateQueries({ queryKey: ['live', 'library-loans'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-members'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-books'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-copies'] });
    qc.invalidateQueries({ queryKey: ['live', 'library-report'] });
  };
  const quickReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setReturning(true);
    try {
      const res = await returnBook({ item_code: code.trim() });
      setLastReturn(`${res.message} Student: ${res.data.student} (${res.data.enrollment_no}).`);
      setCode('');
      afterChange();
    } catch (err) {
      setLastReturn(null);
      toast.error('Not returned', (err as Error).message);
    } finally {
      setReturning(false);
    }
  };

  // ── member ──
  const [mq, setMq] = React.useState('');
  const [mApplied, setMApplied] = React.useState('');
  const members = useQuery({ queryKey: ['live', 'library-members', mApplied], queryFn: () => fetchMembers(mApplied), enabled: ready && mApplied.length >= 2 });
  const [member, setMember] = React.useState<LibraryMember | null>(null);
  const loans = useQuery({ queryKey: ['live', 'library-loans', member?.id], queryFn: () => fetchLoans(member!.id), enabled: ready && !!member });
  const [issuing, setIssuing] = React.useState(false);
  const [renewing, setRenewing] = React.useState<LibraryLoan | null>(null);

  const searchMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (mq.trim().length < 2) {
      toast.error('Search too short', 'Type at least 2 characters of the name, enrolment number or mobile.');
      return;
    }
    setMember(null);
    setMApplied(mq.trim());
  };

  const doReturn = async (l: LibraryLoan) => {
    try {
      const res = await returnBook({ circulation_id: l.id });
      toast.success('Returned', res.message);
      afterChange();
    } catch (err) {
      toast.error('Not returned', (err as Error).message);
    }
  };

  const open = loans.data?.open ?? [];
  const recent = loans.data?.recent ?? [];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={quickReturn} className="flex flex-wrap items-end gap-3">
          <Field label="Quick return" helper="Scan or type the copy code printed on the book." className="w-72">
            {(a) => <Input {...a} leading={<ScanLine aria-hidden />} value={code} onChange={(e) => setCode(e.target.value)} placeholder="L00001" />}
          </Field>
          <Button type="submit" loading={returning} disabled={!code.trim()}><RotateCcw className="size-3.5" />Return</Button>
        </form>
        {lastReturn && <Alert variant="success" className="mt-3">{lastReturn}</Alert>}
      </Card>

      <Card className="p-4">
        <form onSubmit={searchMember} className="flex flex-wrap items-end gap-3">
          <Field label="Find a student" className="w-96 max-w-full">
            {(a) => <Input {...a} leading={<Search aria-hidden />} value={mq} onChange={(e) => setMq(e.target.value)} placeholder="Name, enrolment number or mobile" />}
          </Field>
          <Button type="submit" variant="outline"><Search className="size-3.5" />Search</Button>
        </form>
        {mApplied && !member && (
          <div className="mt-3">
            {members.isLoading ? <Skeleton className="h-16 w-full" /> : members.isError ? (
              <Alert variant="danger">{(members.error as Error).message}</Alert>
            ) : (members.data ?? []).length === 0 ? (
              <p className="text-sm text-text-secondary">No active student found for this year.</p>
            ) : (
              <ul className="divide-y divide-border rounded-card border border-border">
                {(members.data ?? []).map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => setMember(m)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-background/60">
                      <span>
                        <span className="font-medium text-navy">{m.name}</span>
                        <span className="block text-support text-text-secondary">{[m.enrollment_no, m.class, m.mobile].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="flex items-center gap-2 text-support text-text-secondary">
                        {m.on_loan > 0 && <Badge variant="info">{m.on_loan} on loan</Badge>}
                        {m.overdue > 0 && <Badge variant="danger">{m.overdue} overdue</Badge>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {member ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary"><User className="size-5" aria-hidden /></span>
              <div>
                <p className="font-semibold text-navy">{member.name}</p>
                <p className="text-support text-text-secondary">{[member.enrollment_no, member.class, member.mobile].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setMember(null)}>Change student</Button>
              <Button size="sm" onClick={() => setIssuing(true)}><BookMarked className="size-3.5" />Issue a book</Button>
            </div>
          </div>
          {loans.isLoading ? <div className="p-4"><Skeleton className="h-20 w-full" /></div> : (
            <>
              <LoanTable title="On loan now" rows={open} empty="No books on loan." actions={(l) => (
                <div className="inline-flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => setRenewing(l)}><CalendarPlus className="size-3.5" />Renew</Button>
                  <Button size="sm" variant="outline" onClick={() => doReturn(l)}><RotateCcw className="size-3.5" />Return</Button>
                </div>
              )} />
              {recent.length > 0 && <LoanTable title="Recently returned" rows={recent} empty="" />}
            </>
          )}
        </Card>
      ) : !mApplied ? (
        <Card><EmptyState icon={<User className="size-8" aria-hidden />} title="Choose a student" description="Search for a student to see their loans and issue or renew books." /></Card>
      ) : null}

      {issuing && member && <IssueDialog member={member} onClose={() => setIssuing(false)} onIssued={afterChange} />}
      {renewing && <RenewDialog loan={renewing} onClose={() => setRenewing(null)} onDone={afterChange} />}
    </div>
  );
}

function LoanTable({ title, rows, empty, actions }: { title: string; rows: LibraryLoan[]; empty: string; actions?: (l: LibraryLoan) => React.ReactNode }) {
  return (
    <div>
      <p className="border-b border-border bg-background px-4 py-2 text-support font-semibold text-text-secondary">{title}</p>
      {rows.length === 0 ? <p className="px-4 py-4 text-sm text-text-secondary">{empty}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm tabular">
            <thead className="border-b border-border text-support text-text-secondary">
              <tr><th className="px-4 py-2">Book</th><th className="px-4 py-2">Copy</th><th className="px-4 py-2">Issued</th><th className="px-4 py-2">{rows[0]?.return_date ? 'Returned' : 'Due'}</th>{actions && <th className="px-4 py-2 text-right">Actions</th>}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2"><p className="font-medium text-navy">{l.title}</p>{l.author_name && <p className="text-support text-text-secondary">{l.author_name}</p>}</td>
                  <td className="px-4 py-2">{l.item_code ?? '-'}</td>
                  <td className="px-4 py-2">{fmtDate(l.issued_date)}</td>
                  <td className="px-4 py-2">{l.return_date ? fmtDate(l.return_date) : <span className="inline-flex items-center gap-2">{fmtDate(l.due_date)}{l.overdue && <Badge variant="danger">Overdue</Badge>}</span>}</td>
                  {actions && <td className="px-4 py-2 text-right">{actions(l)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function IssueDialog({ member, onClose, onIssued }: { member: LibraryMember; onClose: () => void; onIssued: () => void }) {
  const [q, setQ] = React.useState('');
  const [applied, setApplied] = React.useState('');
  const [book, setBook] = React.useState<LibraryBook | null>(null);
  const [item, setItem] = React.useState('');
  const [due, setDue] = React.useState(inDays(DEFAULT_LOAN_DAYS));
  const [saving, setSaving] = React.useState(false);

  const books = useQuery({ queryKey: ['live', 'library-books', 'issue', applied], queryFn: () => fetchBooks({ q: applied, status: 'available', per_page: 10 }), enabled: applied.length >= 2 });
  const copies = useQuery({ queryKey: ['live', 'library-copies', book?.id], queryFn: () => fetchCopies(book!.id), enabled: !!book });
  const free = (copies.data?.data ?? []).filter((c) => !c.on_loan);

  React.useEffect(() => { if (free.length > 0 && !free.some((c) => String(c.id) === item)) setItem(String(free[0].id)); }, [free, item]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await issueBook({ student_id: member.id, item_id: Number(item), due_date: due });
      toast.success('Issued', res.message);
      onIssued();
      onClose();
    } catch (err) {
      toast.error('Not issued', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Issue a book to ${member.name}`} size="lg">
        <div className="space-y-3">
          {!book ? (
            <>
              <form onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }} className="flex items-end gap-2">
                <Field label="Find a book" className="flex-1">{(a) => <Input {...a} leading={<Search aria-hidden />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, author, ISBN or copy code" />}</Field>
                <Button type="submit" variant="outline">Search</Button>
              </form>
              {applied.length >= 2 && (books.isLoading ? <Skeleton className="h-16 w-full" /> : (books.data?.data ?? []).length === 0 ? (
                <p className="text-sm text-text-secondary">No book with a free copy matches.</p>
              ) : (
                <ul className="divide-y divide-border rounded-card border border-border">
                  {(books.data?.data ?? []).map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => setBook(b)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-background/60">
                        <span><span className="font-medium text-navy">{b.title}</span><span className="block text-support text-text-secondary">{[b.author_name, b.call_number].filter(Boolean).join(' · ')}</span></span>
                        <Badge variant="success">{b.available} available</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
            </>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div className="flex items-center justify-between rounded-card border border-border bg-background p-3">
                <div><p className="font-medium text-navy">{book.title}</p><p className="text-support text-text-secondary">{book.author_name}</p></div>
                <Button type="button" size="sm" variant="ghost" onClick={() => { setBook(null); setItem(''); }}>Change book</Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Copy" required>
                  {(a) => <Select {...a} value={item || undefined} onValueChange={setItem} placeholder={copies.isLoading ? 'Loading...' : 'No free copy'} options={free.map((c) => ({ value: String(c.id), label: c.item_code }))} />}
                </Field>
                <Field label="Due date" required helper={`Loans default to ${DEFAULT_LOAN_DAYS} days.`}>
                  {(a) => <Input {...a} type="date" required min={inDays(1)} value={due} onChange={(e) => setDue(e.target.value)} />}
                </Field>
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" loading={saving} disabled={!item}>Issue</Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RenewDialog({ loan, onClose, onDone }: { loan: LibraryLoan; onClose: () => void; onDone: () => void }) {
  const [due, setDue] = React.useState(inDays(DEFAULT_LOAN_DAYS));
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await renewLoan(loan.id, due);
      toast.success('Renewed', res.message);
      onDone();
      onClose();
    } catch (err) {
      toast.error('Not renewed', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Renew ${loan.title}`} size="sm">
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-text-secondary">Currently due {fmtDate(loan.due_date)}.</p>
          <Field label="New due date" required>{(a) => <Input {...a} type="date" required min={inDays(1)} value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>Renew</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
