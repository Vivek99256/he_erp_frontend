'use client';
import * as React from 'react';
import { BookCheck, BookPlus, CornerDownLeft, ScanLine, Trash2, UserRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { SearchInput, Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/pickers';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { fmtDate, fmtMoney, MOCK_NOTICE } from '@/lib/mock/gen';
import { toast } from '@/stores/toast-store';
import type { CustomProps } from '@/features/engine/types';
import { addDays, daysBetween, TODAY } from './data';

interface Member { id: string; name: string; type: 'Student' | 'Faculty' | 'Staff'; ref: string; issued: number; limit: number; fine: number; valid: string; status: 'Active' | 'Blocked' | 'Expired' }
interface Book { acc: string; title: string; author: string; isbn: string; shelf: string; status: 'Active' | 'Issued out' | 'Lost' }
interface Loan { acc: string; title: string; member: string; ref: string; issued: string; due: string }
interface Txn { id: number; kind: 'Issued' | 'Returned'; acc: string; title: string; member: string; date: string; note: string }

const LOAN_DAYS = { Student: 14, Faculty: 30, Staff: 14 } as const;
/** Library configuration (legacy: library settings). Fine is charged per calendar day after the due date. */
const FINE_PER_DAY = 2;

const MEMBERS: Member[] = [
  { id: 'LM-2041', name: 'Aarav Sharma', type: 'Student', ref: 'EIT269001', issued: 2, limit: 4, fine: 0, valid: '2027-03-31', status: 'Active' },
  { id: 'LM-2042', name: 'Diya Patel', type: 'Student', ref: 'EIT269017', issued: 4, limit: 4, fine: 36, valid: '2027-03-31', status: 'Active' },
  { id: 'LM-1108', name: 'Dr. Meera Iyer', type: 'Faculty', ref: 'EMP-214', issued: 3, limit: 10, fine: 0, valid: '2027-06-30', status: 'Active' },
  { id: 'LM-2063', name: 'Rohan Mehta', type: 'Student', ref: 'EIT259044', issued: 1, limit: 4, fine: 120, valid: '2026-07-31', status: 'Expired' },
  { id: 'LM-3004', name: 'Kavya Nair', type: 'Student', ref: 'EIT269102', issued: 0, limit: 4, fine: 0, valid: '2027-03-31', status: 'Blocked' },
];
const CATALOGUE: Book[] = [
  { acc: 'ACC-10231', title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest', isbn: '978-81-203-4007-7', shelf: 'CS-A2', status: 'Active' },
  { acc: 'ACC-10232', title: 'Introduction to Algorithms', author: 'Cormen, Leiserson, Rivest', isbn: '978-81-203-4007-7', shelf: 'CS-A2', status: 'Active' },
  { acc: 'ACC-11840', title: 'Engineering Thermodynamics', author: 'P. K. Nag', isbn: '978-93-392-0460-0', shelf: 'ME-B1', status: 'Active' },
  { acc: 'ACC-12377', title: 'Digital Design', author: 'M. Morris Mano', isbn: '978-93-325-4358-6', shelf: 'EC-C3', status: 'Active' },
  { acc: 'ACC-13015', title: 'Operating System Concepts', author: 'Silberschatz, Galvin', isbn: '978-81-265-5427-1', shelf: 'CS-A4', status: 'Issued out' },
  { acc: 'ACC-14502', title: 'Marketing Management', author: 'Philip Kotler', isbn: '978-93-325-6361-4', shelf: 'MG-D2', status: 'Active' },
  { acc: 'ACC-15120', title: 'Higher Engineering Mathematics', author: 'B. S. Grewal', isbn: '978-81-933-8084-6', shelf: 'MA-E1', status: 'Active' },
];
const LOANS_SEED: Loan[] = [
  { acc: 'ACC-13015', title: 'Operating System Concepts', member: 'Diya Patel', ref: 'EIT269017', issued: '2026-07-14', due: '2026-07-28' },
  { acc: 'ACC-16008', title: 'Database System Concepts', member: 'Aarav Sharma', ref: 'EIT269001', issued: '2026-08-01', due: '2026-08-15' },
  { acc: 'ACC-16231', title: 'Fluid Mechanics and Hydraulic Machines', member: 'Rohan Mehta', ref: 'EIT259044', issued: '2026-06-20', due: '2026-07-04' },
  { acc: 'ACC-17702', title: 'Machine Learning', member: 'Dr. Meera Iyer', ref: 'EMP-214', issued: '2026-07-25', due: '2026-08-24' },
];

const fineFor = (due: string) => Math.max(0, daysBetween(due, TODAY)) * FINE_PER_DAY;

export function CirculationDesk({ label }: CustomProps) {
  const [tab, setTab] = React.useState('issue');
  const [members, setMembers] = React.useState(MEMBERS);
  const [memberQ, setMemberQ] = React.useState('');
  const [member, setMember] = React.useState<Member | null>(null);
  const [bookQ, setBookQ] = React.useState('');
  const [cart, setCart] = React.useState<Book[]>([]);
  const [due, setDue] = React.useState(addDays(TODAY, 14));
  const [loans, setLoans] = React.useState(LOANS_SEED);
  const [returnQ, setReturnQ] = React.useState('');
  const [found, setFound] = React.useState<Loan | null>(null);
  const [log, setLog] = React.useState<Txn[]>([
    { id: 3, kind: 'Returned', acc: 'ACC-09014', title: 'Digital Design', member: 'Isha Gupta', date: TODAY, note: 'On time' },
    { id: 2, kind: 'Issued', acc: 'ACC-14502', title: 'Marketing Management', member: 'Karan Singh', date: TODAY, note: 'Due 26 Aug 2026' },
    { id: 1, kind: 'Returned', acc: 'ACC-10987', title: 'Signals and Systems', member: 'Neha Verma', date: TODAY, note: 'Fine ₹14 collected' },
  ]);

  const memberHits = memberQ.trim().length >= 2 ? members.filter((m) => `${m.name} ${m.ref} ${m.id}`.toLowerCase().includes(memberQ.trim().toLowerCase())) : [];
  const bookHits = bookQ.trim().length >= 2 ? CATALOGUE.filter((b) => `${b.acc} ${b.title} ${b.isbn}`.toLowerCase().includes(bookQ.trim().toLowerCase()) && !cart.some((x) => x.acc === b.acc)) : [];
  const room = member ? member.limit - member.issued - cart.length : 0;
  const blocked = !!member && (member.status !== 'Active');
  const nextId = log.length + 1;

  const pick = (m: Member) => { setMember(m); setMemberQ(''); setCart([]); setDue(addDays(TODAY, LOAN_DAYS[m.type])); };
  const addBook = (b: Book) => {
    if (b.status !== 'Active') { toast.warning(`${b.acc} is not on the shelf`, `Status: ${b.status}`); return; }
    if (!member) { toast.warning('Select a member first'); return; }
    if (room <= 0) { toast.warning('Borrowing limit reached', `${member.name} can hold ${member.limit} books`); return; }
    setCart((c) => [...c, b]); setBookQ('');
  };
  const scanEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return; e.preventDefault();
    const exact = CATALOGUE.find((b) => b.acc.toLowerCase() === bookQ.trim().toLowerCase() || b.isbn === bookQ.trim());
    if (exact) addBook(exact); else toast.error('No book found', `Nothing matches "${bookQ}"`);
  };
  const issue = () => {
    if (!member) return;
    setLog((l) => [...cart.map((b, i): Txn => ({ id: nextId + i, kind: 'Issued', acc: b.acc, title: b.title, member: member.name, date: TODAY, note: `Due ${fmtDate(due)}` })), ...l]);
    setLoans((l) => [...cart.map((b) => ({ acc: b.acc, title: b.title, member: member.name, ref: member.ref, issued: TODAY, due })), ...l]);
    setMembers((ms) => ms.map((m) => (m.id === member.id ? { ...m, issued: m.issued + cart.length } : m)));
    setMember({ ...member, issued: member.issued + cart.length });
    toast.success(`${cart.length} ${cart.length === 1 ? 'book' : 'books'} issued`, `${member.name}, due ${fmtDate(due)}`);
    setCart([]);
  };
  const lookup = (code: string) => {
    const hit = loans.find((l) => l.acc.toLowerCase() === code.trim().toLowerCase());
    if (!hit) { setFound(null); toast.error('Not on loan', `${code || 'That accession number'} is not currently issued`); return; }
    setFound(hit);
  };
  const doReturn = (l: Loan) => {
    const fine = fineFor(l.due);
    setLoans((ls) => ls.filter((x) => x.acc !== l.acc));
    setLog((lg) => [{ id: nextId, kind: 'Returned', acc: l.acc, title: l.title, member: l.member, date: TODAY, note: fine ? `Fine ${fmtMoney(fine)} collected` : 'On time' }, ...lg]);
    toast.success(`${l.title} returned`, fine ? `Fine of ${fmtMoney(fine)} (${daysBetween(l.due, TODAY)} days at ${fmtMoney(FINE_PER_DAY)}/day)` : 'Returned on time, no fine');
    setFound(null); setReturnQ('');
  };

  return (
    <>
      <PageHeader title={label} description="Scan or search a member and a book to issue, or scan an accession number to return." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Issued today" value={String(log.filter((t) => t.kind === 'Issued').length)} hint="At this desk" />
        <MetricCard label="Returned today" value={String(log.filter((t) => t.kind === 'Returned').length)} hint="At this desk" />
        <MetricCard label="Books on loan" value={String(loans.length)} hint="Sample window" />
        <MetricCard label="Overdue now" value={String(loans.filter((l) => l.due < TODAY).length)} hint={`${fmtMoney(FINE_PER_DAY)} per day after due date`} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Desk mode"><TabsTrigger value="issue"><BookPlus className="mr-1.5 inline size-4" aria-hidden />Issue</TabsTrigger><TabsTrigger value="return"><CornerDownLeft className="mr-1.5 inline size-4" aria-hidden />Return</TabsTrigger></TabsList>

        <TabsContent value="issue">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-5">
              <h2 className="text-card-title text-navy">1. Member</h2>
              <Field label="Search member" helper="Name, enrolment or employee number, or library card number (try Diya, EIT26, EMP-214)">
                {(a) => <SearchInput {...a} value={memberQ} onChange={(e) => setMemberQ(e.target.value)} onClear={() => setMemberQ('')} placeholder="Scan library card or type to search" />}
              </Field>
              {memberHits.length > 0 && (
                <ul className="divide-y divide-border rounded-control border border-border" aria-label="Matching members">
                  {memberHits.map((m) => (
                    <li key={m.id}><button type="button" onClick={() => pick(m)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-primary-soft">
                      <Avatar name={m.name} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{m.name}</span><span className="block text-support text-subtle tabular">{m.ref} - {m.type}</span></span><StatusBadge status={m.status} />
                    </button></li>
                  ))}
                </ul>
              )}
              {memberQ.trim().length >= 2 && memberHits.length === 0 && <p className="text-support text-text-secondary">No member matches "{memberQ}".</p>}
              {member ? (
                <div className="rounded-card border border-border bg-background p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={member.name} size="lg" />
                    <div className="min-w-0 flex-1"><p className="font-semibold text-navy">{member.name}</p><p className="text-support text-subtle tabular">{member.ref} - {member.type} - Card {member.id}</p></div>
                    <StatusBadge status={member.status} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-3 border-t border-border pt-3 text-sm">
                    <div><dt className="text-support text-text-secondary">Books held</dt><dd className="tabular font-medium">{member.issued} of {member.limit}</dd></div>
                    <div><dt className="text-support text-text-secondary">Fine due</dt><dd className={`tabular font-medium ${member.fine ? 'text-danger-fg' : ''}`}>{fmtMoney(member.fine)}</dd></div>
                    <div><dt className="text-support text-text-secondary">Valid till</dt><dd className="tabular font-medium">{fmtDate(member.valid)}</dd></div>
                  </dl>
                  {blocked && <Alert variant="danger" className="mt-3" title={`Membership ${member.status.toLowerCase()}`}>Issuing is disabled. Renew or unblock the membership under Members.</Alert>}
                  {!blocked && member.fine > 0 && <Alert variant="warning" className="mt-3" title="Pending fine">Collect {fmtMoney(member.fine)} under Fines before issuing more books.</Alert>}
                </div>
              ) : <div className="flex items-center gap-2 rounded-control border border-dashed border-border p-4 text-sm text-text-secondary"><UserRound className="size-4" aria-hidden />No member selected</div>}
            </Card>

            <Card className="space-y-4 p-5">
              <h2 className="text-card-title text-navy">2. Books</h2>
              <Field label="Scan or search book" helper="Accession number, ISBN or title. Press Enter to add (try ACC-10231 or algorithms)">
                {(a) => <Input {...a} leading={<ScanLine />} value={bookQ} disabled={!member || blocked} onChange={(e) => setBookQ(e.target.value)} onKeyDown={scanEnter} placeholder="Scan barcode" />}
              </Field>
              {bookHits.length > 0 && (
                <ul className="divide-y divide-border rounded-control border border-border" aria-label="Matching books">
                  {bookHits.map((b) => (
                    <li key={b.acc}><button type="button" onClick={() => addBook(b)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-primary-soft">
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{b.title}</span><span className="block text-support text-subtle tabular">{b.acc} - {b.author} - Shelf {b.shelf}</span></span><StatusBadge status={b.status} />
                    </button></li>
                  ))}
                </ul>
              )}
              {cart.length > 0 ? (
                <ul className="space-y-2" aria-label="Books to issue">
                  {cart.map((b) => (
                    <li key={b.acc} className="flex items-center gap-3 rounded-control border border-border bg-surface px-3 py-2">
                      <BookCheck className="size-4 text-primary" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{b.title}</span><span className="block text-support text-subtle tabular">{b.acc}</span></span>
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${b.title}`} onClick={() => setCart((c) => c.filter((x) => x.acc !== b.acc))}><Trash2 /></Button>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-control border border-dashed border-border p-4 text-sm text-text-secondary">No books scanned yet.</p>}
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Issue date">{(a) => <Input {...a} value={fmtDate(TODAY)} readOnly />}</Field>
                <Field label="Due date" helper={member ? `${LOAN_DAYS[member.type]} days for ${member.type.toLowerCase()} members` : undefined}>{(a) => <DatePicker {...a} value={due} onValueChange={setDue} min={TODAY} />}</Field>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <p className="text-support text-text-secondary">{member ? `${Math.max(room, 0)} more allowed` : 'Select a member to begin'}</p>
                <Button onClick={issue} disabled={!member || blocked || cart.length === 0}><BookPlus />Issue {cart.length || ''} {cart.length === 1 ? 'book' : 'books'}</Button>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="return">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-4 p-5">
              <h2 className="text-card-title text-navy">Scan returned book</h2>
              <Field label="Accession number" helper="Press Enter to look up (try ACC-13015)">
                {(a) => <Input {...a} leading={<ScanLine />} value={returnQ} onChange={(e) => setReturnQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); lookup(returnQ); } }} placeholder="Scan barcode" />}
              </Field>
              <Button variant="outline" onClick={() => lookup(returnQ)} disabled={!returnQ.trim()}>Find loan</Button>
              {found && <ReturnCard loan={found} onReturn={doReturn} />}
            </Card>
            <Card className="p-5">
              <h2 className="mb-3 text-card-title text-navy">Currently on loan</h2>
              <ul className="divide-y divide-border" aria-label="Books on loan">
                {loans.map((l) => {
                  const late = l.due < TODAY;
                  return (
                    <li key={l.acc} className="flex flex-wrap items-center gap-3 py-2.5">
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{l.title}</span><span className="block text-support text-subtle tabular">{l.acc} - {l.member} - due {fmtDate(l.due)}</span></span>
                      <StatusBadge status={late ? 'Overdue' : 'Issued out'} />
                      <Button size="sm" variant="outline" onClick={() => setFound(l)}>Return</Button>
                    </li>
                  );
                })}
                {loans.length === 0 && <li className="py-6 text-center text-sm text-text-secondary">No books on loan.</li>}
              </ul>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Card className="mt-4 overflow-hidden">
        <div className="border-b border-border px-5 py-3"><h2 className="text-card-title text-navy">Recent transactions</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[38.75rem] text-sm">
            <thead className="bg-background text-left text-support text-text-secondary"><tr><th className="px-5 py-2 font-medium">Type</th><th className="px-3 py-2 font-medium">Accession no</th><th className="px-3 py-2 font-medium">Title</th><th className="px-3 py-2 font-medium">Member</th><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 font-medium">Note</th></tr></thead>
            <tbody className="divide-y divide-border">
              {log.map((t) => <tr key={t.id}><td className="px-5 py-2"><StatusBadge status={t.kind} /></td><td className="px-3 py-2 tabular font-medium text-primary">{t.acc}</td><td className="px-3 py-2">{t.title}</td><td className="px-3 py-2">{t.member}</td><td className="px-3 py-2 tabular text-subtle">{fmtDate(t.date)}</td><td className="px-3 py-2 text-text-secondary">{t.note}</td></tr>)}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}

function ReturnCard({ loan, onReturn }: { loan: Loan; onReturn: (l: Loan) => void }) {
  const days = Math.max(0, daysBetween(loan.due, TODAY));
  const fine = days * FINE_PER_DAY;
  return (
    <div className="rounded-card border border-border bg-background p-4">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-navy">{loan.title}</p><p className="text-support text-subtle tabular">{loan.acc}</p></div><StatusBadge status={days > 0 ? 'Overdue' : 'Issued out'} /></div>
      <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm sm:grid-cols-4">
        <div><dt className="text-support text-text-secondary">Member</dt><dd className="font-medium">{loan.member}</dd></div>
        <div><dt className="text-support text-text-secondary">Issued</dt><dd className="tabular font-medium">{fmtDate(loan.issued)}</dd></div>
        <div><dt className="text-support text-text-secondary">Due</dt><dd className="tabular font-medium">{fmtDate(loan.due)}</dd></div>
        <div><dt className="text-support text-text-secondary">Days late</dt><dd className={`tabular font-medium ${days ? 'text-danger-fg' : ''}`}>{days}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-sm">Fine: <span className={`tabular font-semibold ${fine ? 'text-danger-fg' : ''}`}>{fmtMoney(fine)}</span><span className="text-support text-text-secondary"> ({days} days at {fmtMoney(FINE_PER_DAY)} per day)</span></p>
        <Button onClick={() => onReturn(loan)}><CornerDownLeft />{fine ? 'Collect fine and return' : 'Return book'}</Button>
      </div>
    </div>
  );
}
