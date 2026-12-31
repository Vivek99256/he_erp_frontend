'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/features/documents/components/ui/button';
import type { ClaimSource, VerificationStatus } from '../_lib/idms-api';

export const VERIFICATION: Record<VerificationStatus, { label: string; style: string }> = {
  source_verified: { label: 'Source Verified', style: 'bg-emerald-100 text-emerald-800' },
  cross_verified: { label: 'Cross-verified', style: 'bg-emerald-200 text-emerald-900' },
  ai_derived: { label: 'Unverified', style: 'bg-violet-100 text-violet-800' },
  needs_review: { label: 'Needs Review', style: 'bg-amber-100 text-amber-800' },
  conflict: { label: 'Conflict', style: 'bg-red-100 text-red-700' },
  official_curriculum: { label: 'Official Curriculum', style: 'bg-sky-100 text-sky-800' },
  pending_verification: { label: 'Pending Verification', style: 'bg-slate-100 text-slate-700' },
};

/** Answers already fetched while one review is open, so switching tabs or reopening a row asks for nothing again. */
export type ReviewCache = Map<string, unknown>;

export function useCached<T>(cache: ReviewCache, key: string, load: () => Promise<T>) {
  const [, setTick] = useState(0);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const value = cache.get(key) as Promise<T> | T | undefined;

  useEffect(() => {
    let live = true;
    let pending = cache.get(key);
    if (pending === undefined) {
      pending = load().then(
        (data) => {
          cache.set(key, data);
          return data;
        },
        (e) => {
          cache.delete(key);
          throw e;
        },
      );
      cache.set(key, pending);
    }
    if (pending instanceof Promise) {
      pending.then(
        () => live && setTick((t) => t + 1),
        (e) => live && setFailed({ key, message: e instanceof Error ? e.message : 'Could not load.' }),
      );
    }
    return () => {
      live = false;
    };
    // The key names what is loaded; a new function for the same key is the same request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cache, key]);

  return { data: value instanceof Promise ? undefined : value, error: failed?.key === key ? failed.message : null };
}

export function Loading({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="rounded bg-red-50 p-2 text-xs text-red-700">
      {error}
    </p>
  ) : (
    <p className="flex items-center gap-1 text-xs text-slate-500" aria-busy="true">
      <Loader2 className="size-3 animate-spin" /> Loading…
    </p>
  );
}

/** A collapsible row; its content is mounted only once it is open. */
export function Row({ title, defaultOpen = false, children }: { title: ReactNode; defaultOpen?: boolean; children: () => ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const Chevron = open ? ChevronDown : ChevronRight;
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <Chevron className="size-4 shrink-0 text-slate-500" aria-hidden="true" />
        {title}
      </button>
      {open && <div className="space-y-2 border-t border-slate-100 p-3">{children()}</div>}
    </section>
  );
}

export function Pager({ page, last, total, onPage }: { page: number; last: number; total: number; onPage: (page: number) => void }) {
  if (last <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
      <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page} of {last} · {total} in all
      </span>
      <Button size="sm" variant="outline" className="h-7 bg-white text-[11px]" disabled={page >= last} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}

/** Where a statement comes from: the source, its page and the words that carry it. */
export function Quote({ source }: { source: ClaimSource }) {
  return (
    <span className="block border-l-2 border-slate-200 pl-1.5 text-[11px] text-slate-500">
      “{source.quote}”{' '}
      {source.url ? (
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
          {source.title}
        </a>
      ) : (
        source.title
      )}
      {source.page ? ` · page ${source.page}` : ''}
    </span>
  );
}
