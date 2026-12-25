'use client';
import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { CheckList, FormDialog, run } from '@/features/exam/common';
import { ConfirmDelete } from '@/features/transport/master-screen';
import { useLive } from '@/hooks/use-live';
import { fmtInt } from '@/lib/mock/gen';
import {
  BLOOM_LEVELS, deleteOutcome, deleteUnit, fetchCurriculumUnits, saveOutcome, saveUnit,
  type BloomLevel, type CurriculumUnit, type LearningOutcome, type UnitChapter,
} from '@/services/lms-units';

/** LMS + PAL > Curriculum Planning > Curriculum Plan > the units of one plan, their chapters and learning outcomes. */

const KEYS = ['lms-curriculum-units'];
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface UnitForm { id: number | null; number: string; name: string; marks: string; periods: string; chapters: number[] }
interface OutcomeForm { id: number | null; chapter: UnitChapter; outcome: string; level: BloomLevel; order: string }

function Chapter({ chapter, onAdd, onEdit, onDelete }: { chapter: UnitChapter; onAdd: () => void; onEdit: (o: LearningOutcome) => void; onDelete: (o: LearningOutcome) => void }) {
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-medium text-navy">{chapter.name}</p>
        <Button size="sm" variant="ghost" onClick={onAdd} aria-label={`Add learning outcome to ${chapter.name}`}><Plus aria-hidden />Outcome</Button>
      </div>
      {chapter.outcomes.length > 0 && (
        <ul className="space-y-1 border-l border-border pl-3">
          {chapter.outcomes.map((o) => (
            <li key={o.id} className="flex flex-wrap items-start gap-2 text-sm">
              <span className="min-w-0 flex-1 whitespace-pre-line">{o.outcome}</span>
              <Badge variant="info">{title(o.bloom_level)}</Badge>
              <Button size="icon-sm" variant="ghost" aria-label="Edit learning outcome" onClick={() => onEdit(o)}><Pencil className="size-3.5" /></Button>
              <Button size="icon-sm" variant="ghost" aria-label="Delete learning outcome" onClick={() => onDelete(o)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function CurriculumUnits({ plan, onBack }: { plan: { id: number; curriculum_name: string; standard: string; subject: string | null }; onBack: () => void }) {
  const { ready } = useLive();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['live', 'lms-curriculum-units', plan.id], queryFn: () => fetchCurriculumUnits(plan.id), enabled: ready });
  const [unit, setUnit] = React.useState<UnitForm | null>(null);
  const [outcome, setOutcome] = React.useState<OutcomeForm | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [removingUnit, setRemovingUnit] = React.useState<CurriculumUnit | null>(null);
  const [removingOutcome, setRemovingOutcome] = React.useState<LearningOutcome | null>(null);

  const units = q.data?.units ?? [];
  const chapters = q.data?.chapters ?? [];
  const byId = new Map(chapters.map((c) => [c.id, c]));
  const used = new Set(units.flatMap((u) => u.chapter_ids));
  const loose = chapters.filter((c) => !used.has(c.id));
  const outcomes = chapters.reduce((n, c) => n + c.outcomes.length, 0);
  const marks = units.reduce((n, u) => n + (u.total_marks ?? 0), 0);

  const newUnit = () => setUnit({ id: null, number: String(units.reduce((m, u) => Math.max(m, u.unit_number), 0) + 1), name: '', marks: '', periods: '', chapters: [] });
  const openUnit = (u: CurriculumUnit) => setUnit({ id: u.id, number: String(u.unit_number), name: u.name, marks: u.total_marks === null ? '' : String(u.total_marks), periods: u.planned_periods === null ? '' : String(u.planned_periods), chapters: u.chapter_ids });
  // A chapter sits in one unit only, so the list offers the free ones and this unit's own.
  const offered = unit ? chapters.filter((c) => !used.has(c.id) || unit.chapters.includes(c.id) || units.find((u) => u.id === unit.id)?.chapter_ids.includes(c.id)) : [];

  const chapterProps = (c: UnitChapter) => ({
    chapter: c,
    onAdd: () => setOutcome({ id: null, chapter: c, outcome: '', level: 'understand' as BloomLevel, order: String(c.outcomes.length + 1) }),
    onEdit: (o: LearningOutcome) => setOutcome({ id: o.id, chapter: c, outcome: o.outcome, level: o.bloom_level, order: String(o.sort_order) }),
    onDelete: (o: LearningOutcome) => setRemovingOutcome(o),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" size="sm" onClick={onBack} aria-label="Back to curriculum plans"><ArrowLeft aria-hidden /></Button>
          <div className="min-w-0">
            <h2 className="text-section text-navy">{plan.curriculum_name}</h2>
            <p className="text-sm text-text-secondary">{plan.standard} · {plan.subject || '-'}</p>
          </div>
        </div>
        <Button onClick={newUnit} disabled={!q.data}><Plus aria-hidden />Add unit</Button>
      </div>

      {!ready || q.isLoading ? <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        : q.error ? <Card><ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /></Card>
          : (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant="neutral">{fmtInt(units.length)} units</Badge>
                <Badge variant="neutral">{fmtInt(chapters.length - loose.length)} of {fmtInt(chapters.length)} chapters in a unit</Badge>
                <Badge variant="neutral">{fmtInt(outcomes)} learning outcomes</Badge>
                {marks > 0 && <Badge variant="neutral">{fmtInt(marks)} marks</Badge>}
              </div>

              {units.length === 0 && <Card><EmptyState icon={<Layers aria-hidden />} title="No units yet" description="Add a unit and choose the chapters it covers." /></Card>}

              {units.map((u) => (
                <Card key={u.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-navy">Unit {u.unit_number} · {u.name}</h3>
                      <p className="text-support text-text-secondary">{fmtInt(u.chapter_ids.length)} chapters{u.total_marks !== null ? ` · ${fmtInt(u.total_marks)} marks` : ''}{u.planned_periods !== null ? ` · ${fmtInt(u.planned_periods)} periods` : ''}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit unit ${u.unit_number}`} onClick={() => openUnit(u)}><Pencil className="size-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Delete unit ${u.unit_number}`} onClick={() => setRemovingUnit(u)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
                    </div>
                  </div>
                  {u.chapter_ids.length === 0 ? <p className="p-4 text-sm text-text-secondary">No chapters chosen for this unit.</p> : (
                    <ul className="divide-y divide-border">{u.chapter_ids.map((id) => byId.get(id)).filter((c): c is UnitChapter => !!c).map((c) => <Chapter key={c.id} {...chapterProps(c)} />)}</ul>
                  )}
                </Card>
              ))}

              {loose.length > 0 && (
                <Card>
                  <h3 className="border-b border-border p-4 font-semibold text-navy">Chapters not in a unit ({fmtInt(loose.length)})</h3>
                  <ul className="divide-y divide-border">{loose.map((c) => <Chapter key={c.id} {...chapterProps(c)} />)}</ul>
                </Card>
              )}
              {chapters.length === 0 && <p className="text-sm text-text-secondary">This subject has no chapters yet. Add them from the course in Teach / learn.</p>}
            </>
          )}

      <FormDialog
        open={!!unit} title={unit?.id ? 'Edit unit' : 'Add unit'} size="lg" onClose={() => setUnit(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!unit) return; setSaving(true);
          const body = { unit_number: Number(unit.number), name: unit.name, total_marks: unit.marks === '' ? null : Number(unit.marks), planned_periods: unit.periods === '' ? null : Number(unit.periods), chapter_ids: unit.chapters };
          const ok = await run(() => saveUnit(plan.id, unit.id, body), qc, KEYS, 'Unit saved');
          setSaving(false); if (ok) setUnit(null);
        }}
      >
        {unit && (
          <>
            <div className="grid gap-3 sm:grid-cols-[6rem_1fr]">
              <Field label="Number" required>{(a) => <Input {...a} type="number" required min={1} max={255} value={unit.number} onChange={(e) => setUnit({ ...unit, number: e.target.value })} />}</Field>
              <Field label="Unit name" required>{(a) => <Input {...a} required maxLength={200} value={unit.name} onChange={(e) => setUnit({ ...unit, name: e.target.value })} />}</Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Marks">{(a) => <Input {...a} type="number" min={0} max={65535} value={unit.marks} onChange={(e) => setUnit({ ...unit, marks: e.target.value })} />}</Field>
              <Field label="Planned periods">{(a) => <Input {...a} type="number" min={0} max={255} value={unit.periods} onChange={(e) => setUnit({ ...unit, periods: e.target.value })} />}</Field>
            </div>
            <CheckList label={`Chapters (${unit.chapters.length} chosen)`} items={offered.map((c) => ({ id: c.id, name: c.name }))} selected={unit.chapters} onChange={(ids) => setUnit({ ...unit, chapters: ids })} />
          </>
        )}
      </FormDialog>

      <FormDialog
        open={!!outcome} title={outcome?.id ? 'Edit learning outcome' : 'Add learning outcome'} onClose={() => setOutcome(null)} saving={saving}
        onSubmit={async (e) => {
          e.preventDefault(); if (!outcome) return; setSaving(true);
          const body = { chapter_id: outcome.chapter.id, outcome: outcome.outcome, bloom_level: outcome.level, sort_order: Number(outcome.order) || 0 };
          const ok = await run(() => saveOutcome(plan.id, outcome.id, body), qc, KEYS, 'Learning outcome saved');
          setSaving(false); if (ok) setOutcome(null);
        }}
      >
        {outcome && (
          <>
            <p className="text-sm text-text-secondary">{outcome.chapter.name}</p>
            <Field label="Learning outcome" required helper="What the student can do after this chapter.">{(a) => <Textarea {...a} rows={3} required maxLength={2000} value={outcome.outcome} onChange={(e) => setOutcome({ ...outcome, outcome: e.target.value })} />}</Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bloom level" required>{(a) => <Select {...a} value={outcome.level} onValueChange={(v) => setOutcome({ ...outcome, level: v as BloomLevel })} options={BLOOM_LEVELS.map((l) => ({ value: l, label: title(l) }))} />}</Field>
              <Field label="Order">{(a) => <Input {...a} type="number" min={0} max={255} value={outcome.order} onChange={(e) => setOutcome({ ...outcome, order: e.target.value })} />}</Field>
            </div>
          </>
        )}
      </FormDialog>

      <ConfirmDelete open={!!removingUnit} noun="unit" onClose={() => setRemovingUnit(null)} onConfirm={async () => { if (removingUnit) await run(() => deleteUnit(plan.id, removingUnit.id), qc, KEYS, 'Unit deleted'); }} />
      <ConfirmDelete open={!!removingOutcome} noun="learning outcome" onClose={() => setRemovingOutcome(null)} onConfirm={async () => { if (removingOutcome) await run(() => deleteOutcome(plan.id, removingOutcome.id), qc, KEYS, 'Learning outcome deleted'); }} />
    </div>
  );
}
