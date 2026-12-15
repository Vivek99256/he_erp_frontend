'use client';
import * as P from '@radix-ui/react-popover';
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Popover = P.Root; export const PopoverTrigger = P.Trigger; export const PopoverAnchor = P.Anchor;
export const PopoverContent = React.forwardRef<React.ElementRef<typeof P.Content>, React.ComponentPropsWithoutRef<typeof P.Content>>(({ className, align = 'start', sideOffset = 6, ...p }, ref) => (
  <P.Portal><P.Content ref={ref} align={align} sideOffset={sideOffset} className={cn('z-[60] rounded-card border border-border bg-surface p-3 shadow-overlay outline-none duration-card animate-in fade-in-0 zoom-in-95', className)} {...p} /></P.Portal>
));
PopoverContent.displayName = 'PopoverContent';
