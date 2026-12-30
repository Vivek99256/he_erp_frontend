'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Pencil, RotateCw, Upload } from 'lucide-react';
import { Badge, StatusBadge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormDialog } from '@/features/exam/common';
import { HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useLive } from '@/hooks/use-live';
import { useSession } from '@/hooks/use-session';
import { toSyear } from '@/lib/years';
import {
  collectSubjectCurricula, commitSyllabusRows, fetchSyllabusImport, fetchSyllabusImportOfDocument, uploadSubjectCurriculum, type CurriculumState, fetchSyllabusImports, type SyllabusImport, fetchSyllabusOptions, importSyllabusUrl, retrySyllabusImport, saveSemesterMap,
  saveSyllabusRow, uploadSyllabusHtml, uploadSyllabusPdf, type PdfLink, type RowStatus, type SyllabusImportDetail, type SyllabusOptions, type SyllabusRow, type UrlImportResult,
} from '@/services/syllabus-import';
import { toast } from '@/stores/toast-store';

const STATUS_LABEL = { queued: 'Queued', processing: 'Processing', ready: 'Ready', failed: 'Failed' } as const;
const STAGE_LABEL: Record<string, string> = { extracting: 'Reading pages', parsing: 'Finding subjects', ai: 'Checking unread parts', validating: 'Checking against Subject Master' };
const ROW_BADGE: Record<RowStatus, { label: string; variant: BadgeProps['variant'] }> = {
  valid: { label: 'Valid', variant: 'success' }, duplicate: { label: 'Duplicate', variant: 'warning' }, invalid: { label: 'Invalid', variant: 'danger' },
  skipped: { label: 'Skipped', variant: 'neutral' }, imported: { label: 'Imported', variant: 'info' },
};
const MARK_LABEL: Record<string, string> = { ese_theory: 'ESE', pa_theory: 'PA', ese_practical: 'Pr. ESE', pa_practical: 'Pr. PA', pbl: 'PBL', total: 'Total' };
const busy = (s?: string) => s === 'queued' || s === 'processing';
const CURRICULUM: Record<CurriculumState, { label: string; variant: BadgeProps['variant'] }> = {
  queued: { label: 'Queued', variant: 'neutral' }, fetching: { label: 'Downloading', variant: 'info' }, extracting: { label: 'Extracting', variant: 'info' },
  ready_for_review: { label: 'Ready for review', variant: 'success' }, stored: { label: 'Stored', variant: 'success' },
  failed: { label: 'Not collected', variant: 'danger' }, extract_failed: { label: 'Extraction failed', variant: 'danger' },
};
const collecting = (r: SyllabusRow) => ['queued', 'fetching', 'extracting'].includes(r.curriculum?.state ?? '');

/** Syllabus Import: read subjects from a university syllabus, review them, then add the chosen ones to Subject Master. */
export function SyllabusImportScreen() {
  const [open, setOpen] = React.useState<number | null>(null);
  const { ready, institute_id } = useLive();
  // the chosen import belongs to one institute
  React.useEffect(() => { setOpen(null); }, [institute_id]);
  const options = useQuery({ queryKey: ['live', 'syllabus-options', institute_id], queryFn: fetchSyllabusOptions, enabled: ready, retry: false });
  if (!ready || options.isLoading) return <Loading />;
  if (!options.data) return <ErrorState description={(options.error as Error)?.message} onRetry={() => options.refetch()} />;
  if (institute_id === 'all') return <Card><EmptyState title="Choose one institute" description="Syllabus import works on one institute at a time." /></Card>;
  return open === null
    ? <div className="space-y-4"><NewImport options={options.data} onOpen={setOpen} /><History onOpen={setOpen} /></div>
    : <Review id={open} options={options.data} onBack={() => setOpen(null)} />;
}

