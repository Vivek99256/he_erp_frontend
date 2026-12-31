'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/features/documents/components/ui/button';
import { ChapterReviewDialog } from './chapter-review-dialog';
import { IdmsApi, type AcademicChapter, type AcademicChapterPlan, type AcademicUnit, type ChapterProgress } from '../_lib/idms-api';

const STATUS_LABEL = { processing: 'Processing', stored: 'Stored', incomplete: 'Incomplete', published: 'Published' } as const;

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
const busyStatus = (status?: string) => status === 'queued' || status === 'running';

/** "Name | topic; topic" per line. */
const parseChapters = (text: string) =>
  text
    .split('\n')
    .map((line) => {
      const [name, ...rest] = line.split('|');
      return { name: name.trim(), topics: rest.join('|').split(';').map((t) => t.trim()).filter(Boolean) };
    })
    .filter((c) => c.name);

/** One chapter at a glance. Everything else is in its review. */
function ChapterCounts({ chapter }: { chapter: AcademicChapter }) {
  const run = chapter.run;
  const share = run?.sections_total ? `${Math.round(((run.sections_filled ?? 0) * 100) / run.sections_total)}%` : '–';
  return (
    <dl className="grid grid-cols-2 gap-x-3 pl-5 text-[11px] text-slate-600">
      {[
        ['Topics', chapter.topic_count],
        ['Concepts', run?.concepts ?? '–'],
        ['Intelligence', share],
        ['Sources cover', run?.coverage == null ? '–' : `${run.coverage}%`],
        ['Stored', run?.stored ?? '–'],
        ['Pending', run?.pending ?? '–'],
      ].map(([label, value]) => (
        <div key={label} className="flex justify-between gap-1">
          <dt>{label}</dt>
          <dd className="font-medium text-slate-800">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Units of a college syllabus, their chapters, and processing for the chapters the administrator selects. */
export function AcademicChaptersCard({ documentId }: { documentId: number }) {
  const [plan, setPlan] = useState<AcademicChapterPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [adding, setAdding] = useState<{ unit: string; text: string; existing: string } | null>(null);

  const [reviewing, setReviewing] = useState<{ chapter: number; subject: number } | null>(null);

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

  // While something is being processed only its status is asked for; the cards are read again when a status changes.
  const running = plan?.units.some((u) => u.chapters.some((c) => busyStatus(c.run?.status))) ?? false;
  useEffect(() => {
    if (!running) return;
    let seen = '';
    let asking = false;
    const timer = setInterval(async () => {
      if (asking) return;
      asking = true;
      try {
        const rows: ChapterProgress[] = (await IdmsApi.getChapterProgress(documentId)).data;
        const state = rows.map((r) => `${r.id}:${r.status}`).join();
        if (rows.every((r) => !busyStatus(r.status)) || (seen && state !== seen)) await load();
        else
          setPlan((p) =>
            p && {
              ...p,
              units: p.units.map((u) => ({
                ...u,
                chapters: u.chapters.map((c) => {
                  const now = rows.find((r) => r.id === c.id);
                  return now && c.run ? { ...c, run: { ...c.run, status: now.status, stage: now.stage } } : c;
                }),
              })),
            },
          );
        seen = state;
      } catch {
        // A missed check is made again at the next tick.
      } finally {
        asking = false;
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [running, documentId, load]);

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
  const reviewed = units.flatMap((u) => u.chapters).find((c) => c.id === reviewing?.chapter);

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
                      {c.run ? STATUS_LABEL[busyStatus(c.run.status) ? 'processing' : c.run.label] : 'Incomplete'}
                      {c.run && busyStatus(c.run.status) && c.run.stage ? ` · ${STAGE_LABEL[c.run.stage] ?? c.run.stage}` : ''}
                    </p>
                    <ChapterCounts chapter={c} />
                    {c.run?.reviewable && (
                      <Button size="sm" variant="outline" className="ml-5 mt-1 h-7 bg-white text-[11px]" onClick={() => setReviewing({ chapter: c.id, subject: u.subject_id })}>
                        Review Extraction
                      </Button>
                    )}
                    {c.run && !c.run.reviewable && c.run.error && <p className="pl-5 text-[11px] text-red-700">{c.run.error}</p>}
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

      {reviewing && reviewed && (
        <ChapterReviewDialog
          key={reviewed.id}
          documentId={documentId}
          chapterId={reviewed.id}
          chapterName={reviewed.name}
          subjectId={reviewing.subject}
          runStatus={reviewed.run?.status ?? 'not_started'}
          onPlan={setPlan}
          onClose={() => setReviewing(null)}
        />
      )}
    </div>
  );
}
