'use client';

import { useState } from 'react';
import { Button } from '@/features/documents/components/ui/button';
import {
  IdmsApi,
  type ChapterClaim,
  type ChapterDiagnostics,
  type ChapterEvidence,
  type ChapterReviewSummary,
  type Paged,
  type ReviewConceptDetail,
  type ReviewConceptRow,
} from '../_lib/idms-api';
import { Loading, Pager, Quote, Row, useCached, type ReviewCache } from './chapter-review-shared';
import { intelligenceItemText } from './textbook-concept-intelligence';

/** What every tab needs to fetch its own part. */
export type ReviewScope = { documentId: number; chapterId: number; subjectId: number; cache: ReviewCache; version: string };

export type ConceptAction = (name: string, action: 'include' | 'exclude' | 'merge', into?: string) => void;

function usePart<T>(scope: ReviewScope, part: string, query: Record<string, string | number> = {}) {
  return useCached<T>(scope.cache, `${scope.version}|${part}|${JSON.stringify(query)}`, () =>
    IdmsApi.getChapterReview<T>(scope.documentId, scope.chapterId, scope.subjectId, part, query),
  );
}

const COVERAGE: Record<string, string> = {
  covered: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-amber-100 text-amber-800',
  missing: 'bg-red-100 text-red-700',
};

/* ---------------------------------------------------------------- Topics & Concepts */

type TopicsProps = {
  scope: ReviewScope;
  summary: ChapterReviewSummary;
  busy: boolean;
  onConcept: ConceptAction;
  onOpen: (concept: { key: string; name: string }) => void;
  onClaims: (concept: string) => void;
};

