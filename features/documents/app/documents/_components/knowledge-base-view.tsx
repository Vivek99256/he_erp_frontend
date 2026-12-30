'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/features/documents/components/ui/button';
import { IdmsApi, type ChapterKnowledge } from '../_lib/idms-api';

const COVERAGE: Record<string, string> = {
  covered: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-amber-100 text-amber-800',
  missing: 'bg-red-100 text-red-700',
};

/** What was extracted for one chapter, topic by topic, each item with the source it was copied from. */
export function KnowledgeBaseView({
  documentId,
  chapterId,
  subjectId,
  canDecide,
  canApprove,
  busy,
  onDecide,
}: {
  documentId: number;
  chapterId: number;
  subjectId: number;
  canDecide: boolean;
  canApprove: boolean;
  busy: boolean;
  onDecide: (decision: 'approve' | 'reject') => void;
}) {
  const [kb, setKb] = useState<ChapterKnowledge | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    IdmsApi.getChapterKnowledge(documentId, chapterId, subjectId)
      .then((res) => live && setKb(res.data))
      .catch((e) => live && setError(e instanceof Error ? e.message : 'Could not load the knowledge base.'));
    return () => {
      live = false;
    };
  }, [documentId, chapterId, subjectId]);

  if (error) return <p className="rounded bg-red-50 p-2 text-[11px] text-red-700">{error}</p>;
  if (!kb)
    return (
      <p className="flex items-center gap-1 text-[11px] text-slate-500">
        <Loader2 className="size-3 animate-spin" /> Loading…
      </p>
    );

  const source = (id: number) => kb.sources.find((s) => s.id === id);

  return (
    <div className="space-y-1.5 rounded border border-slate-200 bg-white p-2 text-[11px] text-slate-700">
      <p className="font-semibold text-slate-800">Curriculum coverage: {kb.coverage}%</p>
      {kb.validation?.reasons.map((reason) => (
        <p key={reason} className="text-amber-800">
          {reason}
        </p>
      ))}

      {kb.topics.map((t) => (
        <details key={t.topic} className="rounded border border-slate-100 p-1.5">
          <summary className="cursor-pointer">
            <span className="break-words font-medium">{t.topic}</span>{' '}
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${COVERAGE[t.coverage]}`}>{t.coverage}</span>
          </summary>
          {t.items.length === 0 ? (
            <p className="pt-1 text-slate-500">No source covers this topic yet. Nothing has been written in its place.</p>
          ) : (
            <ul className="space-y-1.5 pt-1">
              {t.items.map((item) => {
                const s = source(item.resource_id);
                return (
                  <li key={item.id} className="break-words">
                    <span className="font-semibold capitalize text-slate-500">{item.type}: </span>
                    {item.text}
                    <span className="block text-[10px] text-slate-500">
                      {s?.url ? (
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          {s.title}
                        </a>
                      ) : (
                        s?.title
                      )}
                      {item.page ? ` · page ${item.page}` : item.section ? ` · ${item.section}` : ''}
                      {s ? ` · ${s.licence}` : ''}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </details>
      ))}

      {canDecide && (
        <div className="flex gap-2 pt-1">
          {canApprove && (
            <Button size="sm" className="h-7 text-[11px]" disabled={busy} onClick={() => onDecide('approve')}>
              Approve knowledge base
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-7 bg-white text-[11px] text-red-700" disabled={busy} onClick={() => onDecide('reject')}>
            Reject
          </Button>
        </div>
      )}
    </div>
  );
}
