'use client';

import { useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import { Button } from '@/features/documents/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/features/documents/components/ui/dialog';
import { IdmsApi, type AcademicChapterPlan, type ChapterReviewSummary } from '../_lib/idms-api';
import { AcademicResourcesCard } from './academic-resources-card';
import { ChapterSourceForm } from './chapter-source-form';
import { Loading, useCached, type ReviewCache } from './chapter-review-shared';
import { DiagnosticsTab, IntelligenceTab, TopicsTab, ValidationTab, type ReviewScope } from './chapter-review-tabs';

const TABS = [
  ['topics', 'Topics & Concepts'],
  ['intelligence', 'Concept Intelligence'],
  ['resources', 'Academic Resources'],
  ['validation', 'Validation & Evidence'],
  ['diagnostics', 'Processing Diagnostics'],
] as const;

/** The extraction review of one chapter. Each part is fetched when it is first looked at. */
export function ChapterReviewDialog({
  documentId,
  chapterId,
  chapterName,
  subjectId,
  runStatus,
  onPlan,
  onClose,
}: {
  documentId: number;
  chapterId: number;
  chapterName: string;
  subjectId: number;
  /** The run's state as the card last saw it; a change means what was fetched is out of date. */
  runStatus: string;
  onPlan: (plan: AcademicChapterPlan) => void;
  onClose: () => void;
}) {
  const [cache] = useState<ReviewCache>(() => new Map());
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<string>('topics');
  const [concept, setConcept] = useState<{ key: string; name: string } | null>(null);
  const [claimsOf, setClaimsOf] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [last, setLast] = useState<ChapterReviewSummary | null>(null);

  const version = `${runStatus}.${revision}`;
  const scope: ReviewScope = { documentId, chapterId, subjectId, cache, version };
  const { data, error } = useCached<ChapterReviewSummary>(cache, `${version}|summary`, () => IdmsApi.getChapterReview<ChapterReviewSummary>(documentId, chapterId, subjectId));
  if (data && data !== last) setLast(data);
  // While a change is being read back, the review stays on screen instead of collapsing to a spinner.
  const summary = data ?? last;
  const processing = runStatus === 'queued' || runStatus === 'running';
  const locked = busy || processing;

  const act = async (action: () => Promise<{ message?: string; data: unknown }>, plan = true) => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await action();
      if (plan) onPlan(res.data as AcademicChapterPlan);
      setMessage({ error: false, text: res.message ?? 'Saved. Apply the changes to update the chapter.' });
    } catch (e) {
      setMessage({ error: true, text: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      cache.clear();
      setRevision((r) => r + 1);
      setBusy(false);
    }
  };

  const process = (text: string) => {
    if (window.confirm(`${text}\n\nThis processes the chapter again and may use paid service and web search credits.`)) {
      void act(() => IdmsApi.processAcademicChapters(documentId, subjectId, [chapterId]));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100vw-1rem)] max-w-5xl flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="mb-0 pr-6 text-left">
          <DialogTitle className="break-words">Review extraction: {chapterName}</DialogTitle>
          <DialogDescription>
            {summary ? `${summary.chapter.subject} · ${summary.chapter.unit}${summary.run.hidden ? ' · Hidden from students' : ''}` : 'Reading saved data. Nothing is generated while this opens.'}
          </DialogDescription>
        </DialogHeader>

        {message && (
          <p role="status" className={`rounded p-2 text-xs ${message.error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
            {message.text}
          </p>
        )}
        {processing && <p className="rounded bg-sky-50 p-2 text-xs text-sky-900">The chapter is being processed. This review refreshes when it finishes.</p>}

        {!summary ? (
          <Loading error={error} />
        ) : (
          <Tabs.Root value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col gap-3">
            <Tabs.List aria-label="Review sections" className="flex shrink-0 gap-1 overflow-x-auto border-b border-slate-200">
              {TABS.map(([value, label]) => (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  className="whitespace-nowrap border-b-2 border-transparent px-2.5 pb-2 text-xs font-medium text-slate-600 hover:text-slate-900 data-[state=active]:border-indigo-600 data-[state=active]:text-indigo-700"
                >
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            <div className="min-h-48 flex-1 overflow-y-auto text-xs text-slate-700">
              <Tabs.Content value="topics">
                <TopicsTab
                  scope={scope}
                  summary={summary}
                  busy={locked}
                  onConcept={(name, action, into) => void act(() => IdmsApi.decideChapterConcept(documentId, chapterId, subjectId, name, action, into), false)}
                  onOpen={(c) => {
                    setConcept({ key: c.key, name: c.name });
                    setTab('intelligence');
                  }}
                  onClaims={(name) => {
                    setClaimsOf(name);
                    setTab('validation');
                  }}
                />
              </Tabs.Content>
              <Tabs.Content value="intelligence">
                <IntelligenceTab scope={scope} concept={concept} />
              </Tabs.Content>
              <Tabs.Content value="resources" className="space-y-2">
                {summary.can.add_source && (
                  <ChapterSourceForm busy={locked} onAdd={(source) => act(() => IdmsApi.addChapterSource(documentId, chapterId, subjectId, source))} />
                )}
                <AcademicResourcesCard documentId={documentId} />
              </Tabs.Content>
              <Tabs.Content value="validation">
                <ValidationTab
                  scope={scope}
                  summary={summary}
                  concept={claimsOf}
                  busy={locked}
                  onConceptFilter={setClaimsOf}
                  onClaim={(claimId, decision) => void act(() => IdmsApi.reviewChapterClaim(documentId, chapterId, subjectId, claimId, decision))}
                  onDecide={(decision) => void act(() => IdmsApi.reviewChapterKnowledge(documentId, chapterId, subjectId, decision))}
                />
              </Tabs.Content>
              <Tabs.Content value="diagnostics">
                <DiagnosticsTab scope={scope} />
              </Tabs.Content>
            </div>
          </Tabs.Root>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <p className="text-xs text-slate-600">
            {summary && summary.unapplied > 0 ? `${summary.unapplied} change(s) saved, not applied yet` : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            {summary && (summary.run.status === 'review' || (summary.run.status === 'completed' && summary.can.edit)) && summary.unapplied === 0 && (
              <Button size="sm" variant="outline" disabled={locked} onClick={() => process('Retry the missing content?')}>
                Retry missing content
              </Button>
            )}
            {summary?.can.apply && (
              <Button size="sm" disabled={locked} onClick={() => process('Apply the saved review changes?')}>
                Apply changes
              </Button>
            )}
            {summary?.can.publish && (
              <Button size="sm" disabled={locked} onClick={() => void act(() => IdmsApi.publishAcademicChapter(documentId, chapterId))}>
                Publish to students
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
