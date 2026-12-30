'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/features/documents/components/ui/button';
import { ChapterSourceForm } from './chapter-source-form';
import { KnowledgeBaseView } from './knowledge-base-view';
import { IdmsApi, type AcademicChapter, type AcademicChapterPlan, type AcademicUnit } from '../_lib/idms-api';

const STATUS_LABEL: Record<string, string> = {
  not_started: 'Not started',
  queued: 'Queued',
  running: 'Running',
  waiting: 'Waiting for the next step',
  failed: 'Failed',
  review: 'Incomplete',
  completed: 'Validated',
};

const STAGE_LABEL: Record<string, string> = {
  discovery: 'Finding resources',
  collection: 'Collecting files',
  extraction: 'Reading content',
  mapping: 'Mapping',
  knowledge_base: 'Knowledge base',
  gap_fill: 'Searching for missing topics',
  validation: 'Validation',
  intelligence: 'Concepts and intelligence',
};

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const busyStatus = (c: AcademicChapter) => c.run?.status === 'queued' || c.run?.status === 'running';

/** "Name | topic; topic" per line. */
const parseChapters = (text: string) =>
  text
    .split('\n')
    .map((line) => {
      const [name, ...rest] = line.split('|');
      return { name: name.trim(), topics: rest.join('|').split(';').map((t) => t.trim()).filter(Boolean) };
    })
    .filter((c) => c.name);

