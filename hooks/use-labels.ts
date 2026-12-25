'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { liveGet } from '@/lib/api/live';
import { useLive } from './use-live';

/**
 * Words the institute renamed in Language setting, for one menu page (its link, e.g. "add_student.index").
 * `label(key, fallback)` gives the renamed word, or the screen's own wording when nothing was renamed.
 */
export function useLabels(link: string) {
  const { ready, institute_id } = useLive();
  const q = useQuery({ queryKey: ['live', 'labels', institute_id], queryFn: () => liveGet<{ data: Record<string, Record<string, string>> }>('lookups/labels').then((r) => r.data), enabled: ready, staleTime: 5 * 60_000, retry: false });
  const map = q.data?.[link];
  return React.useCallback((key: string, fallback: string) => map?.[key] ?? fallback, [map]);
}
