'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, RotateCcw, Save, Search, Users, XCircle } from 'lucide-react';
import { MetricCard } from '@/components/cards/cards';
import {
  AcademicScopeSelects,
  EMPTY_ACADEMIC_SCOPE,
  type AcademicScopeValue,
} from '@/components/filters/academic-scope-selects';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LazySection } from '@/components/ui/lazy-section';
import { DatePicker } from '@/components/ui/pickers';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { subjectsForScope, useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import {
  fetchAttendanceBatches,
  fetchAttendanceLectures,
  fetchAttendanceRegister,
  fetchAttendanceRoster,
  saveAttendance,
  type AttendanceCode,
  type AttendanceKind,
  type AttendanceSlot,
} from '@/services/attendance';
import { toast } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

const CODE_OPTIONS: { v: AttendanceCode; label: string; Icon: typeof CheckCircle2; activeCls: string }[] = [
  { v: 'P', label: 'Present', Icon: CheckCircle2, activeCls: 'border-success/40 bg-success/10 text-success-fg' },
  { v: 'A', label: 'Absent', Icon: XCircle, activeCls: 'border-danger/40 bg-danger/10 text-danger-fg' },
];

interface AppliedRegisterQuery {
  standardId: number;
  divisionId: number;
  month: string;
  subjectId?: number;
  batchId?: number;
  lectureType?: string;
  teacherId?: number;
  seq: number;
}

interface LoadedSlot {
  standardId: number;
  divisionId: number;
  date: string;
  kind: AttendanceKind;
  slot: AttendanceSlot;
  batchId?: number;
  seq: number;
}

const slotKey = (s: AttendanceSlot) => `${s.subject_id}|${s.period_id}|${s.lecture_no ?? ''}`;

export function LiveAttendanceMark() {
  const qc = useQueryClient();
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [kind, setKind] = React.useState<AttendanceKind>('Regular');
  const [chosen, setChosen] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [applied, setApplied] = React.useState<LoadedSlot | null>(null);
  const [search, setSearch] = React.useState('');
  const [marks, setMarks] = React.useState<Record<number, AttendanceCode>>({});
  const [saving, setSaving] = React.useState(false);

  const stdId = Number(scope.standardId) || 0;
  const divId = Number(scope.divisionId) || 0;

  const scopeKey = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prevScopeKey = React.useRef(scopeKey);
  React.useEffect(() => {
    if (prevScopeKey.current !== scopeKey) {
      prevScopeKey.current = scopeKey;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
      setMarks({});
      setChosen('');
    }
  }, [scopeKey]);

  // the lectures the user can take attendance for on that day come from the timetable
  const lecturesQ = useQuery({
    queryKey: ['live', 'attendance-lectures', institute_id, syear, stdId, divId, date, kind],
    queryFn: () => fetchAttendanceLectures({ standard_id: stdId, division_id: divId, date, attendance_type: kind }),
    enabled: ready && stdId > 0 && divId > 0 && !!date,
    staleTime: 30_000,
  });
  const slots = lecturesQ.data?.slots ?? [];
  const slot = slots.find((s) => slotKey(s) === chosen) ?? null;
  const needsBatch = !!slot && kind === 'Regular' && (slot.type === 'Lab' || slot.type === 'Tutorial');

  const batchesQ = useQuery({
    queryKey: ['live', 'attendance-batches', institute_id, syear, stdId, divId, date, slot?.subject_id ?? '', slot?.period_id ?? ''],
    queryFn: () =>
      fetchAttendanceBatches({ standard_id: stdId, division_id: divId, date, subject_id: slot!.subject_id, period_id: slot!.period_id }),
    enabled: ready && needsBatch,
    staleTime: 30_000,
  });
  const batches = batchesQ.data ?? [];

  // reset the dependent choices when the filters above them change
  React.useEffect(() => {
    setChosen('');
    setBatchId('');
    setApplied(null);
    setMarks({});
  }, [stdId, divId, date, kind, institute_id, syear]);
  React.useEffect(() => {
    setBatchId('');
  }, [chosen]);

  const canLoad = !!slot && !lecturesQ.data?.blocked && (!needsBatch || batches.length === 0 || !!batchId);

  const handleLoad = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slot) {
      toast.error('Selection required', 'Please select Semester, Division, Date and the lecture.');
      return;
    }
    if (needsBatch && batches.length > 0 && !batchId) {
      toast.error('Batch required', 'Select the batch for this lab or tutorial.');
      return;
    }
    setApplied((prev) => ({
      standardId: stdId,
      divisionId: divId,
      date,
      kind,
      slot,
      batchId: Number(batchId) || undefined,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const resetFilters = () => {
    setScope(EMPTY_ACADEMIC_SCOPE);
    setKind('Regular');
    setChosen('');
    setBatchId('');
    setSearch('');
    setApplied(null);
    setMarks({});
  };

  const slotQuery = (a: LoadedSlot) => ({
    standard_id: a.standardId,
    division_id: a.divisionId,
    date: a.date,
    attendance_type: a.kind,
    subject_id: a.slot.subject_id,
    period_id: a.slot.period_id,
    batch_id: a.batchId,
  });

  const rosterQ = useQuery({
    queryKey: ['live', 'attendance-roster', institute_id, syear, applied?.standardId ?? 0, applied?.divisionId ?? 0, applied?.date ?? '', applied?.kind ?? '', applied?.slot.subject_id ?? '', applied?.slot.period_id ?? '', applied?.batchId ?? 0, applied?.seq ?? 0],
    queryFn: () => fetchAttendanceRoster(slotQuery(applied!)),
    enabled: ready && applied !== null,
    staleTime: 30_000,
  });

  const students = applied ? (rosterQ.data?.students ?? []) : [];

  React.useEffect(() => {
    if (!rosterQ.data || !applied) return;
    const existing = rosterQ.data.attendance ?? {};
    const next: Record<number, AttendanceCode> = {};
    for (const s of rosterQ.data.students) {
      next[s.id] = existing[s.id] ?? 'P';
    }
    setMarks(next);
  }, [rosterQ.data, applied]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.enrollment_no ?? '').toLowerCase().includes(q) ||
        s.roll_no.toLowerCase().includes(q),
    );
  }, [students, search]);

  const present = students.filter((s) => marks[s.id] === 'P').length;
  const absent = students.filter((s) => marks[s.id] === 'A').length;
  const pct = students.length ? Math.round((present / students.length) * 100) : 0;

  const markAll = (code: AttendanceCode) => {
    const next: Record<number, AttendanceCode> = {};
    for (const s of students) next[s.id] = code;
    setMarks(next);
  };

  const handleSave = async () => {
    if (!applied || students.length === 0) return;
    setSaving(true);
    try {
      const res = await saveAttendance({
        ...slotQuery(applied),
        marks: students.map((s) => ({ student_id: s.id, code: marks[s.id] ?? 'P' })),
      });
      toast.success('Attendance saved', res.message);
      qc.invalidateQueries({ queryKey: ['live', 'attendance-roster'] });
      qc.invalidateQueries({ queryKey: ['live', 'attendance-register'] });
    } catch (err) {
      toast.error('Failed to save attendance', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const kindOptions = [
    { value: 'Regular', label: 'Regular' },
    ...(lecturesQ.data?.show_extra || kind === 'Extra' ? [{ value: 'Extra', label: 'Extra lecture' }] : []),
    ...(lecturesQ.data?.show_proxy || kind === 'Proxy' ? [{ value: 'Proxy', label: 'Proxy lecture' }] : []),
  ];
  const blocked = lecturesQ.data?.blocked ?? null;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={handleLoad} className="flex flex-wrap items-end gap-3">
          <div className="grid min-w-[16.25rem] flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
            <Field label="Date">
              {(a) => <DatePicker id={a.id} value={date} onValueChange={setDate} />}
            </Field>
            {kindOptions.length > 1 && (
              <Field label="Attendance type">
                {(a) => <Select id={a.id} value={kind} onValueChange={(v) => setKind(v as AttendanceKind)} options={kindOptions} />}
              </Field>
            )}
            <Field label="Lecture">
              {(a) => (
                <Select
                  id={a.id}
                  value={chosen}
                  onValueChange={setChosen}
                  placeholder={stdId && divId ? (lecturesQ.isLoading ? 'Loading…' : 'Select lecture') : 'Select semester and division'}
                  options={slots.map((s) => ({ value: slotKey(s), label: s.type === 'Lecture' ? s.label : `${s.label} (${s.type})` }))}
                  disabled={slots.length === 0}
                />
              )}
            </Field>
            {needsBatch && batches.length > 0 && (
              <Field label="Batch">
                {(a) => (
                  <Select
                    id={a.id}
                    value={batchId}
                    onValueChange={setBatchId}
                    placeholder="Select batch"
                    options={batches.map((b) => ({ value: String(b.id), label: b.title }))}
                  />
                )}
              </Field>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
            <Button type="submit" size="sm" disabled={!canLoad}>
              <Search className="size-3.5" />
              Load students
            </Button>
          </div>
        </form>
      </Card>

      {blocked && (
        <Alert variant="warning" title={blocked === 'Sunday' ? 'Sunday' : 'Holiday'}>
          {blocked === 'Sunday' ? `${date} falls on a Sunday` : `${date} is a holiday (${blocked})`}, so attendance cannot be taken for this class.
        </Alert>
      )}
      {!blocked && stdId > 0 && divId > 0 && lecturesQ.data && slots.length === 0 && (
        <Alert variant="info" title="No lectures found">
          {kind === 'Regular'
            ? 'There is no lecture in your timetable for this class on this date.'
            : `You have no ${kind.toLowerCase()} lecture assigned for this class on this date.`}
        </Alert>
      )}

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Semester, Division, Date and the lecture, then click <strong>Load students</strong>.
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <MetricCard label="Students" value={String(students.length)} hint={rosterQ.data?.already_marked ? 'Already marked' : 'Ready to mark'} />
            <MetricCard label="Present" value={String(present)} hint={`${pct}% attendance`} />
            <MetricCard label="Absent" value={String(absent)} />
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div className="relative min-w-[13.75rem] max-w-sm flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-text-muted" aria-hidden />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter loaded students..."
                  className="pl-8"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-support text-text-secondary">{applied.slot.label}</span>
                {rosterQ.data?.already_marked && <Badge variant="success">Saved for {applied.date}</Badge>}
                <Button type="button" size="sm" variant="outline" onClick={() => markAll('P')} disabled={students.length === 0}>
                  <RotateCcw className="size-3.5" />
                  Mark all present
                </Button>
              </div>
            </div>

            {rosterQ.isLoading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-text-secondary">
                <Users className="mx-auto mb-2 size-7 text-text-muted" />
                No active students found for this lecture.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {filtered.map((s) => {
                  const current = marks[s.id] ?? 'P';
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 hover:bg-background/60">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-8 shrink-0 text-center text-support font-semibold tabular text-text-secondary">{s.roll_no}</span>
                        <Avatar name={s.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{s.name}</p>
                          <p className="text-support tabular text-text-secondary">
                            {s.enrollment_no || `ID ${s.id}`}
                            {s.batch_title ? ` · ${s.batch_title}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {CODE_OPTIONS.map(({ v, label, Icon, activeCls }) => {
                          const active = current === v;
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setMarks((prev) => ({ ...prev, [s.id]: v }))}
                              className={cn(
                                'inline-flex h-8 items-center gap-1.5 rounded-control border px-2.5 text-support font-medium transition-colors',
                                active ? activeCls : 'border-border bg-surface text-text-secondary hover:bg-background',
                              )}
                            >
                              <Icon className="size-3.5" aria-hidden />
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur">
              <div className="flex min-w-[13.75rem] flex-1 max-w-xs items-center gap-3">
                <Progress value={pct} label="Class attendance percentage" tone={pct < 75 ? 'danger' : 'success'} />
                <span className="tabular text-sm font-semibold text-navy">{pct}%</span>
              </div>
              <Button onClick={handleSave} loading={saving} disabled={students.length === 0 || rosterQ.isLoading}>
                <Save className="size-4" />
                Save attendance
              </Button>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

export function LiveAttendanceRegister() {
  const { ready, institute_id, syear, term_id } = useLive();
  const { data: lookups } = useAcademicLookups();

  const [scope, setScope] = React.useState<AcademicScopeValue>(EMPTY_ACADEMIC_SCOPE);
  const [month, setMonth] = React.useState(() => new Date().toISOString().slice(0, 7));
  const [subjectId, setSubjectId] = React.useState('');
  const [batchId, setBatchId] = React.useState('');
  const [lectureType, setLectureType] = React.useState('');
  const [teacherId, setTeacherId] = React.useState('');
  const [applied, setApplied] = React.useState<AppliedRegisterQuery | null>(null);

  const regScopeKey = `${institute_id}|${syear}|${term_id ?? ''}`;
  const prevRegScopeKey = React.useRef(regScopeKey);
  React.useEffect(() => {
    if (prevRegScopeKey.current !== regScopeKey) {
      prevRegScopeKey.current = regScopeKey;
      setScope(EMPTY_ACADEMIC_SCOPE);
      setApplied(null);
    }
  }, [regScopeKey]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const stdId = Number(scope.standardId) || 0;
    const divId = Number(scope.divisionId) || 0;
    if (!stdId || !divId || !month) {
      toast.error('Selection required', 'Please select Section, Semester, Division and Month.');
      return;
    }
    setApplied((prev) => ({
      standardId: stdId,
      divisionId: divId,
      month,
      subjectId: Number(subjectId) || undefined,
      batchId: Number(batchId) || undefined,
      lectureType: lectureType || undefined,
      teacherId: Number(teacherId) || undefined,
      seq: (prev?.seq ?? 0) + 1,
    }));
  };

  const regQ = useQuery({
    queryKey: [
      'live',
      'attendance-register',
      institute_id,
      syear,
      applied?.standardId ?? 0,
      applied?.divisionId ?? 0,
      applied?.month ?? '',
      applied?.subjectId ?? 0,
      applied?.batchId ?? 0,
      applied?.lectureType ?? '',
      applied?.teacherId ?? 0,
      applied?.seq ?? 0,
    ],
    queryFn: () =>
      fetchAttendanceRegister({
        standard_id: applied!.standardId,
        division_id: applied!.divisionId,
        month: applied!.month,
        subject_id: applied!.subjectId,
        batch_id: applied!.batchId,
        lecture_type: applied!.lectureType,
        teacher_id: applied!.teacherId,
      }),
    enabled: ready && applied !== null && applied.standardId > 0 && applied.divisionId > 0 && !!applied.month,
    staleTime: 30_000,
  });

  const d = regQ.data;
  const rows = applied ? (d?.rows ?? []) : [];
  const dates = applied ? (d?.dates ?? []) : [];
  const subjects = React.useMemo(
    () => subjectsForScope(lookups?.subjects ?? [], lookups?.standards ?? [], scope.gradeId, scope.standardId),
    [lookups, scope.gradeId, scope.standardId],
  );

  React.useEffect(() => {
    if (subjectId && !subjects.some((s) => String(s.id) === subjectId)) {
      setSubjectId('');
    }
  }, [subjects, subjectId]);

  const batches = React.useMemo(() => {
    const sid = Number(scope.standardId);
    const did = Number(scope.divisionId);
    return (lookups?.batches ?? []).filter(
      (b) => (!sid || b.standard_id === sid) && (!did || b.division_id === did),
    );
  }, [lookups, scope.standardId, scope.divisionId]);

  React.useEffect(() => {
    if (batchId && !batches.some((b) => String(b.id) === batchId)) {
      setBatchId('');
    }
  }, [batches, batchId]);

  const teachers = lookups?.teachers ?? [];

  const exportCsv = () => {
    if (rows.length === 0 || !applied) return;
    const header = ['Roll No', 'Enrolment No', 'Student', ...dates, 'Present', 'Absent', 'Percentage'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          `"${r.roll_no}"`,
          `"${r.enrollment_no ?? ''}"`,
          `"${r.name.replace(/"/g, '""')}"`,
          ...dates.map((dt) => r.daily[dt] ?? ''),
          r.present,
          r.absent,
          `${r.percentage}%`,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-register-${applied.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Register exported', `${rows.length} student rows downloaded.`);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <form onSubmit={handleSearch} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AcademicScopeSelects value={scope} onChange={setScope} lookups={lookups} requireSemesterOption />
            <Field label="Type">
              {(a) => (
                <Select
                  id={a.id}
                  value={lectureType || '__all'}
                  onValueChange={(v) => setLectureType(v === '__all' ? '' : v)}
                  options={[
                    { value: '__all', label: 'All Types' },
                    { value: 'Lecture', label: 'Lecture' },
                    { value: 'Lab', label: 'Lab' },
                    { value: 'Tutorial', label: 'Tutorial' },
                  ]}
                />
              )}
            </Field>
            <Field label="Subject">
              {(a) => (
                <Select
                  id={a.id}
                  value={subjectId || '__all'}
                  onValueChange={(v) => setSubjectId(v === '__all' ? '' : v)}
                  options={[
                    { value: '__all', label: 'All / Daily' },
                    ...subjects.map((sub) => ({
                      value: String(sub.id),
                      label: sub.code ? `${sub.code} - ${sub.name}` : sub.name,
                    })),
                  ]}
                />
              )}
            </Field>
            <Field label="Professor (optional)">
              {(a) => (
                <Select
                  id={a.id}
                  value={teacherId || '__all'}
                  onValueChange={(v) => setTeacherId(v === '__all' ? '' : v)}
                  options={[
                    { value: '__all', label: 'All Professors' },
                    ...teachers.map((t) => ({ value: String(t.id), label: t.name })),
                  ]}
                />
              )}
            </Field>
            <Field label="Month">
              {(a) => <Input {...a} type="month" value={month} onChange={(e) => setMonth(e.target.value)} />}
            </Field>
            {batches.length > 0 && (
              <Field label="Batch (optional)">
                {(a) => (
                  <Select
                    id={a.id}
                    value={batchId || '__all'}
                    onValueChange={(v) => setBatchId(v === '__all' ? '' : v)}
                    options={[
                      { value: '__all', label: 'All Batches' },
                      ...batches.map((b) => ({ value: String(b.id), label: b.title })),
                    ]}
                  />
                )}
              </Field>
            )}
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
              <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
                <Download className="size-3.5" />
                Export CSV
              </Button>
              <Button type="submit" size="sm">
                <Search className="size-3.5" />
                Search
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {!applied ? (
        <Card className="p-8 text-center text-sm text-text-secondary">
          <Users className="mx-auto mb-2 size-7 text-text-muted" />
          Select Section, Semester, Division and Month, then click <strong>Search</strong> to view the register.
        </Card>
      ) : (
          <LazySection minHeight={260}>
            <Card className="overflow-hidden">
              {regQ.isLoading ? (
                <div className="space-y-2 p-4">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : rows.length === 0 ? (
                <div className="p-8 text-center text-sm text-text-secondary">
                  No students found for the selected semester and division.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max border-collapse text-support tabular">
                    <thead>
                      <tr className="border-b border-border bg-background text-left">
                        <th className="sticky left-0 z-10 bg-background px-3 py-2 font-semibold text-navy">Student</th>
                        {dates.map((dt) => (
                          <th key={dt} className="px-2 py-2 text-center font-medium text-text-secondary">
                            {dt.slice(8, 10)}
                          </th>
                        ))}
                        <th className="px-2.5 py-2 text-center font-semibold text-navy">P</th>
                        <th className="px-2.5 py-2 text-center font-semibold text-navy">A</th>
                        <th className="px-3 py-2 text-right font-semibold text-navy">%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((r) => (
                        <tr key={r.id} className="hover:bg-background/60">
                          <td className="sticky left-0 z-10 bg-surface px-3 py-2 font-medium text-foreground">
                            <span className="mr-2 text-text-muted">{r.roll_no}</span>
                            {r.name}
                          </td>
                          {dates.map((dt) => {
                            const c = r.daily[dt] ?? '';
                            return (
                              <td
                                key={dt}
                                className={cn(
                                  'px-2 py-2 text-center font-medium',
                                  c === 'P' && 'text-success-fg',
                                  c === 'A' && 'bg-danger/10 text-danger-fg',
                                )}
                              >
                                {c || '-'}
                              </td>
                            );
                          })}
                          <td className="px-2.5 py-2 text-center">{r.present}</td>
                          <td className="px-2.5 py-2 text-center">{r.absent}</td>
                          <td className={cn('px-3 py-2 text-right font-semibold', r.marked > 0 && r.percentage < 75 ? 'text-danger-fg' : 'text-success-fg')}>
                            {r.marked > 0 ? `${r.percentage}%` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </LazySection>
      )}
    </div>
  );
}