/** Units of a college syllabus, their chapters, and processing for the chapters the administrator selects. */
export function AcademicChaptersCard({ documentId }: { documentId: number }) {
  const [plan, setPlan] = useState<AcademicChapterPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [adding, setAdding] = useState<{ unit: string; text: string; existing: string } | null>(null);

  const [viewing, setViewing] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setPlan((await IdmsApi.getAcademicChapters(documentId)).data);
    } catch (e) {
      setError(message(e, 'Could not load the chapters.'));
    }
  }, [documentId]);

  useEffect(() => {
    let live = true;
    IdmsApi.getAcademicChapters(documentId)
      .then((res) => live && setPlan(res.data))
      .catch((e) => live && setError(message(e, 'Could not load the chapters.')));
    return () => {
      live = false;
    };
  }, [documentId]);

  const running = plan?.units.some((u) => u.chapters.some(busyStatus)) ?? false;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [running, load]);

  const run = async (action: () => Promise<{ message: string; data: AcademicChapterPlan }>, done?: () => void) => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const res = await action();
      setPlan(res.data);
      setNote(res.message);
      done?.();
    } catch (e) {
      setError(message(e, 'Could not save.'));
    } finally {
      setBusy(false);
    }
  };

  const units: AcademicUnit[] = plan?.units ?? [];
  const subjects = [...new Map(units.map((u) => [u.subject_id, u.subject_name || `Subject ${u.subject_id}`])).entries()];
  const subject = subjectId ?? subjects[0]?.[0] ?? null;
  const shown = units.filter((u) => u.subject_id === subject);
  const chapterIds = [...new Set(shown.flatMap((u) => u.chapters.map((c) => c.id)))];
  const chosen = selected.filter((id) => chapterIds.includes(id));

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
      <span className="font-semibold text-slate-800">Chapters and processing</span>
      {error && <p className="rounded bg-red-50 p-2 text-[11px] text-red-700">{error}</p>}
      {note && <p className="rounded bg-emerald-50 p-2 text-[11px] text-emerald-800">{note}</p>}

      {plan === null ? (
        !error && (
          <p className="flex items-center gap-1 text-[11px] text-slate-500">
            <Loader2 className="size-3 animate-spin" /> Loading…
          </p>
        )
      ) : units.length === 0 ? (
        <p className="text-[11px] text-slate-500">Approve the curriculum first. Its official units then appear here.</p>
      ) : (
        <>
          <label className="block text-[11px] text-slate-600">
            Subject
            <select
              value={subject ?? ''}
              onChange={(e) => {
                setSubjectId(Number(e.target.value));
                setSelected([]);
                setAdding(null);
              }}
              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
            >
              {subjects.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          {chapterIds.length > 0 && (
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <input type="checkbox" checked={chosen.length === chapterIds.length} onChange={(e) => setSelected(e.target.checked ? chapterIds : [])} />
              Select all chapters
            </label>
          )}

          <ul className="space-y-2">
            {shown.map((u) => (
              <li key={`${u.key}-${u.academic_year}`} className="rounded-md border border-slate-200 bg-white p-2 space-y-1.5">
                <p className="font-medium text-slate-800 break-words">
                  {u.number ? `Unit ${u.number}: ` : ''}
                  {u.name}
                </p>
                {u.chapters.map((c) => (
                  <div key={c.id} className="rounded border border-slate-100 bg-slate-50 p-1.5">
                    <label className="flex items-start gap-1.5 text-slate-800">
                      <input
                        type="checkbox"
                        checked={chosen.includes(c.id)}
                        onChange={(e) => setSelected(e.target.checked ? [...chosen, c.id] : chosen.filter((id) => id !== c.id))}
                      />
                      <span className="break-words">{c.name}</span>
                    </label>
                    <p className="pl-5 text-[11px] text-slate-500">
                      {c.run ? STATUS_LABEL[c.run.status] ?? c.run.status : 'Not started'}
                      {c.run?.stage ? ` · ${STAGE_LABEL[c.run.stage] ?? c.run.stage}` : ''}
                      {c.run && c.run.attempts > 0 ? ` · ${c.run.attempts} attempt(s) · ${(c.run.duration_ms / 1000).toFixed(1)} s · ${c.run.tokens} tokens` : ''}
                      {c.run?.hidden ? ' · Hidden from students' : ''}
                    </p>
                    {c.run?.error && <p className="pl-5 text-[11px] text-red-700">{c.run.error}</p>}
                    {c.run?.stages.intelligence?.note && (
                      <p className={`pl-5 text-[11px] break-words ${c.run.stages.intelligence.status === 'incomplete' ? 'text-amber-800' : 'text-slate-600'}`}>
                        {c.run.stages.intelligence.note}
                      </p>
                    )}
                    {c.run?.knowledge && (
                      <div className="pl-5 text-[11px]">
                        <p className="font-medium text-slate-700">Topic coverage: {c.run.knowledge.coverage}%</p>
                        {c.run.knowledge.covered.length > 0 && <p className="break-words text-emerald-800">Covered: {c.run.knowledge.covered.join(', ')}</p>}
                        {c.run.knowledge.partial.length > 0 && <p className="break-words text-amber-800">Partly covered: {c.run.knowledge.partial.join(', ')}</p>}
                        {c.run.knowledge.missing.length > 0 && <p className="break-words text-red-700">Missing: {c.run.knowledge.missing.join(', ')}</p>}
                        {!c.run.knowledge.complete && (
                          <p className="text-slate-600">Not available for publishing or AI generation until every topic is covered and checked.</p>
                        )}
                      </div>
                    )}
                    {c.run?.stages.knowledge_base && (
                      <div className="space-y-1 pl-5 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" onClick={() => setViewing(viewing === c.id ? null : c.id)}>
                            {viewing === c.id ? 'Hide' : 'View'} knowledge base
                          </Button>
                          {c.run.status === 'review' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 bg-white text-[11px]"
                              disabled={busy}
                              onClick={() => void run(() => IdmsApi.processAcademicChapters(documentId, u.subject_id, [c.id]))}
                            >
                              Retry missing content
                            </Button>
                          )}
                          {c.run.hidden && c.run.validation_status === 'passed' && c.run.knowledge?.complete && (
                            <Button
                              size="sm"
                              className="h-7 text-[11px]"
                              disabled={busy}
                              onClick={() => void run(() => IdmsApi.publishAcademicChapter(documentId, c.id))}
                            >
                              Publish to students
                            </Button>
                          )}
                        </div>
                        {viewing === c.id && (
                          <KnowledgeBaseView
                            key={`${c.id}-${c.run.status}-${c.run.attempts}`}
                            documentId={documentId}
                            chapterId={c.id}
                            subjectId={u.subject_id}
                            canDecide={c.run.status === 'review'}
                            canApprove={c.run.knowledge?.complete ?? false}
                            busy={busy}
                            onDecide={(decision) => void run(() => IdmsApi.reviewChapterKnowledge(documentId, c.id, u.subject_id, decision))}
                          />
                        )}
                      </div>
                    )}
                    {c.run?.hidden && c.run.knowledge && !c.run.knowledge.complete && !busyStatus(c) && (
                      <ChapterSourceForm
                        busy={busy}
                        onAdd={(source) => run(() => IdmsApi.addChapterSource(documentId, c.id, u.subject_id, source))}
                      />
                    )}
                  </div>
                ))}

                {adding?.unit === u.key ? (
                  <div className="space-y-1.5 text-[11px] text-slate-600">
                    {u.content && <p className="max-h-24 overflow-y-auto rounded bg-slate-50 p-1.5 break-words">{u.content}</p>}
                    <label className="block">
                      New chapters, one per line: Name | topic; topic
                      <textarea
                        rows={4}
                        value={adding.text}
                        onChange={(e) => setAdding({ ...adding, text: e.target.value, existing: '' })}
                        className="mt-0.5 w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800"
                      />
                    </label>
                    <label className="block">
                      Or use an existing chapter
                      <select
                        value={adding.existing}
                        onChange={(e) => setAdding({ ...adding, existing: e.target.value, text: '' })}
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                      >
                        <option value="">Choose…</option>
                        {plan.existing_chapters
                          .filter((c) => c.subject_id === u.subject_id && !u.chapters.some((x) => x.id === c.id))
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="h-7 text-[11px]"
                        disabled={busy || (!adding.existing && parseChapters(adding.text).length === 0)}
                        onClick={() =>
                          void run(
                            () =>
                              IdmsApi.saveAcademicChapters(
                                documentId,
                                adding.existing
                                  ? { unit_key: u.key, chapter_id: Number(adding.existing) }
                                  : { unit_key: u.key, chapters: parseChapters(adding.text) },
                              ),
                            () => setAdding(null),
                          )
                        }
                      >
                        {adding.existing ? 'Link chapter' : 'Create chapters'}
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={busy} onClick={() => setAdding(null)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 bg-white text-[11px]"
                    disabled={busy}
                    onClick={() => setAdding({ unit: u.key, text: u.chapters.length ? '' : u.name, existing: '' })}
                  >
                    Add or link chapters
                  </Button>
                )}
              </li>
            ))}
          </ul>

          <Button
            size="sm"
            className="w-full text-xs"
            disabled={busy || chosen.length === 0 || subject === null}
            onClick={() => subject !== null && void run(() => IdmsApi.processAcademicChapters(documentId, subject, chosen), () => setSelected([]))}
          >
            Extract Chapter Intelligence ({chosen.length} selected)
          </Button>
          <p className="text-[11px] text-slate-500">
            Only the selected chapters are processed. A new chapter stays hidden from students until its knowledge base passes validation and you
            publish it.
          </p>
        </>
      )}
    </div>
  );
}
