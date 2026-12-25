'use client';
import * as React from 'react';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useLive } from '@/hooks/use-live';
import { LiveError } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';

export type Errors = Record<string, string>;

/** Live query of this module: scoped by institute and year, never served stale. */
export function useSetupQuery<T>(key: QueryKey, fn: () => Promise<T>, enabled = true) {
  const { ready, institute_id, syear } = useLive();
  const q = useQuery({ queryKey: ['live', 'setup', ...key, institute_id, syear], queryFn: fn, enabled: ready && enabled, staleTime: 0, retry: false });
  return { ...q, ready };
}

export function useRefresh() {
  const qc = useQueryClient();
  return (name: string) => qc.invalidateQueries({ queryKey: ['live', 'setup', name] });
}

/** Field errors of a refused save, first message per field. */
export const fieldErrors = (err: unknown): Errors =>
  (err instanceof LiveError && err.fields ? Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])) : {});

/** Saving state plus field errors for a form. `submit` returns true when the server accepted the save. */
export function useSave() {
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Errors>({});
  const submit = async (fn: () => Promise<{ message: string }>, done = 'Saved') => {
    setSaving(true);
    setErrors({});
    try {
      toast.success(done, (await fn()).message);
      return true;
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error('Not saved', (err as Error).message);
      return false;
    } finally { setSaving(false); }
  };
  return { saving, errors, setErrors, submit };
}

/** Opens a file the server sent as base64 in a new tab. */
export function openBase64(mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(content), (c) => c.charCodeAt(0))], { type: mime }));
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
