'use client';
import * as D from '@radix-ui/react-dropdown-menu';
import * as React from 'react';
import { cn } from '@/lib/utils';
export const DropdownMenu = D.Root; export const DropdownMenuTrigger = D.Trigger; export const DropdownMenuGroup = D.Group; export const DropdownMenuSub = D.Sub;
export const DropdownMenuContent = React.forwardRef<React.ElementRef<typeof D.Content>, React.ComponentPropsWithoutRef<typeof D.Content>>(({ className, sideOffset = 6, align = 'end', ...p }, ref) => (
  <D.Portal><D.Content ref={ref} sideOffset={sideOffset} align={align} className={cn('z-[60] min-w-[12.5rem] rounded-card border border-border bg-surface p-1.5 shadow-overlay duration-card animate-in fade-in-0 zoom-in-95', className)} {...p} /></D.Portal>
));
DropdownMenuContent.displayName = 'DropdownMenuContent';
export const DropdownMenuItem = React.forwardRef<React.ElementRef<typeof D.Item>, React.ComponentPropsWithoutRef<typeof D.Item> & { destructive?: boolean }>(({ className, destructive, ...p }, ref) => (
  <D.Item ref={ref} className={cn('flex cursor-pointer select-none items-center gap-2 rounded-control px-2.5 py-2 text-sm outline-none transition-colors [&_svg]:size-4 [&_svg]:text-text-secondary data-[disabled]:pointer-events-none data-[disabled]:opacity-50', destructive ? 'text-danger-fg data-[highlighted]:bg-danger/10 [&_svg]:text-danger-fg' : 'text-foreground data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary', className)} {...p} />
));
DropdownMenuItem.displayName = 'DropdownMenuItem';
export const DropdownMenuCheckboxItem = React.forwardRef<React.ElementRef<typeof D.CheckboxItem>, React.ComponentPropsWithoutRef<typeof D.CheckboxItem>>(({ className, children, ...p }, ref) => (
  <D.CheckboxItem ref={ref} className={cn('relative flex cursor-pointer select-none items-center rounded-control py-2 pl-8 pr-2.5 text-sm outline-none data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary', className)} {...p}>
    <span className="absolute left-2.5 flex size-4 items-center justify-center"><D.ItemIndicator><svg viewBox="0 0 16 16" className="size-3.5 text-primary" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 8.5l3.2 3L13 4.5" /></svg></D.ItemIndicator></span>{children}
  </D.CheckboxItem>
));
DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem';
export const DropdownMenuLabel = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof D.Label>) => <D.Label className={cn('px-2.5 py-1.5 text-support font-medium text-text-secondary', className)} {...p} />;
export const DropdownMenuSeparator = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof D.Separator>) => <D.Separator className={cn('-mx-1.5 my-1.5 h-px bg-border', className)} {...p} />;