function Concepts({ index, scope, summary, busy, onConcept, onOpen, onClaims }: TopicsProps & { index: number }) {
  const { data, error } = usePart<{ concepts: ReviewConceptRow[] }>(scope, `topics/${index}`);
  if (!data) return <Loading error={error} />;
  if (data.concepts.length === 0) return <p className="text-slate-500">No concept has been made for this topic yet.</p>;
  const editable = summary.can.edit && !busy;

  return (
    <ul className="divide-y divide-slate-100">
      {data.concepts.map((c) => (
        <li key={c.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <label className="flex min-w-0 flex-1 basis-56 items-start gap-1.5">
            <input
              type="checkbox"
              checked={!c.excluded && !c.merge_into}
              disabled={!editable}
              aria-label={`Include ${c.name}`}
              onChange={(e) => onConcept(c.name, e.target.checked ? 'include' : 'exclude')}
            />
            <span className={`break-words font-medium ${c.excluded || c.merge_into ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{c.name}</span>
          </label>
          {!c.verified && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700">Incomplete</span>}
          <span className="text-[11px] text-slate-600">
            {c.filled}/{c.total} sections
          </span>
          {c.open_claims > 0 && (
            <button type="button" className="text-[11px] font-medium text-amber-800 underline" onClick={() => onClaims(c.name)}>
              Review {c.open_claims} claim(s)
            </button>
          )}
          {summary.can.edit && (
            <select
              aria-label={`Merge ${c.name} into another concept`}
              value={c.merge_into ?? ''}
              disabled={!editable}
              onChange={(e) => (e.target.value ? onConcept(c.name, 'merge', e.target.value) : onConcept(c.name, 'include'))}
              className="max-w-44 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px]"
            >
              <option value="">Not merged</option>
              {summary.concept_names
                .filter((n) => n !== c.name)
                .map((n) => (
                  <option key={n} value={n}>
                    Merge into {n}
                  </option>
                ))}
            </select>
          )}
          <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" onClick={() => onOpen(c)}>
            Open
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function TopicsTab(props: TopicsProps) {
  const { summary, busy, onConcept } = props;
  const set = [...summary.excluded.map((name) => ({ name, text: `${name}: left out` })), ...summary.merged.map((m) => ({ name: m.from, text: `${m.from}: merged into ${m.into}` }))];

  return (
    <div className="space-y-2">
      {set.length > 0 && (
        <ul className="space-y-1 rounded border border-amber-200 bg-amber-50 p-2">
          {set.map((s) => (
            <li key={s.name} className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-words">{s.text}</span>
              {summary.can.edit && (
                <Button size="sm" variant="outline" className="h-6 bg-white text-[10px]" disabled={busy} onClick={() => onConcept(s.name, 'include')}>
                  Undo
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {summary.topics.length === 0 && <p className="text-slate-500">This chapter has no topics.</p>}
      {summary.topics.map((t) => (
        <Row
          key={t.index}
          title={
            <>
              <span className="min-w-0 flex-1 break-words font-semibold text-slate-900">{t.name}</span>
              {t.coverage && <span className={`rounded-full px-2 py-0.5 text-[10px] ${COVERAGE[t.coverage]}`}>{t.coverage}</span>}
              <span className="text-[11px] text-slate-500">
                {t.concepts} concept(s)
              </span>
            </>
          }
        >
          {() => <Concepts {...props} index={t.index} />}
        </Row>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Concept Intelligence */

export function IntelligenceTab({ scope, concept }: { scope: ReviewScope; concept: { key: string; name: string } | null }) {
  if (!concept) return <p className="text-slate-500">Open a concept in Topics &amp; Concepts to see its intelligence sections.</p>;
  return <Sections key={concept.key} scope={scope} concept={concept} />;
}

function Sections({ scope, concept }: { scope: ReviewScope; concept: { key: string; name: string } }) {
  const { data, error } = usePart<ReviewConceptDetail>(scope, 'concept', { key: concept.key });
  if (!data) return <Loading error={error} />;

  return (
    <div className="space-y-2">
      <h3 className="break-words text-sm font-semibold text-slate-900">{data.name}</h3>
      {data.sections.map((s) => {
        const applicable = s.items.filter((i) => i.status !== 'not_applicable');
        return (
          <Row
            key={s.key}
            title={
              <>
                <span className="flex-1 font-medium text-slate-800">{s.label.replace(/^AI /, '')}</span>
                <span className={`text-[11px] ${applicable.length ? 'text-slate-500' : 'text-amber-800'}`}>
                  {applicable.length ? `${applicable.length} item(s)` : s.items.length ? 'Not applicable' : 'Empty'}
                </span>
              </>
            }
          >
            {() =>
              s.items.length === 0 ? (
                <p className="text-slate-500">Nothing supported by the sources yet.</p>
              ) : (
                <ul className="list-disc space-y-1.5 pl-4">
                  {s.items.map((item, n) => {
                    return (
                      <li key={n} className="whitespace-pre-wrap break-words">
                        {item.status === 'not_applicable' ? String(item.basis ?? 'Not applicable') : intelligenceItemText(item)}
                      </li>
                    );
                  })}
                </ul>
              )
            }
          </Row>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- Validation & Evidence */

function Claims({
  scope,
  concept,
  canEdit,
  busy,
  onClaim,
}: {
  scope: ReviewScope;
  concept: string | null;
  canEdit: boolean;
  busy: boolean;
  onClaim: (claimId: string, decision: 'approve' | 'reject') => void;
}) {
  const [openOnly, setOpenOnly] = useState(true);
  const [page, setPage] = useState(1);
  const { data, error } = usePart<Paged<ChapterClaim>>(scope, 'claims', { page, ...(openOnly ? { open: 1 } : {}), ...(concept ? { concept } : {}) });

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-1.5">
        <input
          type="checkbox"
          checked={openOnly}
          onChange={(e) => {
            setOpenOnly(e.target.checked);
            setPage(1);
          }}
        />
        Only claims waiting for a decision
      </label>
      {!data ? (
        <Loading error={error} />
      ) : data.total === 0 ? (
        <p className="text-slate-500">No claim to show.</p>
      ) : (
        <>
          <ul className="space-y-2">
            {data.data.map((c, i) => (
              <li key={`${c.id}-${i}`} className="space-y-1 break-words rounded border border-slate-100 p-2">
                <p className="text-[11px] text-slate-500">{c.concept}</p>
                <p>
                  <span className={c.decision === 'reject' ? 'text-slate-400 line-through' : ''}>{c.text}</span>
                </p>
                {(c.status === 'needs_review' || c.status === 'conflict') && c.reason && <p className="text-[11px] text-amber-800">{c.reason}</p>}
                {c.evidence.map((e, n) => (
                  <Quote key={n} source={e} />
                ))}
                {c.conflict && (
                  <div className="text-red-700">
                    Against it: {c.conflict.why}
                    <Quote source={c.conflict} />
                  </div>
                )}
                {c.decision && <p className="text-[11px] text-slate-500">{c.decision === 'approve' ? 'Approved by a reviewer' : 'Removed by a reviewer'}</p>}
                {canEdit && !c.decision && (c.status === 'needs_review' || c.status === 'conflict') && (
                  <div className="flex gap-2">
                    {c.can_approve && (
                      <Button size="sm" className="h-7 text-[11px]" disabled={busy} onClick={() => onClaim(c.id, 'approve')}>
                        Approve
                      </Button>
                    )}
                    <Button size="sm" variant="outline" className="h-7 bg-white text-[11px] text-red-700" disabled={busy} onClick={() => onClaim(c.id, 'reject')}>
                      Remove
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pager page={data.page} last={data.last_page} total={data.total} onPage={setPage} />
        </>
      )}
    </div>
  );
}

function Evidence({ scope, index }: { scope: ReviewScope; index: number }) {
  const [page, setPage] = useState(1);
  const { data, error } = usePart<ChapterEvidence>(scope, `evidence/${index}`, { page });
  if (!data) return <Loading error={error} />;
  if (data.total === 0) return <p className="text-slate-500">No source covers this topic yet. Nothing has been written in its place.</p>;

  return (
    <>
      <ul className="space-y-2">
        {data.data.map((item) => {
          const source = data.sources.find((s) => s.id === item.resource_id);
          return (
            <li key={item.id} className="break-words">
              <span className="font-semibold capitalize text-slate-500">{item.type}: </span>
              {item.text}
              <span className="block text-[11px] text-slate-500">
                {source?.url ? (
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                    {source.title}
                  </a>
                ) : (
                  source?.title
                )}
                {item.page ? ` · page ${item.page}` : item.section ? ` · ${item.section}` : ''}
                {source ? ` · ${source.licence}` : ''}
              </span>
            </li>
          );
        })}
      </ul>
      <Pager page={data.page} last={data.last_page} total={data.total} onPage={setPage} />
    </>
  );
}

export function ValidationTab({
  scope,
  summary,
  concept,
  busy,
  onConceptFilter,
  onClaim,
  onDecide,
}: {
  scope: ReviewScope;
  summary: ChapterReviewSummary;
  /** Claims of one concept only; null shows all. */
  concept: string | null;
  busy: boolean;
  onConceptFilter: (concept: string | null) => void;
  onClaim: (claimId: string, decision: 'approve' | 'reject') => void;
  onDecide: (decision: 'approve' | 'reject') => void;
}) {
  const kb = summary.knowledge;

  return (
    <div className="space-y-3">
      {!kb ? (
        <p className="text-slate-500">No knowledge base has been built for this chapter yet.</p>
      ) : (
        <div className="space-y-1">
          <p className="font-semibold text-slate-800">Curriculum coverage: {kb.coverage}%</p>
          {kb.blockers.map((b) => (
            <p key={b} className="break-words text-amber-800">
              {b}
            </p>
          ))}
          {!kb.complete && <p className="text-slate-600">Not available for publishing or content generation until every topic is covered and checked.</p>}
        </div>
      )}
      {summary.can.decide_knowledge && (
        <div className="flex flex-wrap gap-2">
          {summary.can.approve_knowledge && (
            <Button size="sm" className="h-7 text-[11px]" disabled={busy} onClick={() => onDecide('approve')}>
              Approve knowledge base
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-7 bg-white text-[11px] text-red-700" disabled={busy} onClick={() => onDecide('reject')}>
            Reject knowledge base
          </Button>
        </div>
      )}

      <h3 className="font-semibold text-slate-800">
        Claims · {summary.open_claims} waiting
        {concept && (
          <button type="button" className="ml-2 text-[11px] font-normal text-indigo-700 underline" onClick={() => onConceptFilter(null)}>
            {concept} only · show all concepts
          </button>
        )}
      </h3>
      <Claims key={concept ?? ''} scope={scope} concept={concept} canEdit={summary.can.edit} busy={busy} onClaim={onClaim} />

      <h3 className="font-semibold text-slate-800">Evidence by topic</h3>
      {summary.topics.map((t) => (
        <Row key={t.index} title={<span className="break-words font-medium">{t.name}</span>}>
          {() => <Evidence scope={scope} index={t.index} />}
        </Row>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Processing Diagnostics */

export function DiagnosticsTab({ scope }: { scope: ReviewScope }) {
  const { data, error } = usePart<ChapterDiagnostics>(scope, 'diagnostics');
  if (!data) return <Loading error={error} />;
  const missing = Object.entries(data.missing);

  return (
    <div className="space-y-2">
      <Row title={<span className="font-medium">Run log · {data.attempts} attempt(s)</span>}>
        {() => (
          <>
            <p>
              {(data.duration_ms / 1000).toFixed(1)} s · {data.tokens.toLocaleString('en-IN')} tokens
            </p>
            {data.error && <p className="break-words text-red-700">{data.error}</p>}
            <ul className="space-y-1">
              {data.steps.map((s) => (
                <li key={s.name} className="break-words">
                  <span className="font-medium">{s.name.replace(/_/g, ' ')}</span>: {s.status ?? '–'} · {s.attempts} run(s) · {s.tokens.toLocaleString('en-IN')} tokens ·{' '}
                  {(s.ms / 1000).toFixed(1)} s{s.credits > 0 ? ` · ${s.credits} search credit(s)` : ''}
                  {s.note && <span className="block text-slate-500">{s.note.replace(/Checked by Gemini\./g, 'Sources checked.').replace(/Gemini/g, 'the checking service').replace(/, \d+ kept as draft/, '').replace(/ \d+ claim\(s\) (are pending verification|need review or a better source)\./g, '').replace(/ \d+ unsupported statement\(s\)[^.]*\./, '')}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </Row>
      <Row title={<span className="font-medium">Rejected resources · {data.rejected.length}</span>}>
        {() => (
          <ul className="list-disc space-y-1 pl-4">
            {data.rejected.map((r) => (
              <li key={r.url} className="break-words">
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">
                  {r.title}
                </a>
                : {r.reason}
              </li>
            ))}
          </ul>
        )}
      </Row>
      <Row title={<span className="font-medium">Missing sections · {missing.length} concept(s)</span>}>
        {() => (
          <ul className="space-y-1">
            {missing.map(([concept, sections]) => (
              <li key={concept} className="break-words">
                {concept}: {sections.join(', ')}
              </li>
            ))}
          </ul>
        )}
      </Row>
      <Row title={<span className="font-medium">Errors · {data.errors.length}</span>}>
        {() => (
          <ul className="list-disc space-y-1 pl-4">
            {data.errors.map((e) => (
              <li key={e} className="break-words">
                {e}
              </li>
            ))}
          </ul>
        )}
      </Row>
    </div>
  );
}
