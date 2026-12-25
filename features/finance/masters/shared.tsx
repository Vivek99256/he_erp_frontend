'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useLive } from '@/hooks/use-live';
import { fetchFeesMasterLookups } from '@/services/fees-masters';

export type CustomProps = { label?: string };

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((label, i) => ({ value: String(i + 1), label }));

/** Accepts a plain month number (6) or the ERP's month+year id ("62026" -> "Jun 2026"). */
export const monthLabel = (m?: number | string | null) => {
  const raw = String(m ?? '');
  if (raw.length >= 5) {
    const month = Number(raw.slice(0, -4));
    const name = MONTHS[month - 1]?.label.slice(0, 3);
    if (name) return `${name} ${raw.slice(-4)}`;
  }
  return MONTHS.find((x) => x.value === raw)?.label ?? `Month ${raw || '-'}`;
};

export function useMasterLookups() {
  const { ready, institute_id, syear } = useLive();
  return useQuery({
    queryKey: ['live', 'fees-master-lookups', institute_id, syear],
    queryFn: fetchFeesMasterLookups,
    enabled: ready,
    staleTime: 60_000,
  });
}

export function TableShell({
  loading,
  empty,
  emptyText,
  children,
}: {
  loading: boolean;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      {loading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : empty ? (
        <p className="p-8 text-center text-sm text-text-secondary">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">{children}</div>
      )}
    </Card>
  );
}

/** Row delete for the fees masters: asks first, because the record is removed for everyone at once. */
export function DeleteButton({ what, onConfirm }: { what: string; onConfirm: () => Promise<void> | void }) {
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const run = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { setBusy(false); setOpen(false); }
  };
  return (
    <>
      <Button size="sm" variant="ghost" aria-label={`Delete ${what}`} onClick={() => setOpen(true)}><Trash2 className="size-3.5 text-danger-fg" /></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Delete this ${what}?`} size="sm">
          <p className="text-sm text-text-secondary">This cannot be undone.</p>
          <div className="mt-4 flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="button" variant="destructive" loading={busy} onClick={run}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
