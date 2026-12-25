'use client';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LifecycleStage } from '@/services/internships';

const STAGES: { key: LifecycleStage; label: string }[] = [
  { key: 'allocated', label: 'Allocated' },
  { key: 'joined', label: 'Joined' },
  { key: 'ongoing', label: 'Ongoing' },
  { key: 'under_evaluation', label: 'Under evaluation' },
  { key: 'completed', label: 'Completed' },
];

/** Visualizes the 5-stage internship lifecycle (allocated -> joined -> ongoing -> under evaluation -> completed). */
export function LifecycleStepper({ status }: { status: LifecycleStage }) {
  const activeIdx = Math.max(0, STAGES.findIndex((s) => s.key === status));
  return (
    <ol aria-label="Internship lifecycle" className="flex flex-wrap items-center gap-2">
      {STAGES.map((stage, idx) => {
        const done = idx < activeIdx || (status === 'completed' && idx === activeIdx);
        const current = idx === activeIdx && status !== 'completed';
        return (
          <li key={stage.key} className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-support font-semibold transition-colors',
                done
                  ? 'border-success/30 bg-success-soft text-success-fg'
                  : current
                    ? 'border-primary/40 bg-primary-soft text-primary'
                    : 'border-border bg-background text-text-secondary',
              )}
            >
              <span className="flex size-4 items-center justify-center rounded-full bg-surface text-[0.6875rem] font-bold">
                {done ? <Check className="size-3" /> : idx + 1}
              </span>
              {stage.label}
            </span>
            {idx < STAGES.length - 1 && <span className="hidden h-px w-4 bg-border sm:block" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
