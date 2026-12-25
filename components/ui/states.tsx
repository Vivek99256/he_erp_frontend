import * as React from 'react';
import { CheckCircle2, Inbox, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

function StateShell({ icon, tone, title, description, action, className }: { icon: React.ReactNode; tone: string; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-12 text-center', className)}>
      <div className={cn('flex size-[4.5rem] items-center justify-center rounded-full', tone)}>{icon}</div>
      <div><h3 className="text-card-title text-navy">{title}</h3>{description && <p className="mx-auto mt-1 max-w-sm text-sm text-text-secondary">{description}</p>}</div>
      {action}
    </div>
  );
}
export const EmptyState = ({ title = 'Nothing here yet', description, action, icon, className }: { title?: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode; className?: string }) =>
  <StateShell className={className} tone="bg-primary-soft text-primary" icon={icon ?? <Inbox className="size-11" strokeWidth={1.5} aria-hidden />} title={title} description={description} action={action} />;
export const ErrorState = ({ title = 'Something went wrong', description = 'We could not load this data. Please try again.', onRetry, className }: { title?: string; description?: string; onRetry?: () => void; className?: string }) =>
  <StateShell className={className} tone="bg-danger/10 text-danger-fg" icon={<TriangleAlert className="size-10" strokeWidth={1.5} aria-hidden />} title={title} description={description} action={onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>} />;
export const SuccessState = ({ title, description, action, className }: { title: string; description?: string; action?: React.ReactNode; className?: string }) =>
  <StateShell className={className} tone="bg-success/10 text-success-fg" icon={<CheckCircle2 className="size-10" strokeWidth={1.5} aria-hidden />} title={title} description={description} action={action} />;
