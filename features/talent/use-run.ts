'use client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from '@/stores/toast-store';

/** Runs a write, shows what happened and reloads the lists named. */
export function useRunAndReload(keys: string[]) {
  const qc = useQueryClient();
  return async (action: () => Promise<{ message: string }>) => {
    try {
      toast.success((await action()).message);
      keys.forEach((k) => qc.invalidateQueries({ queryKey: ['live', k] }));
      return true;
    } catch (e) { toast.error((e as Error).message); return false; }
  };
}
