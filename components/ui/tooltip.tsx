'use client';
import * as T from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';
export const TooltipProvider = T.Provider;
export function Tooltip({ content, children, side = 'bottom' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className={cn('z-[70] rounded-control bg-navy px-2.5 py-1.5 text-support text-primary-foreground shadow-overlay animate-in fade-in-0 zoom-in-95')}>{content}</T.Content>
      </T.Portal>
    </T.Root>
  );
}