export function NewImport({ options, onOpen }: { options: SyllabusOptions; onOpen: (id: number) => void }) {
  const qc = useQueryClient();
  const { syear } = useLive();
  const { data: session } = useSession();
  const years = (session?.academicYears ?? []).map((y) => ({ value: String(toSyear(y)), label: String(y) }));
  const [v, setV] = React.useState({ university: '', programme: '', branch: '', semester: 'all', effective_year: '', syear });
  const [files, setFiles] = React.useState<File[]>([]);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [failures, setFailures] = React.useState<string[]>([]);
  const [sending, setSending] = React.useState('');
  const set = (k: keyof typeof v) => (value: string) => setV((s) => ({ ...s, [k]: value }));

  const [url, setUrl] = React.useState('');
  const [links, setLinks] = React.useState<PdfLink[]>([]);
  const [tab, setTab] = React.useState('pdf');
  const [refused, setRefused] = React.useState(false);
  const [pages, setPages] = React.useState<File[]>([]);
  const [pageUrl, setPageUrl] = React.useState('');
  const changeTab = (next: string) => { setTab(next); setFailures([]); setLinks([]); setErrors({}); };
  const targetErrors = () => {
    const bad: Record<string, string> = {};
    if (!v.university.trim()) bad.university = 'University is required.';
    if (!v.programme.trim()) bad.programme = 'Programme is required.';
    if (!/^20\d\d$/.test(v.effective_year)) bad.effective_year = 'Enter the year the syllabus takes effect, for example 2024.';
    return bad;
  };
  const target = (batch_uuid: string) => ({ ...v, university: v.university.trim(), programme: v.programme.trim(), branch: v.branch.trim(), batch_uuid });

  const fetchUrl = async (address: string) => {
    const bad = targetErrors();
    if (!address.trim()) bad.url = 'Paste the address of the syllabus page or PDF.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSending('Fetching');
    setFailures([]);
    setRefused(false);
    try {
      received(await importSyllabusUrl(address.trim(), target(crypto.randomUUID())));
    } catch (err) {
      setFailures([(err as Error).message]);
      setRefused(!!(err as { fields?: Record<string, string[]> }).fields?.reason?.includes('access_refused'));
    } finally { setSending(''); }
  };

  const received = (r: UrlImportResult) => {
    if (r.data.pdf_links) setLinks(r.data.pdf_links);
    else if (r.data.id) {
      qc.invalidateQueries({ queryKey: ['live', 'syllabus-imports'] });
      if (r.data.existing) toast.info('Already imported', r.message);
      onOpen(r.data.id);
    }
  };

  const sendPage = async () => {
    const bad = targetErrors();
    if (!pages.length) bad.page = 'Choose the saved web page.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSending('Uploading');
    setFailures([]);
    setLinks([]);
    try {
      received(await uploadSyllabusHtml(pages[0], target(crypto.randomUUID()), pageUrl.trim()));
    } catch (err) {
      setFailures([(err as Error).message]);
    } finally { setSending(''); }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad = targetErrors();
    if (!files.length) bad.file = 'Choose at least one PDF.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    const batch_uuid = crypto.randomUUID();
    const failed: File[] = [];
    const messages: string[] = [];
    const ids: number[] = [];
    for (const [i, file] of files.entries()) {
      setSending(`Uploading ${i + 1} of ${files.length}`);
      try {
        const r = await uploadSyllabusPdf(file, target(batch_uuid));
        ids.push(r.data.id);
        if (r.data.existing) toast.info(file.name, r.message);
      } catch (err) {
        failed.push(file);
        messages.push(`${file.name}: ${(err as Error).message}`);
      }
    }
    setSending('');
    setFiles(failed);
    setFailures(messages);
    qc.invalidateQueries({ queryKey: ['live', 'syllabus-imports'] });
    if (ids.length === 1 && !failed.length) onOpen(ids[0]);
    else if (ids.length) toast.success('Uploaded', `${ids.length} file(s) are being processed.`);
  };

  return (
    <Card className="p-4">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="University" required error={errors.university}>{(a) => <Input {...a} maxLength={191} value={v.university} onChange={(e) => set('university')(e.target.value)} />}</Field>
          <Field label="Programme / Degree" required error={errors.programme}>{(a) => <Input {...a} maxLength={191} value={v.programme} onChange={(e) => set('programme')(e.target.value)} />}</Field>
          <Field label="Branch / Department">{(a) => <Input {...a} maxLength={191} value={v.branch} onChange={(e) => set('branch')(e.target.value)} />}</Field>
          <Field label="Academic year">{(a) => <Select {...a} value={v.syear} onValueChange={set('syear')} options={years} />}</Field>
          <Field label="Semester">{(a) => <Select {...a} value={v.semester} onValueChange={set('semester')} options={[{ value: 'all', label: 'All semesters' }, ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }))]} />}</Field>
          <Field label="Syllabus effective year" required error={errors.effective_year}>{(a) => <Input {...a} inputMode="numeric" maxLength={4} value={v.effective_year} onChange={(e) => set('effective_year')(e.target.value)} />}</Field>
        </div>
        <Tabs value={tab} onValueChange={changeTab}>
          <TabsList aria-label="Syllabus source"><TabsTrigger value="pdf">Upload syllabus PDF</TabsTrigger><TabsTrigger value="url">Import from official URL</TabsTrigger><TabsTrigger value="html">Upload saved web page</TabsTrigger></TabsList>
          <TabsContent value="pdf" className="space-y-3">
            <FileUpload files={files} onFilesChange={(f) => { setFiles(f); setFailures([]); }} accept=".pdf" multiple maxSizeMB={options.max_upload_mb} disabled={!!sending} onError={(m) => toast.error('Not added', m)} />
            {errors.file && <p className="text-support text-danger-fg" role="alert">{errors.file}</p>}
            {failures.length > 0 && <ul className="space-y-1 text-support text-danger-fg" role="alert">{failures.map((m) => <li key={m}>{m}</li>)}</ul>}
            <Button type="submit" disabled={!!sending}><Upload className="size-3.5" />{sending || 'Upload and extract'}</Button>
          </TabsContent>
          <TabsContent value="url" className="space-y-3">
            <Field label="Official syllabus address" helper="A syllabus PDF, or a university page that shows the subjects or links to the PDFs." error={errors.url}>
              {(a) => <Input {...a} type="url" maxLength={500} placeholder="https://" value={url} onChange={(e) => { setUrl(e.target.value); setLinks([]); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (!sending) fetchUrl(url); } }} />}
            </Field>
            {failures.length > 0 && <ul className="space-y-1 text-support text-danger-fg" role="alert">{failures.map((m) => <li key={m}>{m}</li>)}</ul>}
            <Button type="button" disabled={!!sending} onClick={() => fetchUrl(url)}>{sending || 'Fetch and extract'}</Button>
            {refused && (
              <div className="space-y-2 rounded-md border border-border p-3" role="status">
                <p className="text-sm">Get the syllabus with your own browser, then use one of these:</p>
                <ul className="list-disc pl-5 text-support text-text-secondary">
                  <li>PDF: download the syllabus PDF from the site.</li>
                  <li>Web page: open the page, wait until the subjects show, press Ctrl+S and save it.</li>
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => changeTab('pdf')}>Upload the PDF</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => { setPageUrl(url.trim()); changeTab('html'); }}>Upload the saved web page</Button>
                </div>
              </div>
            )}
            <PdfLinks links={links} disabled={!!sending} onImport={fetchUrl} />
          </TabsContent>
          <TabsContent value="html" className="space-y-3">
            <p className="max-w-2xl text-sm text-text-secondary">Open the official page in your browser, show all the subjects, press Ctrl+S, and upload the saved .html file. Scripts in it are not run.</p>
            <FileUpload files={pages} onFilesChange={(f) => { setPages(f.slice(-1)); setFailures([]); setLinks([]); }} accept=".html,.htm" maxSizeMB={10} disabled={!!sending} onError={(m) => toast.error('Not added', m)} />
            {errors.page && <p className="text-support text-danger-fg" role="alert">{errors.page}</p>}
            <Field label="Page address (optional)" helper="Keeps the source and completes PDF links that were saved without the site name.">
              {(a) => <Input {...a} type="url" maxLength={500} placeholder="https://" value={pageUrl} onChange={(e) => setPageUrl(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />}
            </Field>
            {failures.length > 0 && <ul className="space-y-1 text-support text-danger-fg" role="alert">{failures.map((m) => <li key={m}>{m}</li>)}</ul>}
            <Button type="button" disabled={!!sending} onClick={sendPage}>{sending || 'Upload and extract'}</Button>
            <PdfLinks links={links} disabled={!!sending} onImport={fetchUrl} />
          </TabsContent>
        </Tabs>
      </form>
    </Card>
  );
}

