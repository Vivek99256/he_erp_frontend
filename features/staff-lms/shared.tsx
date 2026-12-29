'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fmtDate } from '@/lib/mock/gen';
import { fetchCertificatePdf } from '@/services/staff-lms';
import { toast } from '@/stores/toast-store';
import { Loading } from '@/features/competency/shared';
import { saveBase64 } from '@/features/talent/save-file';
import { useRunAndReload } from '@/features/talent/use-run';

/** Pieces shared by the employee LMS screens. */
export const day = (v: unknown) => (v ? fmtDate(String(v)) : '-');
export const choices = (values: string[], words: (v: string) => string) => values.map((value) => ({ value, label: words(value) }));
export const byId = (rows: { id: number; name?: string; title?: string }[]) => rows.map((r) => ({ value: String(r.id), label: r.name ?? r.title ?? '' }));
export const useLmsRun = () => useRunAndReload(['staff-lms']);

export const downloadCertificate = async (from: 'records' | 'learn/certificates', id: number) => {
  try { saveBase64(await fetchCertificatePdf(from, id)); } catch (e) { toast.error((e as Error).message); }
};

export function Tiles({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.map(([label, value]) => <Card key={label} className="p-3"><p className="text-support text-text-secondary">{label}</p><p className="text-lg font-semibold tabular text-navy">{value}</p></Card>)}
    </div>
  );
}

/** Loads one list and shows the screen once it is there. */
export function Loaded<T>({ name, load, children }: { name: string; load: () => Promise<T>; children: (data: T) => React.ReactNode }) {
  const { ready } = useLive();
  const q = useQuery({ queryKey: ['live', 'staff-lms', name], queryFn: load, enabled: ready });
  if (q.isError) return <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!q.data) return <Loading />;
  return <>{children(q.data)}</>;
}
