'use client';
import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LiveError } from '@/lib/api/live';
import { toast } from '@/stores/toast-store';

export const ALL = 'all';

export const TEXTAREA = 'w-full rounded-control border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-muted focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 aria-[invalid=true]:border-danger disabled:bg-background disabled:text-text-secondary';

export type Errors = Record<string, string>;

/** Puts the server's field errors into the form and tells the user. */
export function saveFailed(err: unknown, setErrors: (e: Errors) => void, title = 'Not saved') {
  if (err instanceof LiveError && err.fields) setErrors(Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0]])));
  toast.error(title, (err as Error).message);
}

export const StatusBadge = ({ status }: { status: string }) => (
  <Badge variant={status === 'COMPLETE' ? 'success' : 'warning'}>{status === 'COMPLETE' ? 'Complete' : 'Pending'}</Badge>
);

/** For actions that change many records: the user types the phrase the server asked for, then confirms. */
export function ConfirmPhrase({ open, title, phrase, confirmLabel, onClose, onConfirm, children }: {
  open: boolean; title: string; phrase: string; confirmLabel: string; onClose: () => void; onConfirm: (typed: string) => Promise<void>; children: React.ReactNode;
}) {
  const [typed, setTyped] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { if (open) setTyped(''); }, [open, phrase]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent title={title} size="md">
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          if (typed !== phrase || busy) return;
          setBusy(true);
          try { await onConfirm(typed); } finally { setBusy(false); }
        }}>
          <div className="space-y-2 text-sm text-foreground">{children}</div>
          <Field label={`Type ${phrase} to confirm`}>
            {(a) => <Input {...a} autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Field>
          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="destructive" loading={busy} disabled={typed !== phrase}>{confirmLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