/** PDFs a page links to. Only a full https address can be fetched by the server; the person can always open one. */
function PdfLinks({ links, disabled, onImport }: { links: PdfLink[]; disabled: boolean; onImport: (url: string) => void }) {
  if (!links.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm">The page links to {links.length} PDF{links.length > 1 ? 's' : ''}. Import one, or open it, download it and upload it.</p>
      <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-md border border-border">
        {links.map((l) => (
          <li key={l.url} className="flex items-center justify-between gap-3 p-2">
            <span className="min-w-0 text-sm">{l.label}<span className="block truncate text-support text-text-secondary">{l.url}</span></span>
            <span className="flex shrink-0 items-center gap-3">
              {/^https?:\/\//i.test(l.url) && <a className="text-support underline" href={l.url} target="_blank" rel="noopener noreferrer">Open</a>}
              {l.url.startsWith('https://') && <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => onImport(l.url)}>Import</Button>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function History({ onOpen }: { onOpen: (id: number) => void }) {
  const { ready, institute_id } = useLive();
  const list = useQuery({
    queryKey: ['live', 'syllabus-imports', institute_id], queryFn: fetchSyllabusImports, enabled: ready, staleTime: 0, retry: false,
    refetchInterval: (q) => (q.state.data?.some((i) => busy(i.status)) ? 4000 : false),
  });
  if (list.isLoading) return <Loading />;
  if (!list.data) return <ErrorState description={(list.error as Error)?.message} onRetry={() => list.refetch()} />;
  if (!list.data.length) return <Card><EmptyState title="No syllabus imports yet" description="Uploaded syllabi and their results appear here." /></Card>;
  return (
    <Card className="overflow-x-auto">
      <table className={`${TABLE} min-w-[48rem]`}>
        <thead className={HEAD}><tr><th className={TH}>Document</th><th className={TH}>Programme</th><th className={TH}>Effective</th><th className={TH}>Status</th><th className={TH}>Subjects</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
        <tbody className="divide-y divide-border">
          {list.data.map((i) => (
            <tr key={i.id} className="hover:bg-background/60">
              <td className={`${TD} font-medium`}>{i.file_name ?? i.source_url}</td>
              <td className={TD}>{i.programme}{i.branch ? `, ${i.branch}` : ''}</td>
              <td className={TD}>{i.effective_year}</td>
              <td className={TD}><StatusBadge status={STATUS_LABEL[i.status]} />{i.status === 'processing' && <span className="ml-2 text-support text-text-secondary">{i.progress}%</span>}</td>
              <td className={TD}>{i.status === 'ready' ? `${i.counts.total} found, ${i.counts.imported} imported` : '-'}</td>
              <td className={`${TD} text-right`}><Button size="sm" variant="outline" onClick={() => onOpen(i.id)}>Open</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Review({ id, options, onBack, backLabel = 'All imports', onOpenDocument }: { id: number; options: SyllabusOptions; onBack: () => void; backLabel?: string; onOpenDocument?: (documentId: number) => void }) {
  const qc = useQueryClient();
  const { ready } = useLive();
  const q = useQuery({
    queryKey: ['live', 'syllabus-import', id], queryFn: () => fetchSyllabusImport(id), enabled: ready, staleTime: 0, retry: false,
    refetchInterval: (s) => (busy(s.state.data?.status) ? 3000 : s.state.data?.rows.some(collecting) ? 5000 : false),
  });
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [editing, setEditing] = React.useState<SyllabusRow | null>(null);
  const [working, setWorking] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['live', 'syllabus-import', id] }); qc.invalidateQueries({ queryKey: ['live', 'syllabus-imports'] }); };
  const act = async (title: string, run: () => Promise<{ message: string }>) => {
    setWorking(true);
    try { toast.success(title, (await run()).message); refresh(); return true; }
    catch (err) { toast.error('Not done', (err as Error).message); return false; }
    finally { setWorking(false); }
  };
  if (q.isLoading) return <Loading />;
  if (!q.data) return <ErrorState description={(q.error as Error)?.message} onRetry={() => q.refetch()} />;
  const d = q.data;
  // A repeat inside the document has no existing subject to link to, so it cannot be picked.
  const selectable = d.rows.filter((r) => r.status === 'valid' || (r.status === 'duplicate' && r.subject_id !== null));
  const chosen = selectable.filter((r) => picked.has(r.id)).map((r) => r.id);
  const all = chosen.length > 0 && chosen.length === selectable.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" />{backLabel}</Button>
          <h2 className="mt-1 text-card-title text-navy">{d.file_name ?? d.source_url}</h2>
          <p className="text-support text-text-secondary">{d.university} · {d.programme}{d.branch ? ` · ${d.branch}` : ''} · {d.semester === 'all' ? 'All semesters' : `Semester ${d.semester}`} · Academic year {d.syear} · Syllabus effective {d.effective_year}</p>
        </div>
        <StatusBadge status={STATUS_LABEL[d.status]} />
      </div>

      {busy(d.status) && (
        <Card className="space-y-2 p-4" aria-live="polite">
          <p className="text-sm">{d.status === 'queued' ? 'Waiting for the background worker.' : `${STAGE_LABEL[d.stage ?? ''] ?? 'Processing'}${d.total_pages ? ` (${d.processed_pages} of ${d.total_pages} pages)` : ''}`}</p>
          <Progress value={d.progress} label="Extraction progress" />
          {d.stalled && <Button size="sm" variant="outline" disabled={working} onClick={() => act('Retry', () => retrySyllabusImport(id))}><RotateCw className="size-3.5" />No progress for a while. Retry</Button>}
        </Card>
      )}
      {d.status === 'failed' && (
        <Card className="space-y-2 p-4" role="alert">
          <p className="text-sm text-danger-fg">{d.error}</p>
          {d.retryable && <Button size="sm" disabled={working} onClick={() => act('Retry', () => retrySyllabusImport(id))}><RotateCw className="size-3.5" />Retry</Button>}
        </Card>
      )}

      {d.status === 'ready' && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {([['Total', d.counts.total], ['Valid', d.counts.valid], ['Duplicate', d.counts.duplicate], ['Invalid', d.counts.invalid], ['Skipped', d.counts.skipped], ['Imported', d.counts.imported]] as const).map(([label, n]) => (
              <Card key={label} className="p-3"><dt className="text-support text-text-secondary">{label}</dt><dd className="text-card-title text-navy tabular">{n}</dd></Card>
            ))}
          </dl>
          {d.detected && (
            <p className="text-support text-text-secondary">
              Stated in the document: {[d.detected.university.join(', '), d.detected.programmes.join(', '), d.detected.branches.join(', '), d.detected.semesters.length ? `semesters ${d.detected.semesters.join(', ')}` : '', d.detected.versions.length ? `effective ${d.detected.versions.join(', ')}` : ''].filter(Boolean).join(' · ') || 'nothing about programme or version'}
            </p>
          )}
          {!!d.detected?.warnings?.length && (
            <Card className="p-3" role="alert">{d.detected.warnings.map((w) => <p key={w} className="text-sm text-danger-fg">{w}</p>)}</Card>
          )}
          <SemesterMapping key={JSON.stringify(d.semester_map) + d.rows.map((r) => r.semester_no).join()} data={d} options={options} working={working} onSave={(map) => act('Saved', () => saveSemesterMap(id, map))} />
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
              <p className="text-sm">{chosen.length} of {selectable.length} selectable subjects chosen</p>
              <Button disabled={!chosen.length || working} onClick={() => setConfirming(true)}>Import Subjects &amp; Extract Curriculum</Button>
            </div>
            <div className="overflow-x-auto">
              <table className={`${TABLE} min-w-[72rem]`}>
                <thead className={HEAD}><tr>
                  <th className={TH}><Checkbox aria-label="Select all" disabled={!selectable.length} checked={all ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={() => setPicked(all ? new Set() : new Set(selectable.map((r) => r.id)))} /></th>
                  <th className={TH}>Code</th><th className={TH}>Subject</th><th className={TH}>Sem</th><th className={TH}>Category</th><th className={TH}>Elective</th><th className={TH}>Credits</th><th className={TH}>L-T-P</th><th className={TH}>Marks</th><th className={TH}>Source</th><th className={TH}>Status</th><th className={`${TH} text-right`}>Edit</th>
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {d.rows.map((r) => (
                    <tr key={r.id} className="align-top hover:bg-background/60">
                      <td className={TD}><Checkbox aria-label={`Select ${r.subject_name ?? r.subject_code}`} disabled={!selectable.includes(r)} checked={picked.has(r.id) && selectable.includes(r)} onCheckedChange={(c) => setPicked((s) => { const n = new Set(s); if (c === true) n.add(r.id); else n.delete(r.id); return n; })} /></td>
                      <td className={TD}>{r.subject_code ?? '-'}</td>
                      <td className={`${TD} font-medium`}>{r.subject_name ?? '-'}</td>
                      <td className={TD}>{r.semester_no ?? r.year_label ?? '-'}</td>
                      <td className={TD}>{r.category ?? '-'}</td>
                      <td className={TD}>{r.is_elective === null ? 'Not stated' : r.is_elective ? 'Yes' : 'No'}</td>
                      <td className={TD}>{r.credits ?? '-'}</td>
                      <td className={TD}>{[r.theory_hours, r.tutorial_hours, r.practical_hours].map((h) => h ?? '-').join('-')}{r.hours_basis && <span className="block text-support text-text-secondary">{r.hours_basis === 'per_week' ? 'per week' : 'per semester'}</span>}</td>
                      <td className={`${TD} text-support`}>{Object.entries(r.marks).map(([k, n]) => `${MARK_LABEL[k] ?? k} ${n}`).join(', ') || '-'}</td>
                      <td className={`${TD} text-support`}>{r.page_from ? `p. ${r.page_from}${r.page_to && r.page_to !== r.page_from ? `-${r.page_to}` : ''}` : '-'}{r.effective_from && <span className="block">w.e.f. {r.effective_from}</span>}{r.source_url && r.source_url !== d.source_url && /^https?:\/\//i.test(r.source_url) && <a className="block underline" href={r.source_url} target="_blank" rel="noopener noreferrer">{/\.pdf($|[?#])/i.test(r.source_url) ? 'Syllabus PDF' : 'Details'}</a>}{r.method === 'ai' && <Badge variant="warning">AI located</Badge>}</td>
                      <td className={TD}>
                        <Badge variant={ROW_BADGE[r.status].variant}>{ROW_BADGE[r.status].label}</Badge>
                        {r.issues.length > 0 && (
                          <details className="mt-1 max-w-xs text-support">
                            <summary className="cursor-pointer text-text-secondary">{r.issues.length} note{r.issues.length > 1 ? 's' : ''}</summary>
                            <ul className="mt-1 space-y-1">{r.issues.map((i, n) => <li key={`${i.code}${n}`} className={i.severity === 'error' ? 'text-danger-fg' : 'text-text-secondary'}>{i.message}</li>)}</ul>
                          </details>
                        )}
                      </td>
                      <td className={`${TD} text-right`}>{r.status !== 'imported' && <Button size="sm" variant="ghost" aria-label={`Edit ${r.subject_name ?? r.subject_code}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <SubjectSyllabi importId={id} rows={d.rows.filter((r) => r.status === 'imported')} onChanged={refresh} onOpenDocument={onOpenDocument} />
        </>
      )}
      <FormDialog
        open={confirming} size="lg" title="Final subject mapping" submitLabel="Import Subjects & Extract Curriculum" saving={working} onClose={() => setConfirming(false)}
        onSubmit={async (e) => { e.preventDefault(); if (await act('Imported', () => commitSyllabusRows(id, chosen))) { setPicked(new Set()); setConfirming(false); } }}
      >
        <div className="max-h-[55vh] overflow-auto">
          <table className={TABLE}>
            <thead className={HEAD}><tr><th className={TH}>Official code</th><th className={TH}>Subject</th><th className={TH}>What happens</th></tr></thead>
            <tbody className="divide-y divide-border">
              {d.rows.filter((r) => chosen.includes(r.id)).map((r) => {
                const old = d.matches[r.id];
                return (
                  <tr key={r.id}>
                    <td className={TD}>{r.subject_code}</td>
                    <td className={TD}>{r.subject_name}</td>
                    <td className={TD}>
                      {old ? <>Reuse existing #{old.id} {old.name} (code {old.code || 'none'}), not changed{old.chapters > 0 && <span className="block text-support text-text-secondary">Its {old.chapters} old chapters are not treated as part of this syllabus until verified.</span>}</> : 'Create a new subject'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {d.not_in_syllabus.length > 0 && (
            <div className="mt-3 text-sm">
              <p className="font-medium">In this semester but not in this syllabus (left as they are, not part of it):</p>
              <ul className="list-disc pl-5">
                {d.not_in_syllabus.map((s) => <li key={s.id}>#{s.id} {s.name} (code {s.code || 'none'}, {s.chapters} chapters)</li>)}
              </ul>
            </div>
          )}
        </div>
      </FormDialog>
      {editing && <RowDialog importId={id} row={editing} categories={options.categories} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}

/** Where an unfinished import stands, in the words of the next thing to do. */
function nextStep(i: SyllabusImport): string {
  if (i.status === 'failed') return i.error ?? 'Reading failed. Open it to retry.';
  if (i.status !== 'ready') return `Reading the document (${i.progress}%)`;
  const { valid = 0, duplicate = 0, invalid = 0, imported = 0 } = i.counts;
  if (imported) return `${imported} of ${i.counts.total} subjects imported. Next: collect their syllabus.`;
  if (valid + duplicate) return `${valid + duplicate} subjects ready. Next: import into Subject Master.`;
  return invalid ? 'Next: check semester mapping and the rows marked invalid.' : 'Open it to review the subjects.';
}

/** The college's syllabus imports on the Curriculum tab, so work can be picked up again after leaving the page. */
export function SyllabusImportsInProgress({ onContinue }: { onContinue: (documentId: number) => void }) {
  const { ready, institute_id } = useLive();
  const list = useQuery({
    queryKey: ['live', 'syllabus-imports', institute_id], queryFn: fetchSyllabusImports, enabled: ready && institute_id !== 'all', staleTime: 0, retry: false,
    refetchInterval: (q) => (q.state.data?.some((i) => busy(i.status)) ? 4000 : false),
  });
  if (list.error) return <ErrorState description={(list.error as Error).message} onRetry={() => list.refetch()} />;
  const imports = list.data?.filter((i) => i.document_id !== null) ?? [];
  if (!imports.length) return null;
  return (
    <Card className="overflow-x-auto">
      <h2 className="border-b border-border p-3 text-card-title text-navy">University syllabus imports</h2>
      <table className={`${TABLE} min-w-[48rem]`}>
        <thead className={HEAD}><tr><th className={TH}>Programme</th><th className={TH}>Semester</th><th className={TH}>Effective</th><th className={TH}>Progress</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
        <tbody className="divide-y divide-border">
          {imports.map((i) => (
            <tr key={i.id} className="hover:bg-background/60">
              <td className={`${TD} font-medium`}>{i.programme}{i.branch ? `, ${i.branch}` : ''}</td>
              <td className={TD}>{i.semester === 'all' ? 'All' : i.semester}</td>
              <td className={TD}>{i.effective_year}</td>
              <td className={TD}><StatusBadge status={STATUS_LABEL[i.status]} /><span className="ml-2 text-support text-text-secondary">{nextStep(i)}</span></td>
              <td className={`${TD} text-right`}><Button size="sm" onClick={() => onContinue(i.document_id as number)}>Continue</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/** A teaching scheme opened from the Document Library: the same review, found by its library record. */
export function SyllabusDocumentReview({ documentId, onBack, onOpenDocument }: { documentId: number; onBack: () => void; onOpenDocument?: (documentId: number) => void }) {
  const { ready, institute_id } = useLive();
  const options = useQuery({ queryKey: ['live', 'syllabus-options', institute_id], queryFn: fetchSyllabusOptions, enabled: ready, retry: false });
  const found = useQuery({ queryKey: ['live', 'syllabus-import-of', documentId], queryFn: () => fetchSyllabusImportOfDocument(documentId), enabled: ready, staleTime: 0, retry: false });
  const back = <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="size-3.5" />Document Library</Button>;
  if (!ready || options.isLoading || found.isLoading) return <Loading />;
  if (institute_id === 'all') return <div>{back}<Card><EmptyState title="Choose one institute" description="Syllabus import works on one institute at a time." /></Card></div>;
  const error = (options.error ?? found.error) as Error | null;
  if (!options.data || error) return <div>{back}<ErrorState description={error?.message} onRetry={() => { options.refetch(); found.refetch(); }} /></div>;
  if (!found.data) return <div>{back}<Card><EmptyState title="No import for this document" description="Upload the teaching scheme again from Upload documents." /></Card></div>;
  return <Review id={found.data.id} options={options.data} onBack={onBack} backLabel="Document Library" onOpenDocument={onOpenDocument} />;
}

/** The detailed syllabus of each imported subject: fetched from the source's own links, or uploaded by hand. */
function SubjectSyllabi({ importId, rows, onChanged, onOpenDocument }: { importId: number; rows: SyllabusRow[]; onChanged: () => void; onOpenDocument?: (documentId: number) => void }) {
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [working, setWorking] = React.useState(false);
  if (!rows.length) return null;
  const eligible = rows.filter((r) => r.curriculum.has_link && (r.curriculum.state === null || r.curriculum.state === 'failed' || r.curriculum.state === 'ready_for_review'));
  const chosen = eligible.filter((r) => picked.has(r.id)).map((r) => r.id);
  const all = chosen.length > 0 && chosen.length === eligible.length;
  const done = rows.filter((r) => r.curriculum.document_id !== null).length;
  const run = async (action: () => Promise<{ message: string }>) => {
    setWorking(true);
    try { toast.success('Subject syllabus', (await action()).message); setPicked(new Set()); onChanged(); }
    catch (err) { toast.error('Not done', (err as Error).message); }
    finally { setWorking(false); }
  };
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
        <div>
          <h3 className="text-card-title text-navy">Detailed subject syllabus</h3>
          <p className="text-support text-text-secondary" aria-live="polite">{done} of {rows.length} imported subjects are in the Document Library. A syllabus that passes the checks is stored with its chapters; one that does not waits for your review.</p>
        </div>
        <Button disabled={!chosen.length || working} onClick={() => run(() => collectSubjectCurricula(importId, chosen))}>Extract curriculum for selected ({chosen.length})</Button>
      </div>
      <div className="overflow-x-auto">
        <table className={`${TABLE} min-w-[48rem]`}>
          <thead className={HEAD}><tr>
            <th className={TH}><Checkbox aria-label="Select all subjects" disabled={!eligible.length} checked={all ? true : chosen.length ? 'indeterminate' : false} onCheckedChange={() => setPicked(all ? new Set() : new Set(eligible.map((r) => r.id)))} /></th>
            <th className={TH}>Code</th><th className={TH}>Subject</th><th className={TH}>Sem</th><th className={TH}>Syllabus</th><th className={`${TH} text-right`}>Actions</th>
          </tr></thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const c = r.curriculum;
              return (
                <tr key={r.id} className="align-top hover:bg-background/60">
                  <td className={TD}><Checkbox aria-label={`Select ${r.subject_name}`} disabled={!eligible.includes(r)} checked={picked.has(r.id) && eligible.includes(r)} onCheckedChange={(v) => setPicked((s) => { const n = new Set(s); if (v === true) n.add(r.id); else n.delete(r.id); return n; })} /></td>
                  <td className={TD}>{r.subject_code}</td>
                  <td className={`${TD} font-medium`}>{r.subject_name}</td>
                  <td className={TD}>{r.semester_no ?? '-'}</td>
                  <td className={TD}>
                    {c.has_link && r.source_url && <a className="mb-1 block text-support underline" href={r.source_url} target="_blank" rel="noopener noreferrer" aria-label={`Open syllabus PDF for ${r.subject_name}`}>Syllabus PDF</a>}
                    {c.state ? <Badge variant={CURRICULUM[c.state].variant}>{CURRICULUM[c.state].label}</Badge> : <span className="text-support text-text-secondary">{c.has_link ? 'Not collected yet' : 'No PDF link in the source'}</span>}
                    {c.error && <span className="mt-1 block max-w-sm text-support text-danger-fg">{c.error}</span>}
                    {c.note && <span className="mt-1 block max-w-sm text-support text-text-secondary">{c.note}</span>}
                  </td>
                  <td className={`${TD} text-right`}>
                    <span className="flex justify-end gap-2">
                      {c.document_id !== null && onOpenDocument && <Button size="sm" variant="outline" onClick={() => onOpenDocument(c.document_id as number)}>Open</Button>}
                      {c.document_id === null && (!c.has_link || c.state === 'failed') && (
                        <label className="cursor-pointer text-support underline focus-within:ring-2">
                          Upload PDF
                          <input type="file" accept=".pdf" className="sr-only" disabled={working} aria-label={`Upload syllabus PDF for ${r.subject_name}`}
                            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) run(() => uploadSubjectCurriculum(importId, r.id, file)); }} />
                        </label>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/** Which of the institute's semesters each semester of the document means. Suggestions are shown but must be saved. */
function SemesterMapping({ data, options, working, onSave }: { data: SyllabusImportDetail; options: SyllabusOptions; working: boolean; onSave: (map: Record<string, number>) => void }) {
  const numbers = [...new Set(data.rows.filter((r) => r.status !== 'skipped').map((r) => r.semester_no).filter((n): n is number => n !== null))].sort((a, b) => a - b);
  const [section, setSection] = React.useState('');
  const semesters = options.semesters.filter((s) => !section || String(s.section_id) === section);
  const suggestion = (n: number) => {
    const matches = semesters.filter((s) => s.semester_no === n);
    return matches.length === 1 ? String(matches[0].id) : '';
  };
  const [choice, setChoice] = React.useState<Record<string, string>>({});
  const value = (n: number) => choice[n] ?? (data.semester_map[n] ? String(data.semester_map[n]) : suggestion(n));
  const unsaved = numbers.some((n) => value(n) !== String(data.semester_map[n] ?? ''));
  if (!numbers.length) return <Card className="p-3 text-sm">No subject states a semester. Edit the rows to give each one a semester.</Card>;
  return (
    <Card className="space-y-3 p-4">
      <div>
        <h3 className="text-card-title text-navy">Semester mapping</h3>
        <p className="text-support text-text-secondary">Choose which of your semesters each semester in the document belongs to. Nothing is matched until you save.</p>
      </div>
      <Field label="Narrow by academic section" className="max-w-sm">{(a) => <Select {...a} value={section || 'all'} onValueChange={(x) => { setSection(x === 'all' ? '' : x); setChoice({}); }} options={[{ value: 'all', label: 'All sections' }, ...options.sections.map((s) => ({ value: String(s.id), label: s.title }))]} />}</Field>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {numbers.map((n) => (
          <Field key={n} label={`Document semester ${n}`}>{(a) => (
            <Select {...a} value={value(n)} placeholder="Choose semester" onValueChange={(x) => setChoice((s) => ({ ...s, [n]: x }))}
              options={options.semesters.filter((s) => !section || String(s.section_id) === section || String(s.id) === value(n)).map((s) => ({ value: String(s.id), label: `${s.section} - ${s.name}` }))} />
          )}</Field>
        ))}
      </div>
      <Button disabled={!unsaved || working} onClick={() => onSave(Object.fromEntries(numbers.filter((n) => value(n)).map((n) => [n, Number(value(n))])))}>Save mapping</Button>
    </Card>
  );
}

function RowDialog({ importId, row, categories, onClose, onSaved }: { importId: number; row: SyllabusRow; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = React.useState({
    subject_name: row.subject_name ?? '', subject_code: row.subject_code ?? '', semester_no: row.semester_no === null ? '' : String(row.semester_no),
    elective: row.is_elective === null ? 'unknown' : row.is_elective ? 'yes' : 'no', category: row.subject_category ?? 'none', link_existing: row.link_existing,
  });
  const [saving, setSaving] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSyllabusRow(importId, row.id, {
        ...(v.subject_name.trim() ? { subject_name: v.subject_name.trim() } : {}),
        ...(v.subject_code.trim() ? { subject_code: v.subject_code.trim() } : {}),
        semester_no: v.semester_no ? Number(v.semester_no) : null,
        is_elective: v.elective === 'unknown' ? null : v.elective === 'yes',
        subject_category: v.category === 'none' ? null : v.category,
        link_existing: v.link_existing,
      });
      onSaved();
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally { setSaving(false); }
  };
  return (
    <FormDialog open size="lg" title="Correct extracted subject" onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <p className="text-support text-text-secondary sm:col-span-2">Enter only what the official syllabus says{row.page_from ? ` (see page ${row.page_from})` : ''}. Changed fields are recorded as entered by you.</p>
        <div className="sm:col-span-2"><Field label="Subject name">{(a) => <Input {...a} maxLength={255} value={v.subject_name} onChange={(e) => setV((s) => ({ ...s, subject_name: e.target.value }))} />}</Field></div>
        <Field label="Subject code">{(a) => <Input {...a} maxLength={64} value={v.subject_code} onChange={(e) => setV((s) => ({ ...s, subject_code: e.target.value }))} />}</Field>
        <Field label="Semester">{(a) => <Select {...a} value={v.semester_no || 'none'} onValueChange={(x) => setV((s) => ({ ...s, semester_no: x === 'none' ? '' : x }))} options={[{ value: 'none', label: 'Not stated' }, ...Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }))]} />}</Field>
        <Field label="Elective">{(a) => <Select {...a} value={v.elective} onValueChange={(x) => setV((s) => ({ ...s, elective: x }))} options={[{ value: 'unknown', label: 'Not stated' }, { value: 'yes', label: 'Elective' }, { value: 'no', label: 'Not elective' }]} />}</Field>
        <Field label="Subject Master category" helper={row.category ? `The document says: ${row.category}` : undefined}>{(a) => <Select {...a} value={v.category} onValueChange={(x) => setV((s) => ({ ...s, category: x }))} options={[{ value: 'none', label: 'Leave blank' }, ...categories.map((c) => ({ value: c, label: c }))]} />}</Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><Checkbox checked={v.link_existing} onCheckedChange={(c) => setV((s) => ({ ...s, link_existing: c === true }))} />If a subject in this semester has the same code under another name, link to it (it is not changed)</label>
      </div>
    </FormDialog>
  );
}
