'use client';
import * as React from 'react';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CircleDashed, Eye, FileUp, Printer, Search, Send, Trash2, Upload, XCircle } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { THEAD, th, Loading } from '@/features/hrms/shared';
import { useLive } from '@/hooks/use-live';
import { fmtDate, fmtInt } from '@/lib/mock/gen';
import {
  deleteAnswerSheet, fetchAnswerSheetFile, fetchAnswerSheets, fetchBarcodes, fetchCertLookups, fetchCertStudents, issueCertificates, previewCertificates, uploadAnswerSheet,
  type BarcodeItem, type CertDoc, type CertStudent, type SheetStudent,
} from '@/services/exam-office';
import { toast } from '@/stores/toast-store';
import { ALL } from './common';
import { code128 } from './code128';
import { SCOPE_ALL, SCOPE_CHOOSE, useExamScope } from './common';
import { Result, useClassFilter } from './report-screens';

// ───────────────────────────── Answer sheet upload (menu 329) ─────────────────────────────

const MAX_BYTES = 4 * 1024 * 1024;
const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
  r.onerror = () => reject(new Error('The file could not be read'));
  r.readAsDataURL(file);
});

export function AnswerSheetScreen() {
  const qc = useQueryClient();
  const f = useClassFilter();
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  const [busy, setBusy] = React.useState<number | null>(null);
  const [removing, setRemoving] = React.useState<SheetStudent | null>(null);
  const [removeBusy, setRemoveBusy] = React.useState(false);
  const inputs = React.useRef<Record<number, HTMLInputElement | null>>({});
  React.useEffect(() => { setApplied(null); }, [f.term, f.std, f.div]);

  const q = useQuery({ queryKey: ['live', 'exam-answer-sheets', applied], queryFn: () => fetchAnswerSheets(applied!), enabled: !!applied, staleTime: 0 });
  const rows = q.data ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'exam-answer-sheets'] });

  const upload = async (s: SheetStudent, file: File | undefined) => {
    if (!file || !applied) return;
    if (file.size > MAX_BYTES) { toast.error('File too large', 'Choose a PDF, JPG or PNG up to 4 MB.'); return; }
    setBusy(s.id);
    try {
      const res = await uploadAnswerSheet({ standard_id: Number(applied.standard_id), term_id: Number(applied.term_id), student_id: s.id, file_name: file.name, content: await readBase64(file) });
      toast.success('File uploaded', `${s.name}: ${res.message}`);
      await refresh();
    } catch (err) { toast.error('Not uploaded', (err as Error).message); } finally { setBusy(null); const el = inputs.current[s.id]; if (el) el.value = ''; }
  };

  const view = async (s: SheetStudent) => {
    if (!s.file) return;
    setBusy(s.id);
    try {
      const d = await fetchAnswerSheetFile(s.file.id);
      const bytes = Uint8Array.from(atob(d.content), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: d.mime }));
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) { toast.error('Cannot open the file', (err as Error).message); } finally { setBusy(null); }
  };

  const remove = async () => {
    if (!removing?.file) return;
    setRemoveBusy(true);
    try { toast.success('File removed', (await deleteAnswerSheet(removing.file.id)).message); await refresh(); } catch (err) { toast.error('Not removed', (err as Error).message); } finally { setRemoveBusy(false); setRemoving(null); }
  };

  const withFile = rows.filter((r) => r.file).length;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Attach each student&apos;s scanned answer sheet or result file for a term (PDF, JPG or PNG, up to 4 MB). Uploading again replaces the earlier file.</p>
      {f.error ? <Card><ErrorState description={(f.error as Error).message} onRetry={() => f.refetch()} /></Card> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{f.picker}</div>
          <div><Button type="button" disabled={!f.term || !f.std} onClick={() => setApplied({ term_id: f.term, standard_id: f.std, division_id: f.divParam })}><Search className="size-3.5" />Show students</Button></div>
        </>
      )}
      {!applied ? <Card><EmptyState title="Choose the semester" description="Pick the term, semester and division, then show the students." /></Card> : (
        <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="No students" emptyText="No enrolled students in this semester and division for this academic year.">
          <div className="border-b border-border px-4 py-3 text-sm text-text-secondary">{fmtInt(rows.length)} students · {fmtInt(withFile)} with a file</div>
          <div className="max-h-[65vh] overflow-auto">
            <table className="w-full text-left text-sm tabular">
              <thead className={`${THEAD} sticky top-0`}><tr><th className={th}>Enrolment no.</th><th className={th}>Student</th><th className={th}>Div</th><th className={th}>File</th><th className={`${th} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((s) => (
                  <tr key={s.id} className="hover:bg-background/60">
                    <td className="px-4 py-2 text-text-secondary">{s.enrollment_no ?? '-'}</td>
                    <td className="px-4 py-2 font-medium text-navy">{s.name}</td>
                    <td className="px-4 py-2">{s.division ?? '-'}</td>
                    <td className="px-4 py-2">{s.file ? <span className="inline-flex items-center gap-2"><StatusBadge status="Completed" /><span className="text-support text-text-secondary">{s.file.type.toUpperCase()}{s.file.uploaded_at ? ` · ${fmtDate(s.file.uploaded_at)}` : ''}</span></span> : <StatusBadge status="Pending" />}</td>
                    <td className="px-4 py-2 text-right">
                      <div className="inline-flex gap-1">
                        <input ref={(el) => { inputs.current[s.id] = el; }} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" aria-label={`File for ${s.name}`} onChange={(e) => upload(s, e.target.files?.[0])} />
                        {s.file && <Button size="sm" variant="ghost" aria-label={`View file of ${s.name}`} disabled={busy === s.id} onClick={() => view(s)}><Eye className="size-3.5" />View</Button>}
                        <Button size="sm" variant="outline" loading={busy === s.id} onClick={() => inputs.current[s.id]?.click()}>{s.file ? <Upload className="size-3.5" /> : <FileUp className="size-3.5" />}{s.file ? 'Replace' : 'Upload'}</Button>
                        {s.file && <Button size="sm" variant="ghost" aria-label={`Remove file of ${s.name}`} onClick={() => setRemoving(s)}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Result>
      )}
      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent title="Remove this file?" size="sm">
          <p className="text-sm text-text-secondary">The file of {removing?.name} will be deleted. You can upload another one afterwards.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button type="button" variant="destructive" loading={removeBusy} onClick={remove}>Remove</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ───────────────────────────── Barcodes (menu 447) ─────────────────────────────

function Barcode({ value }: { value: string }) {
  const c = code128(value);
  if (!c) return <p className="text-support text-danger-fg">Cannot encode this code</p>;
  const quiet = 10;
  return (
    <svg role="img" aria-label={`Barcode ${value}`} viewBox={`0 0 ${c.width + quiet * 2} 50`} preserveAspectRatio="none" className="h-12 w-full" shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff" />
      {c.bars.map((b, i) => <rect key={i} x={b.x + quiet} y={0} width={b.w} height={50} fill="#000" />)}
    </svg>
  );
}

export function BarcodeScreen() {
  const { ready } = useLive();
  const f = useClassFilter();
  const [kind, setKind] = React.useState<'member' | 'book'>('member');
  const [search, setSearch] = React.useState('');
  const [applied, setApplied] = React.useState<Record<string, string> | null>(null);
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  React.useEffect(() => { setApplied(null); setPicked(new Set()); }, [kind, f.std, f.div]);

  const q = useQuery({ queryKey: ['live', 'exam-barcodes', applied], queryFn: () => fetchBarcodes(applied!), enabled: !!applied && ready, staleTime: 0 });
  const rows = q.data ?? [];
  const chosen = rows.filter((r) => picked.has(r.id));
  const allOn = rows.length > 0 && chosen.length === rows.length;
  const toggle = (id: number) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const show = () => { setPicked(new Set()); setApplied({ print_type: kind, search, ...(kind === 'member' ? { standard_id: f.std, division_id: f.divParam } : {}) }); };

  return (
    <div className="space-y-4">
      <p className="no-print text-sm text-text-secondary">Print Code 128 barcode labels for student ID cards or library books. Tick the ones you need, then print.</p>
      <div className="no-print space-y-3">
        <Tabs value={kind} onValueChange={(v) => setKind(v as 'member' | 'book')}><TabsList><TabsTrigger value="member">Students</TabsTrigger><TabsTrigger value="book">Library books</TabsTrigger></TabsList></Tabs>
      </div>
      <BarcodeFilters kind={kind} f={f} search={search} setSearch={setSearch} onShow={show} />
      {!applied ? <Card className="no-print"><EmptyState title="Choose what to print" description={kind === 'member' ? 'Pick a class (optional), then show the students.' : 'Search by item code or title, or show every item.'} /></Card> : (
        <Result loading={q.isLoading} error={q.error as Error | null} onRetry={() => q.refetch()} empty={rows.length === 0} emptyTitle="Nothing found" emptyText={kind === 'member' ? 'No students match. Students need an enrolment number to get a barcode.' : 'No library items match.'}>
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={allOn ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={(v) => setPicked(v ? new Set(rows.map((r) => r.id)) : new Set())} aria-label="Select all" />{fmtInt(chosen.length)} of {fmtInt(rows.length)} selected</label>
            <Button size="sm" disabled={chosen.length === 0} onClick={() => window.print()}><Printer className="size-3.5" />Print {chosen.length || ''} {chosen.length === 1 ? 'barcode' : 'barcodes'}</Button>
          </div>
          <div className="no-print max-h-[40vh] overflow-auto">
            <table className="w-full text-left text-sm tabular">
              <thead className={`${THEAD} sticky top-0`}><tr><th className={`${th} w-10`} /><th className={th}>Code</th><th className={th}>{kind === 'member' ? 'Student' : 'Book'}</th><th className={th}>{kind === 'member' ? 'Class' : 'Classification'}</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r, i) => (
                  <tr key={`${r.id}-${i}`} className="hover:bg-background/60">
                    <td className="px-4 py-2"><Checkbox checked={picked.has(r.id)} onCheckedChange={() => toggle(r.id)} aria-label={`Select ${r.title}`} /></td>
                    <td className="px-4 py-2 font-medium text-navy">{r.code}</td><td className="px-4 py-2">{r.title}</td><td className="px-4 py-2 text-text-secondary">{r.subtitle ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {chosen.length > 0 && <Labels items={chosen} />}
        </Result>
      )}
    </div>
  );
}

function BarcodeFilters({ kind, f, search, setSearch, onShow }: { kind: 'member' | 'book'; f: ReturnType<typeof useClassFilter>; search: string; setSearch: (v: string) => void; onShow: () => void }) {
  return (
    <form className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => { e.preventDefault(); onShow(); }}>
      {kind === 'member' && <>
        <AcademicScopeSelects value={f.scope} onChange={f.setScope} allLabels={SCOPE_ALL} />
      </>}
      <Field label={kind === 'member' ? 'Search' : 'Item code or title'} helper={kind === 'member' ? 'Name or enrolment number' : undefined}>{(a) => <Input {...a} value={search} onChange={(e) => setSearch(e.target.value)} />}</Field>
      <div className="flex items-end"><Button type="submit"><Search className="size-3.5" />Show</Button></div>
    </form>
  );
}

/** The labels that print: three across, each with a barcode, its code and a caption. */
function Labels({ items }: { items: BarcodeItem[] }) {
  return (
    <div className="border-t border-border p-4">
      <p className="no-print mb-3 text-support font-semibold text-text-secondary">Print preview</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((it, i) => (
          <div key={`${it.id}-${i}`} className="theme-paper break-inside-avoid rounded-control border border-border bg-white p-2 text-center text-black">
            <Barcode value={it.code} />
            <p className="mt-1 text-sm font-semibold tracking-wide">{it.code}</p>
            <p className="truncate text-support">{it.title}{it.subtitle ? ` · ${it.subtitle}` : ''}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────────── Certificates and hall tickets (menus 84, 444) ─────────────────────────────

const PRINT_CSS = '<style>body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#000}.cert-page{padding:12px 2%}@media print{.cert-page{page-break-after:always}.cert-page:last-child{page-break-after:auto}}</style>';
const docHtml = (docs: CertDoc[]) => `<!doctype html><html><head><meta charset="utf-8">${PRINT_CSS}</head><body>${docs.map((d) => `<div class="cert-page">${d.html}</div>`).join('')}</body></html>`;

function FormStatusBadge({ status }: { status: CertStudent['form_status'] }) {
  if (status === 'Approved') return <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden />Approved</Badge>;
  if (status === 'Rejected') return <Badge variant="danger"><XCircle className="size-3" aria-hidden />Rejected</Badge>;
  if (status === 'Submitted') return <Badge variant="info"><Send className="size-3" aria-hidden />Waiting for approval</Badge>;
  return <Badge variant="neutral"><CircleDashed className="size-3" aria-hidden />No form</Badge>;
}

export function CertificateScreen() {
  const { ready, term_id } = useLive();
  const lk = useQuery({ queryKey: ['live', 'cert-lookups'], queryFn: fetchCertLookups, enabled: ready });
  const [tpl, setTpl] = React.useState('');
  const [exam, setExam] = React.useState('');
  const pick = useExamScope();
  const div = pick.scope.divisionId || ALL;
  const [search, setSearch] = React.useState('');
  const [reason, setReason] = React.useState('');
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [docs, setDocs] = React.useState<CertDoc[] | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [busy, setBusy] = React.useState<'preview' | 'issue' | null>(null);
  const frame = React.useRef<HTMLIFrameElement>(null);
  const printWhenLoaded = React.useRef(false);

  const std = pick.scope.standardId;
  const hall = !!lk.data?.templates.find((t) => String(t.id) === tpl)?.hall_ticket;
  const exams = (lk.data?.exams ?? []).filter((e) => String(e.standard_id) === std && (!term_id || e.term_id === Number(term_id)));
  React.useEffect(() => { if (exam && !exams.some((e) => String(e.id) === exam)) setExam(''); }, [exams, exam]);
  const examId = hall && exam ? exam : '';
  const students = useQuery({ queryKey: ['live', 'cert-students', std, div, search, examId], queryFn: () => fetchCertStudents({ standard_id: std, division_id: div === ALL ? '' : div, search, exam_id: examId || undefined }), enabled: !!std, staleTime: 0 });
  const list = students.data ?? [];
  React.useEffect(() => { setPicked(new Set()); setDocs(null); }, [std, div, tpl, exam]);
  // a hall ticket can be issued only for an approved exam form
  const eligible = (s: CertStudent) => !hall || s.form_status === 'Approved';
  const pool = list.filter(eligible);
  const chosen = pool.filter((s) => picked.has(s.id));
  const allOn = pool.length > 0 && chosen.length === pool.length;
  const toggle = (id: number) => { setDocs(null); setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }); };
  const body = () => ({ template_id: Number(tpl), student_ids: chosen.map((s) => s.id), reason: reason.trim() || undefined, exam_id: hall ? Number(exam) : undefined });
  const ready2 = !!tpl && chosen.length > 0 && (!hall || !!exam);

  const preview = async () => {
    setBusy('preview');
    try { setDocs(await previewCertificates(body())); setSaved(false); } catch (err) { toast.error('Cannot prepare', (err as Error).message); } finally { setBusy(null); }
  };
  const issue = async () => {
    setBusy('issue');
    try {
      const res = await issueCertificates(body());
      printWhenLoaded.current = true;
      setDocs(res.data); setSaved(true);
      toast.success('Issued', res.message);
    } catch (err) { toast.error('Not issued', (err as Error).message); } finally { setBusy(null); }
  };
  const print = () => frame.current?.contentWindow?.print();

  return (
    <div className="space-y-4">
      <p className="no-print text-sm text-text-secondary">Fill a saved template (certificate, hall ticket, fee statement) with each student&apos;s details. Preview first; issuing saves a numbered copy in the certificate history and opens the print dialog. A hall ticket needs an exam, and only students whose exam form is approved can get one.</p>
      {lk.error ? <Card><ErrorState description={(lk.error as Error).message} onRetry={() => lk.refetch()} /></Card> : (
        <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Template" required>{(a) => <Select {...a} value={tpl || undefined} placeholder="Choose" onValueChange={setTpl} options={(lk.data?.templates ?? []).map((t) => ({ value: String(t.id), label: t.ready ? t.title : `${t.title} (empty)` }))} />}</Field>
          <AcademicScopeSelects value={pick.scope} onChange={pick.setScope} required={{ standard: true }} allLabels={SCOPE_CHOOSE} />
          {hall && <Field label="Exam" required helper="Only students with an approved exam form get a hall ticket">{(a) => <Select {...a} value={exam || undefined} disabled={!std} placeholder={!std ? 'Choose a semester first' : exams.length ? 'Choose' : 'No exam for this semester'} onValueChange={setExam} options={exams.map((e) => ({ value: String(e.id), label: e.title }))} />}</Field>}
          <Field label="Search student">{(a) => <Input {...a} value={search} disabled={!std} onChange={(e) => setSearch(e.target.value)} />}</Field>
          {!hall && <Field label="Reason" helper="Shown on certificates that ask for it" className="sm:col-span-2">{(a) => <Input {...a} value={reason} maxLength={200} onChange={(e) => { setReason(e.target.value); setDocs(null); }} />}</Field>}
        </div>
      )}

      {!std ? <Card className="no-print"><EmptyState title="Choose a class" description="Pick the template and class to list the students." /></Card> : (
        <Result loading={students.isLoading} error={students.error as Error | null} onRetry={() => students.refetch()} empty={list.length === 0} emptyTitle="No students" emptyText="No enrolled students match this class, division and search.">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={allOn ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={(v) => { setDocs(null); setPicked(v ? new Set(pool.slice(0, 60).map((r) => r.id)) : new Set()); }} aria-label="Select all" disabled={pool.length === 0} />{fmtInt(chosen.length)} of {fmtInt(pool.length)}{hall ? ' with an approved form' : ''} selected (up to 60 at a time)</label>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={!ready2} loading={busy === 'preview'} onClick={preview}><Eye className="size-3.5" />Preview</Button>
              <Button size="sm" disabled={!ready2} loading={busy === 'issue'} onClick={issue}><Printer className="size-3.5" />Issue and print</Button>
            </div>
          </div>
          <div className="no-print max-h-[36vh] overflow-auto">
            <table className="w-full text-left text-sm tabular">
              <thead className={`${THEAD} sticky top-0`}><tr><th className={`${th} w-10`} /><th className={th}>Enrolment no.</th><th className={th}>Student</th><th className={th}>Div</th>{hall && <th className={th}>Exam form</th>}</tr></thead>
              <tbody className="divide-y divide-border">
                {list.map((s) => (
                  <tr key={s.id} className="hover:bg-background/60">
                    <td className="px-4 py-2"><Checkbox checked={picked.has(s.id)} disabled={!eligible(s)} onCheckedChange={() => toggle(s.id)} aria-label={`Select ${s.name}`} /></td>
                    <td className="px-4 py-2 text-text-secondary">{s.enrollment_no ?? '-'}</td><td className="px-4 py-2 font-medium text-navy">{s.name}</td><td className="px-4 py-2">{s.division ?? '-'}</td>
                    {hall && <td className="px-4 py-2"><FormStatusBadge status={s.form_status} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Result>
      )}

      {busy === 'preview' || busy === 'issue' ? <Card><Loading /></Card> : docs && (
        <Card className="overflow-hidden">
          <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <span className="text-sm text-text-secondary">{docs.length} {docs.length === 1 ? 'certificate' : 'certificates'} · numbers {docs[0].certificate_no}{docs.length > 1 ? `–${docs[docs.length - 1].certificate_no}` : ''}</span>
            {saved ? <div className="flex items-center gap-2"><StatusBadge status="Issued" /><Button size="sm" variant="outline" onClick={print}><Printer className="size-3.5" />Print again</Button></div> : <Alert variant="info" title="Preview only">Not saved yet. Use Issue and print to save and print.</Alert>}
          </div>
          <iframe
            ref={frame} title="Certificate preview" srcDoc={docHtml(docs)} sandbox="allow-same-origin allow-modals" className="block h-[70vh] w-full bg-white"
            onLoad={() => { if (printWhenLoaded.current) { printWhenLoaded.current = false; setTimeout(print, 400); } }}
          />
        </Card>
      )}
    </div>
  );
}
