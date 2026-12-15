'use client';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToastStore, type ToastVariant } from '@/stores/toast-store';
import { cn } from '@/lib/utils';

const icon: Record<ToastVariant, React.ReactNode> = {
  success: <CheckCircle2 className="size-5 text-success" aria-hidden />, error: <XCircle className="size-5 text-danger" aria-hidden />,
  info: <Info className="size-5 text-info" aria-hidden />, warning: <AlertTriangle className="size-5 text-warning" aria-hidden />,
};
/** Toasts announce via aria-live; errors are assertive. */
export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100vw-32px)] max-w-sm flex-col gap-2" role="region" aria-label="Notifications">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.2 }}
            role={t.variant === 'error' ? 'alert' : 'status'} className={cn('pointer-events-auto flex items-start gap-3 rounded-card border border-border bg-surface p-4 shadow-overlay')}>
            {icon[t.variant]}
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-foreground">{t.title}</p>{t.description && <p className="text-support text-text-secondary">{t.description}</p>}</div>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="rounded-control p-1 text-text-secondary hover:bg-primary-soft hover:text-primary"><X className="size-4" /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
