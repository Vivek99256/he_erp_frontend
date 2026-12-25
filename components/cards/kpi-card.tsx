'use client';
import * as React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { CountUp } from '@/components/ui/count-up';
import { Sparkline } from '@/components/charts/charts';
import { cn } from '@/lib/utils';

export interface KpiCardProps { title: string; value: string; icon: React.ReactNode; trend?: number; trendLabel?: string; description?: string; sparkline?: { v: number }[]; loading?: boolean; onClick?: () => void; className?: string }

/** Compact KPI card. `trend` > 0 is rendered as up; pair the arrow + signed number so colour is never the only cue. */
export function KpiCard({ title, value, icon, trend, trendLabel = 'vs last year', description, sparkline, loading, onClick, className }: KpiCardProps) {
  if (loading) return <Card className={cn('h-[9.25rem] p-5', className)} aria-busy><div className="flex justify-between"><Skeleton className="h-4 w-24" /><Skeleton className="size-10" /></div><Skeleton className="mt-3 h-8 w-28" /><Skeleton className="mt-4 h-3 w-36" /></Card>;
  const T = trend === undefined ? Minus : trend >= 0 ? ArrowUpRight : ArrowDownRight;
  const Wrapper = onClick ? motion.button : motion.div;
  return (
    <Wrapper whileHover={{ y: -2 }} transition={{ duration: 0.2 }} onClick={onClick} {...(onClick ? { type: 'button' as const } : {})}
      className={cn('block h-[9.25rem] w-full rounded-card border border-border bg-surface p-5 text-left shadow-card transition-shadow duration-card hover:shadow-raised', onClick && 'cursor-pointer', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-text-secondary">{title}</p>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-primary [&_svg]:size-[1.375rem]" aria-hidden>{icon}</span>
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="tabular text-[2rem] font-bold leading-10 text-navy"><CountUp value={value} /></p>
        {sparkline && <div className="mb-1 w-20 shrink-0"><Sparkline data={sparkline} /></div>}
      </div>
      <div className="mt-1 flex items-center gap-2 text-support">
        {trend !== undefined && <span className={cn('inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular', trend >= 0 ? 'bg-success/10 text-success-fg' : 'bg-danger/10 text-danger-fg')}><T className="size-3" aria-hidden /><span className="sr-only">{trend >= 0 ? 'Up' : 'Down'} </span>{Math.abs(trend)}%</span>}
        <span className="truncate text-text-secondary">{description ?? trendLabel}</span>
      </div>
    </Wrapper>
  );
}
