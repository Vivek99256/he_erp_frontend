'use client';
import * as A from '@radix-ui/react-accordion';
import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
export const Accordion = A.Root;
export const AccordionItem = React.forwardRef<React.ElementRef<typeof A.Item>, React.ComponentPropsWithoutRef<typeof A.Item>>(({ className, ...p }, ref) => <A.Item ref={ref} className={cn('border-b border-border last:border-0', className)} {...p} />);
AccordionItem.displayName = 'AccordionItem';
export const AccordionTrigger = React.forwardRef<React.ElementRef<typeof A.Trigger>, React.ComponentPropsWithoutRef<typeof A.Trigger>>(({ className, children, ...p }, ref) => (
  <A.Header><A.Trigger ref={ref} className={cn('flex w-full items-center justify-between py-3 text-left text-sm font-semibold text-foreground hover:text-primary [&[data-state=open]>svg]:rotate-180', className)} {...p}>{children}<ChevronDown className="size-4 text-text-secondary transition-transform duration-card" aria-hidden /></A.Trigger></A.Header>
));
AccordionTrigger.displayName = 'AccordionTrigger';
export const AccordionContent = ({ className, children, ...p }: React.ComponentPropsWithoutRef<typeof A.Content>) => <A.Content className="overflow-hidden text-sm text-text-secondary data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" {...p}><div className={cn('pb-4', className)}>{children}</div></A.Content>;
