'use client';
import * as P from '@radix-ui/react-progress';
import { cn } from '@/lib/utils';
const tones = { primary: 'bg-primary', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' } as const;
export function Progress({ value, tone = 'primary', label, className }: { value: number; tone?: keyof typeof tones; label?: string; className?: string }) {
  return (
    <P.Root value={Math.min(100, Math.max(0, value))} aria-label={label} className={cn('relative h-2 w-full overflow-hidden rounded-full bg-primary-soft', className)}>
      <P.Indicator className={cn('h-full origin-left animate-bar-grow rounded-full transition-all duration-500', tones[tone])} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </P.Root>
  );
}
