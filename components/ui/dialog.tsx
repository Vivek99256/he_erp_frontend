'use client';
import * as D from '@radix-ui/react-dialog';
import * as React from 'react';
import { X } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Button } from './button';

export const Dialog = D.Root; export const DialogTrigger = D.Trigger; export const DialogClose = D.Close;

const contentVariants = cva('fixed z-[80] flex flex-col border border-border bg-surface shadow-overlay outline-none duration-modal', {
  variants: {
    kind: {
      modal: 'left-1/2 top-1/2 max-h-[90vh] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 rounded-dialog data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
      drawer: 'inset-y-0 right-0 h-full w-full rounded-l-dialog data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right',
    },
    size: { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' },
  },
  compoundVariants: [{ kind: 'drawer', size: 'sm', className: 'max-w-sm' }, { kind: 'drawer', size: 'md', className: 'max-w-md' }, { kind: 'drawer', size: 'lg', className: 'max-w-xl' }],
  defaultVariants: { kind: 'modal', size: 'md' },
});

interface ContentProps extends React.ComponentPropsWithoutRef<typeof D.Content>, VariantProps<typeof contentVariants> { title: string; description?: string; footer?: React.ReactNode; hideTitle?: boolean }

/** Accessible modal / drawer. Focus is trapped, Esc closes, title & description are wired for screen readers. */
export const DialogContent = React.forwardRef<React.ElementRef<typeof D.Content>, ContentProps>(({ className, kind, size, title, description, footer, hideTitle, children, ...p }, ref) => (
  <D.Portal>
    <D.Overlay className="fixed inset-0 z-[75] bg-navy/40 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
    <D.Content ref={ref} className={cn(contentVariants({ kind, size }), className)} aria-describedby={description ? undefined : undefined} {...p}>
      <div className={cn('flex items-start justify-between gap-4 border-b border-border px-6 py-4', hideTitle && 'sr-only')}>
        <div><D.Title className="text-section text-navy">{title}</D.Title>{description ? <D.Description className="mt-0.5 text-sm text-text-secondary">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}</div>
        <D.Close asChild><Button variant="ghost" size="icon-sm" aria-label="Close"><X /></Button></D.Close>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/60 px-6 py-3 rounded-b-dialog">{footer}</div>}
    </D.Content>
  </D.Portal>
));
DialogContent.displayName = 'DialogContent';

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel', destructive, loading, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; confirmLabel?: string; cancelLabel?: string; destructive?: boolean; loading?: boolean; onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" title={title} description={description} role="alertdialog"
        footer={<><Button variant="outline" onClick={() => onOpenChange(false)}>{cancelLabel}</Button><Button variant={destructive ? 'destructive' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
        <p className="text-sm text-text-secondary">This action will take effect immediately.</p>
      </DialogContent>
    </Dialog>
  );
}
