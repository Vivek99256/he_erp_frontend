'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, SearchInput } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { FormDialog } from '@/features/exam/common';
import { day, HEAD, Loading, TABLE, TD, TH } from '@/features/finance/deposit/common';
import { useDebounced } from '@/features/office/common';
import { useLive } from '@/hooks/use-live';
import { deleteTemplate, fetchTemplate, fetchTemplates, saveTemplate, type TemplateRow } from '@/services/admin-desk';
import { toast } from '@/stores/toast-store';
import { ALL, saveFailed, type Errors } from './common';
import { HtmlEditor, HtmlPreview } from './html-editor';

/** The placeholders the old ERP fills in when it prints a receipt or certificate. */
const TAGS = [
  'institute_name', 'receipt_logo', 'receipt_line_1', 'receipt_line_2', 'receipt_line_3', 'receipt_line_4', 'receipt_number_value', 'receipt_date_value', 'receipt_year_value',
  'student_name_value', 'student_last_name_value', 'student_enrollment_value', 'admission_number_value', 'student_uniqueid_value', 'student_standard_value', 'student_division_value',
  'student_year_value', 'student_mobile_value', 'student_address', 'student_image_value', 'student_dob_value', 'student_dob_word_value', 'father_name_value', 'mother_name_value',
  'student_father_name', 'nationality_value', 'religion_name_value', 'caste_name_value', 'subcast_value', 'place_of_birth_value', 'student_dise_uid_value', 'admission_year',
  'admission_date_value', 'date_of_first_admission_value', 'branch_name', 'semester_stream', 'short_standard_name', 'short_standard_name_value', 'short_standard_name_in_word_value',
  'sem_start_date', 'sem_end_date', 'pass_year', 'cgpa', 'year', 'current_year', 'current_date', 'date', 'month_name', 'fees_head_content', 'fees_details', 'tution_fees',
  'total_amount_in_words', 'payment_mode', 'admin_user', 'certificate_no', 'certificate_reason', 'affiliation_no_value', 'school_code_value', 'last_school_board_value',
  'class_in_which_pupil_last_studied_value', 'subjects_studied_value', 'whether_failed_value', 'whether_qualified_value', 'if_to_which_class_value', 'month_up_paid_school_dues_value',
  'any_fees_concession_value', 'total_working_days_value', 'total_working_days_present_value', 'games_played_value', 'whether_ncc_cadet_value', 'general_conduct_value',
  'reason_leaving_school_value', 'date_of_application_for_certificate_value', 'date_of_issue_of_certificate_value', 'date_of_issue_of_certificate_new_value',
  'date_on_which_pupil_name_was_struck_value', 'date_on_which_pupil_name_value', 'proof_for_dob_value', 'whether_school_is_under_goverment_value', 'candidate_belongs_to_value',
  'admission_under_value', 'any_other_remarks_value', 'teacher_remark_value', 'activity_tag_marks', 'he_she_value', 'his_her_value', 'small_he_she', 'cap_he_she', 'small_his_her',
  'cap_his_her', 'mr_miss', 'daughter_or_son',
] as const;

