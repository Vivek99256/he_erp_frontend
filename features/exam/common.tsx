'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { EMPTY_ACADEMIC_SCOPE } from '@/components/filters/academic-scope-selects';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useAcademicLookups } from '@/hooks/use-academic-lookups';
import { useLive } from '@/hooks/use-live';
import { fetchExamLookups } from '@/services/exam';
import { toast } from '@/stores/toast-store';

export const ALL = 'all';
export const FIELD_CLASS = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

/** Terms, classes and divisions of the chosen institute and academic year. */
export function useExamLookups() {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'exam-lookups'], queryFn: fetchExamLookups, enabled: ready });
  return { ready, ...q, terms: q.data?.terms ?? [], standards: q.data?.standards ?? [], divisions: q.data?.divisions ?? [] };
}

export const SCOPE_ALL = { grade: 'All sections', standard: 'All semesters', division: 'All divisions' };
export const SCOPE_CHOOSE = { grade: 'All sections', standard: 'Choose a semester', division: 'All divisions' };

/**
 * Section > Semester > Division as on every other screen: only the semesters of the header's term are offered, and the
 * choice is cleared when the institute, year or term changes there.
 */
export function useExamScope() {
  const { institute_id, syear, term_id } = useLive();
  const academics = useAcademicLookups();
  const [scope, setScope] = React.useState(EMPTY_ACADEMIC_SCOPE);
  React.useEffect(() => { setScope(EMPTY_ACADEMIC_SCOPE); }, [institute_id, syear, term_id]);
  const classes = academics.data?.standards;
  /** Whether a class falls under the choice; with no semester chosen, under the section and the header's term. */
  const covers = (id: number) => (scope.standardId
    ? id === Number(scope.standardId)
    : !!classes?.some((c) => c.id === id && (!scope.gradeId || c.grade_id === Number(scope.gradeId))));
  return { scope, setScope, covers };
}

/** A Term dropdown that starts on the header's term and returns to it whenever the header changes. */
export function useHeaderTerm(none = '') {
  const { institute_id, syear, term_id } = useLive();
  const header = term_id ? String(term_id) : none;
  const [term, setTerm] = React.useState(header);
  React.useEffect(() => { setTerm(header); }, [institute_id, syear, header]);
  return [term, setTerm] as const;
}

export function Header({ note, label, onAdd, disabled }: { note: string; label: string; onAdd: () => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-text-secondary">{note}</p>
      <Button type="button" onClick={onAdd} disabled={disabled}><Plus className="size-3.5" />{label}</Button>
    </div>
  );
}

export function RowActions({ noun, onEdit, onDelete }: { noun: string; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <div className="inline-flex gap-1">
      {onEdit && <Button size="sm" variant="ghost" aria-label={`Edit ${noun}`} onClick={onEdit}><Pencil className="size-3.5" /></Button>}
      {onDelete && <Button size="sm" variant="ghost" aria-label={`Delete ${noun}`} onClick={onDelete}><Trash2 className="size-3.5 text-danger-fg" /></Button>}
    </div>
  );
}

export function FormDialog({ open, title, onClose, onSubmit, saving, size = 'sm', submitLabel = 'Save', children }: {
  open: boolean; title: string; onClose: () => void; onSubmit: (e: React.FormEvent) => void; saving: boolean; size?: 'sm' | 'md' | 'lg'; submitLabel?: string; children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} size={size}>
        <form onSubmit={onSubmit} className="space-y-3">
          {children}
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving}>{submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Runs a save and reports it; returns true when it worked. */
export async function run(fn: () => Promise<{ message: string }>, qc: ReturnType<typeof useQueryClient>, keys: string[], ok: string) {
  try {
    const res = await fn();
    toast.success(ok, res.message);
    keys.forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
    return true;
  } catch (err) {
    toast.error('Not saved', (err as Error).message);
    return false;
  }
}

/** A scrollable list of tick boxes, with a select-all line. */
export function CheckList({ label, items, selected, onChange }: { label: string; items: { id: number; name: string }[]; selected: number[]; onChange: (ids: number[]) => void }) {
  const all = items.length > 0 && selected.length === items.length;
  const toggle = (id: number, on: boolean) => onChange(on ? [...selected, id] : selected.filter((x) => x !== id));
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className="max-h-48 overflow-y-auto rounded-control border border-border p-2">
        {items.length === 0 ? <p className="p-2 text-support text-text-secondary">Nothing to choose from.</p> : (
          <>
            <label className="flex items-center gap-2 border-b border-border px-1 pb-2 text-sm font-medium"><Checkbox checked={all ? true : selected.length ? 'indeterminate' : false} onCheckedChange={(v) => onChange(v === true ? items.map((i) => i.id) : [])} />Select all</label>
            <div className="grid gap-1 pt-2 sm:grid-cols-2">
              {items.map((i) => <label key={i.id} className="flex items-center gap-2 px-1 py-0.5 text-sm"><Checkbox checked={selected.includes(i.id)} onCheckedChange={(v) => toggle(i.id, v === true)} />{i.name}</label>)}
            </div>
          </>
        )}
      </div>
    </fieldset>
  );
}
