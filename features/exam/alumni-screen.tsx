'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, CircleDashed, Download, GraduationCap, MailX, Mail, Pencil, Plus, Rocket, Trash2, UserCheck, UserX, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, SearchInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects, EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  addAlumnus, deleteAlumnus, fetchAlumni, fetchAlumniLookups, fetchImportCandidates, importAlumni, updateAlumnus,
  type AlumniList, type Alumnus, type AlumniStatus,
} from '@/services/alumni';
import { toast } from '@/stores/toast-store';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { HEAD, Loading, Stat, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { ALL, FormDialog } from './common';

const AREA = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const STATUSES: AlumniStatus[] = ['Employed', 'Higher studies', 'Self-employed', 'Not working', 'Unknown'];
const thisYear = new Date().getFullYear();

function StatusBadge({ status }: { status: AlumniStatus }) {
  if (status === 'Employed') return <Badge variant="success"><Briefcase className="size-3" aria-hidden />Employed</Badge>;
  if (status === 'Higher studies') return <Badge variant="info"><GraduationCap className="size-3" aria-hidden />Higher studies</Badge>;
  if (status === 'Self-employed') return <Badge variant="info"><Rocket className="size-3" aria-hidden />Self-employed</Badge>;
  if (status === 'Not working') return <Badge variant="warning"><UserX className="size-3" aria-hidden />Not working</Badge>;
  return <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />Not known</Badge>;
}

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function downloadCsv(data: AlumniList) {
  const head = ['Name', 'Enrolment no.', 'Programme', 'Passing year', 'Email', 'Phone', 'Status', 'Organisation', 'Designation', 'Location', 'Can be contacted', 'Notes'];
  const rows = data.alumni.map((a) => [a.name, a.enrollment_no, a.program, a.passing_year, a.email, a.phone, a.status, a.organization, a.designation, a.location, a.contact_ok ? 'Yes' : 'No', a.notes]);
  const blob = new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'alumni.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

export function AlumniScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [year, setYear] = React.useState(ALL);
  const [program, setProgram] = React.useState(ALL);
  const [status, setStatus] = React.useState(ALL);
  const [search, setSearch] = React.useState('');
  const [term, setTerm] = React.useState('');
  const [editing, setEditing] = React.useState<Alumnus | 'new' | null>(null);
  const [removing, setRemoving] = React.useState<Alumnus | null>(null);
  const [importing, setImporting] = React.useState(false);

  React.useEffect(() => { const t = setTimeout(() => setTerm(search.trim()), 350); return () => clearTimeout(t); }, [search]);

  const lk = useQuery({ queryKey: ['live', 'alumni-lookups', institute_id], queryFn: fetchAlumniLookups, enabled: ready, staleTime: 0 });
  const q = useQuery({
    queryKey: ['live', 'alumni', institute_id, year, program, status, term],
    queryFn: () => fetchAlumni({ passing_year: year === ALL ? undefined : Number(year), program: program === ALL ? undefined : program, status: status === ALL ? undefined : status, search: term || undefined }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const data = q.data;
  const rows = data?.alumni ?? [];
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'alumni'] }); qc.invalidateQueries({ queryKey: ['live', 'alumni-lookups'] }); };
  const filtered = year !== ALL || program !== ALL || status !== ALL || !!term;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-text-secondary">Keep a directory of former students: where they work or study now, and whether the institute may contact them. Add graduating students from a class in one go, or add alumni one by one.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setImporting(true)}><Users className="size-3.5" />Import from students</Button>
          <Button type="button" onClick={() => setEditing('new')}><Plus className="size-3.5" />Add alumnus</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Passing year">{(a) => <Select id={a.id} value={year} onValueChange={setYear} options={[{ value: ALL, label: 'All years' }, ...(lk.data?.years ?? []).map((y) => ({ value: String(y), label: String(y) }))]} />}</Field>
        <Field label="Programme">{(a) => <Select id={a.id} value={program} onValueChange={setProgram} options={[{ value: ALL, label: 'All programmes' }, ...(lk.data?.programs ?? []).map((p) => ({ value: p, label: p }))]} />}</Field>
        <Field label="Now">{(a) => <Select id={a.id} value={status} onValueChange={setStatus} options={[{ value: ALL, label: 'Anything' }, ...STATUSES.map((s) => ({ value: s, label: s === 'Unknown' ? 'Not known' : s }))]} />}</Field>
        <Field label="Search">{(a) => <SearchInput {...a} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} placeholder="Name, organisation or email" />}</Field>
      </div>

      {data && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Alumni" value={fmtInt(data.counts.total)} hint={filtered ? 'Matching these filters' : 'In the directory'} />
          <Stat label="Employed" value={fmtInt(data.counts.by_status['Employed'] + data.counts.by_status['Self-employed'])} tone="success" hint={`${fmtInt(data.counts.by_status['Self-employed'])} self-employed`} />
          <Stat label="Higher studies" value={fmtInt(data.counts.by_status['Higher studies'])} hint={`${fmtInt(data.counts.by_status['Not working'])} not working`} />
          <Stat label="Can be contacted" value={fmtInt(data.counts.contactable)} hint={`${fmtInt(data.counts.by_status['Unknown'])} with no status yet`} />
        </div>
      )}

      <div className="flex justify-end">
        <Button type="button" variant="outline" disabled={!rows.length} onClick={() => data && downloadCsv(data)}><Download className="size-3.5" />Download list</Button>
      </div>

      <Card className="overflow-hidden">
        {q.isLoading || !ready ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          <EmptyState title={filtered ? 'No alumni match' : 'No alumni yet'} description={filtered ? 'Change or clear the filters.' : 'Import a graduating class or add the first alumnus.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[58rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Alumnus</th><th className={TH}>Programme</th><th className={TH}>Now</th><th className={TH}>Work or study</th><th className={TH}>Contact</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((a) => (
                  <tr key={a.id} className="align-top hover:bg-background/60">
                    <td className={TD}><span className="font-medium text-navy">{a.name}</span>{a.enrollment_no && <span className="block text-support text-text-secondary">{a.enrollment_no}</span>}</td>
                    <td className={TD}>{a.program}<span className="block text-support text-text-secondary">Passed {a.passing_year}</span></td>
                    <td className={TD}><StatusBadge status={a.status} /></td>
                    <td className={TD}>{a.organization || a.designation || a.location ? (
                      <>{a.organization && <span className="block">{a.organization}</span>}<span className="block text-support text-text-secondary">{[a.designation, a.location].filter(Boolean).join(' · ')}</span></>
                    ) : '-'}</td>
                    <td className={TD}>
                      {a.contact_ok ? (
                        <>{a.email && <span className="block break-all">{a.email}</span>}{a.phone && <span className="block text-support text-text-secondary">{a.phone}</span>}{!a.email && !a.phone && '-'}</>
                      ) : <span className="inline-flex items-center gap-1 text-support text-text-secondary"><MailX className="size-3.5" aria-hidden />Do not contact</span>}
                    </td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}><Pencil className="size-3.5" /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete ${a.name}`} onClick={() => setRemoving(a)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data?.truncated && <p className="text-support text-text-secondary">Showing the first 1,000 alumni. Use the filters to narrow the list.</p>}

      {editing && <AlumnusDialog alumnus={editing === 'new' ? null : editing} programs={lk.data?.programs ?? []} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      {importing && <ImportDialog onClose={() => setImporting(false)} onDone={() => { setImporting(false); refresh(); }} />}
      <ConfirmDelete open={!!removing} noun="alumnus" onClose={() => setRemoving(null)} onConfirm={async () => {
        if (!removing) return;
        try { const res = await deleteAlumnus(removing.id); toast.success('Alumnus deleted', res.message); refresh(); } catch (err) { toast.error('Not deleted', (err as Error).message); }
      }} />
    </div>
  );
}

function AlumnusDialog({ alumnus, programs, onClose, onSaved }: { alumnus: Alumnus | null; programs: string[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = React.useState(alumnus?.name ?? '');
  const [program, setProgram] = React.useState(alumnus?.program ?? '');
  const [year, setYear] = React.useState(String(alumnus?.passing_year ?? thisYear));
  const [enrol, setEnrol] = React.useState(alumnus?.enrollment_no ?? '');
  const [email, setEmail] = React.useState(alumnus?.email ?? '');
  const [phone, setPhone] = React.useState(alumnus?.phone ?? '');
  const [status, setStatus] = React.useState<AlumniStatus>(alumnus?.status ?? 'Unknown');
  const [org, setOrg] = React.useState(alumnus?.organization ?? '');
  const [role, setRole] = React.useState(alumnus?.designation ?? '');
  const [place, setPlace] = React.useState(alumnus?.location ?? '');
  const [ok, setOk] = React.useState(alumnus?.contact_ok ?? true);
  const [notes, setNotes] = React.useState(alumnus?.notes ?? '');
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const y = Number(year);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Enter the name.';
    if (!program.trim()) next.program = 'Enter the programme or class.';
    if (!Number.isInteger(y) || y < 1950 || y > thisYear + 1) next.year = `Enter a year between 1950 and ${thisYear + 1}.`;
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (phone.trim() && !/^[0-9+() -]{7,20}$/.test(phone.trim())) next.phone = 'Enter 7 to 20 digits.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const body = {
        name: name.trim(), program: program.trim(), passing_year: y, enrollment_no: enrol.trim() || undefined, email: email.trim() || undefined, phone: phone.trim() || undefined,
        status, organization: org.trim() || undefined, designation: role.trim() || undefined, location: place.trim() || undefined, contact_ok: ok, notes: notes.trim() || undefined,
      };
      const res = alumnus ? await updateAlumnus(alumnus.id, body) : await addAlumnus(body);
      toast.success(alumnus ? 'Alumnus updated' : 'Alumnus added', res.message);
      onSaved();
    } catch (err) { toast.error('Not saved', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <FormDialog open title={alumnus ? 'Edit alumnus' : 'Add alumnus'} onClose={onClose} onSubmit={submit} saving={saving} size="lg">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" required error={errors.name}>{(a) => <Input {...a} maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Enrolment number">{(a) => <Input {...a} maxLength={50} value={enrol} onChange={(e) => setEnrol(e.target.value)} />}</Field>
        <Field label="Programme" required error={errors.program}>{(a) => <Input {...a} list="alumni-programs" maxLength={150} value={program} onChange={(e) => setProgram(e.target.value)} />}</Field>
        <Field label="Passing year" required error={errors.year}>{(a) => <Input {...a} type="number" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />}</Field>
        <Field label="Email" error={errors.email}>{(a) => <Input {...a} type="email" maxLength={100} value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Phone" error={errors.phone}>{(a) => <Input {...a} type="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
        <Field label="What they do now">{(a) => <Select id={a.id} value={status} onValueChange={(v) => setStatus(v as AlumniStatus)} options={STATUSES.map((s) => ({ value: s, label: s === 'Unknown' ? 'Not known' : s }))} />}</Field>
        <Field label="Organisation or institute">{(a) => <Input {...a} maxLength={150} value={org} onChange={(e) => setOrg(e.target.value)} />}</Field>
        <Field label="Designation or course">{(a) => <Input {...a} maxLength={150} value={role} onChange={(e) => setRole(e.target.value)} />}</Field>
        <Field label="Location">{(a) => <Input {...a} maxLength={150} value={place} onChange={(e) => setPlace(e.target.value)} />}</Field>
      </div>
      <datalist id="alumni-programs">{programs.map((p) => <option key={p} value={p} />)}</datalist>
      <Field label="Notes">{(a) => <Textarea {...a} className={AREA} rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={ok} onCheckedChange={(v) => setOk(v === true)} />The institute may contact this alumnus</label>
    </FormDialog>
  );
}

function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  const stdId = scope.standardId;
  const [year, setYear] = React.useState('');
  const [picked, setPicked] = React.useState<number[]>([]);
  const [saving, setSaving] = React.useState(false);
  const q = useQuery({ queryKey: ['live', 'alumni-candidates', stdId], queryFn: () => fetchImportCandidates(Number(stdId)), enabled: !!stdId, staleTime: 0, retry: false });
  const students = q.data?.students ?? [];
  const open = students.filter((s) => !s.alumni_id);

  React.useEffect(() => {
    if (q.data) { setYear(String(q.data.default_year)); setPicked(q.data.students.filter((s) => !s.alumni_id).map((s) => s.id)); }
  }, [q.data]);

  const allOn = open.length > 0 && open.every((s) => picked.includes(s.id));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const y = Number(year);
    if (!picked.length) { toast.error('Not imported', 'Choose at least one student.'); return; }
    if (!Number.isInteger(y) || y < 1950 || y > thisYear + 1) { toast.error('Not imported', `Enter a passing year between 1950 and ${thisYear + 1}.`); return; }
    setSaving(true);
    try { const res = await importAlumni({ standard_id: Number(stdId), passing_year: y, student_ids: picked }); toast.success('Alumni added', res.message); onDone(); }
    catch (err) { toast.error('Not imported', (err as Error).message); } finally { setSaving(false); }
  };

  return (
    <FormDialog open title="Import from students" onClose={onClose} onSubmit={submit} saving={saving} size="lg">
      <p className="text-sm text-text-secondary">Choose the graduating semester. The students enrolled in it this academic year are listed; those already in the directory are skipped.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <AcademicScopeSelects value={scope} onChange={(next) => { setScope(next); setPicked([]); }} showDivision={false} allLabels={{ grade: 'All sections', standard: 'Choose a semester' }} required={{ standard: true }} />
        <Field label="Passing year" required>{(a) => <Input {...a} type="number" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />}</Field>
      </div>
      {stdId && (
        <div className="max-h-72 overflow-auto rounded-control border border-border">
          {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : students.length === 0 ? (
            <EmptyState title="No students" description="No student is enrolled in this class this academic year." />
          ) : (
            <table className={`${TABLE} min-w-[32rem]`}>
              <thead className={HEAD}><tr>
                <th className={`${TH} w-10`}><Checkbox aria-label="Select all students" checked={allOn ? true : picked.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v === true ? open.map((s) => s.id) : [])} /></th>
                <th className={TH}>Student</th><th className={TH}>Contact</th><th className={TH}>Directory</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-background/60">
                    <td className={TD}><Checkbox aria-label={`Select ${s.name}`} disabled={!!s.alumni_id} checked={!!s.alumni_id || picked.includes(s.id)} onCheckedChange={(v) => setPicked((p) => (v === true ? [...p, s.id] : p.filter((x) => x !== s.id)))} /></td>
                    <td className={TD}><span className="font-medium text-navy">{s.name}</span><span className="block text-support text-text-secondary">{[s.enrollment_no, s.division].filter(Boolean).join(' · ')}</span></td>
                    <td className={TD}>{s.email && <span className="block break-all">{s.email}</span>}{s.phone && <span className="block text-support text-text-secondary">{s.phone}</span>}{!s.email && !s.phone && '-'}</td>
                    <td className={TD}>{s.alumni_id ? <Badge variant="success"><UserCheck className="size-3" aria-hidden />Already added</Badge> : <Badge variant="neutral"><Mail className="size-3" aria-hidden />Not added</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {stdId && students.length > 0 && <p className="text-support text-text-secondary">{fmtInt(picked.length)} of {fmtInt(open.length)} students chosen.</p>}
    </FormDialog>
  );
}