/** Template Master: the HTML layouts of receipts and certificates. */
export function TemplatesScreen() {
  const qc = useQueryClient();
  const { ready, institute_id } = useLive();
  const [search, setSearch] = React.useState('');
  const q_ = useDebounced(search);
  const [module, setModule] = React.useState(ALL);
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [editing, setEditing] = React.useState<TemplateRow | 'new' | null>(null);
  const [viewing, setViewing] = React.useState<TemplateRow | null>(null);
  const [removing, setRemoving] = React.useState<TemplateRow | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  React.useEffect(() => { setPage(1); }, [q_, module, institute_id]);

  const q = useQuery({
    queryKey: ['live', 'admin-templates', institute_id, q_, module, page, size],
    queryFn: () => fetchTemplates({ q: q_ || undefined, module: module === ALL ? undefined : module, page, per_page: size }),
    enabled: ready, staleTime: 0, retry: false,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['live', 'admin-templates'] });
  const modules = q.data?.meta.modules ?? [];
  const rows = q.data?.data ?? [];
  const filtered = !!(q_ || module !== ALL);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56"><SearchInput aria-label="Search templates" placeholder="Search by title" value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
          <div className="w-64"><Select aria-label="Module" value={module} onValueChange={setModule} options={[{ value: ALL, label: 'All modules' }, ...modules.map((m) => ({ value: m, label: m }))]} /></div>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="size-3.5" />Add template</Button>
      </div>

      {!ready || q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
        <Card><EmptyState title={filtered ? 'Nothing matches' : 'No templates yet'} description={filtered ? 'Try another title or module.' : 'Add the first template.'} /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className={`${TABLE} min-w-[44rem]`}>
              <thead className={HEAD}><tr><th className={TH}>Module</th><th className={TH}>Title</th><th className={TH}>Added by</th><th className={TH}>Added on</th><th className={`${TH} text-right`}>Actions</th></tr></thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-background/60">
                    <td className={TD}>{r.module}</td>
                    <td className={`${TD} font-medium`}>{r.title}</td>
                    <td className={TD}>{r.created_by || '-'}</td>
                    <td className={TD}>{r.created_on ? day(r.created_on) : '-'}</td>
                    <td className={`${TD} whitespace-nowrap text-right`}><span className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`View ${r.title}`} onClick={() => setViewing(r)}><Eye className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Edit ${r.title}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete ${r.title}`} onClick={() => setRemoving(r)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page - 1} pageCount={q.data!.meta.last_page} pageSize={size} total={q.data!.meta.total} onPageChange={(p) => setPage(p + 1)} onPageSizeChange={(n) => { setSize(n); setPage(1); }} sizes={[25, 50, 100]} />
        </Card>
      )}

      {editing && <TemplateDialog row={editing === 'new' ? null : editing} modules={modules} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); qc.invalidateQueries({ queryKey: ['live', 'admin-template'] }); }} />}
      {viewing && <ViewDialog row={viewing} onClose={() => setViewing(null)} />}
      <Dialog open={!!removing} onOpenChange={(o) => !o && !deleting && setRemoving(null)}>
        <DialogContent title="Delete template?" size="sm">
          <p className="text-sm text-text-secondary">Delete &quot;{removing?.title}&quot; ({removing?.module}). Receipts or certificates that print with this template will no longer find it. This cannot be undone.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button variant="outline" onClick={() => setRemoving(null)} disabled={deleting}>Cancel</Button>
            <Button variant="destructive" loading={deleting} onClick={async () => {
              if (!removing) return;
              setDeleting(true);
              try { toast.success('Template deleted', (await deleteTemplate(removing.id)).message); refresh(); setRemoving(null); } catch (err) { toast.error('Not deleted', (err as Error).message); } finally { setDeleting(false); }
            }}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const useTemplate = (id?: number) => useQuery({ queryKey: ['live', 'admin-template', id], queryFn: () => fetchTemplate(id!), enabled: !!id, staleTime: 0, gcTime: 0, retry: false });

function ViewDialog({ row, onClose }: { row: TemplateRow; onClose: () => void }) {
  const q = useTemplate(row.id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={row.title} description={row.module} size="lg">
        {q.isLoading ? <Loading /> : q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : <HtmlPreview title={row.title} html={q.data!.html} min={320} />}
      </DialogContent>
    </Dialog>
  );
}

function TemplateDialog({ row, modules, onClose, onSaved }: { row: TemplateRow | null; modules: string[]; onClose: () => void; onSaved: () => void }) {
  const q = useTemplate(row?.id);
  if (row && !q.data) {
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent title="Edit template" size="lg">{q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Loading />}</DialogContent>
      </Dialog>
    );
  }
  return <TemplateForm id={row?.id ?? null} start={{ module: q.data?.module ?? '', title: q.data?.title ?? '', html: q.data?.html ?? '' }} modules={modules} onClose={onClose} onSaved={onSaved} />;
}

function TemplateForm({ id, start, modules, onClose, onSaved }: { id: number | null; start: { module: string; title: string; html: string }; modules: string[]; onClose: () => void; onSaved: () => void }) {
  const [module, setModule] = React.useState(start.module);
  const [title, setTitle] = React.useState(start.title);
  const [html, setHtml] = React.useState(start.html);
  const [errors, setErrors] = React.useState<Errors>({});
  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bad: Errors = {};
    if (!module) bad.module = 'Choose the module.';
    if (!title.trim()) bad.title = 'Title is required.';
    if (!html.replace(/<br\s*\/?>/gi, '').trim()) bad.html = 'The content is required.';
    setErrors(bad);
    if (Object.keys(bad).length) return;
    setSaving(true);
    try { toast.success('Saved', (await saveTemplate(id, { module, title: title.trim(), html })).message); onSaved(); } catch (err) { saveFailed(err, setErrors); } finally { setSaving(false); }
  };

  return (
    <FormDialog open size="lg" title={id ? 'Edit template' : 'Add template'} onClose={onClose} onSubmit={submit} saving={saving}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Module" required error={errors.module}>{(a) => <Select {...a} value={module} placeholder="Choose module" onValueChange={setModule} options={modules.map((m) => ({ value: m, label: m }))} />}</Field>
        <Field label="Title" required error={errors.title}>{(a) => <Input {...a} maxLength={250} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">Content<span className="ml-0.5 text-danger-fg" aria-hidden>*</span></p>
        <HtmlEditor label="Template content" value={html} onChange={setHtml} tags={TAGS} />
        {errors.html && <p role="alert" className="text-support text-danger-fg">{errors.html}</p>}
      </div>
    </FormDialog>
  );
}
