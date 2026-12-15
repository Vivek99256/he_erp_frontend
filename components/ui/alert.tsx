import * as React from 'react';
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva('flex gap-3 rounded-card border p-4 text-sm', {
  variants: { variant: {
    info: 'border-info/30 bg-info/5 text-info-fg', success: 'border-success/30 bg-success/5 text-success-fg',
    warning: 'border-warning/30 bg-warning/5 text-warning-fg', danger: 'border-danger/30 bg-danger/5 text-danger-fg' } },
  defaultVariants: { variant: 'info' },
});
const icons = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle };
export function Alert({ variant = 'info', title, children, className }: { title?: string; children?: React.ReactNode; className?: string } & VariantProps<typeof alertVariants>) {
  const Icon = icons[variant ?? 'info'];
  return (
    <div role={variant === 'danger' ? 'alert' : 'status'} className={cn(alertVariants({ variant }), className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div>{title && <p className="font-semibold">{title}</p>}{children && <div className={cn(title && 'mt-0.5', 'text-foreground/80')}>{children}</div>}</div>
    </div>
  );
}
