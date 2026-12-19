'use client';
import { AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';

export interface DurationRangeInputProps {
  minWeeks: number;
  maxWeeks: number;
  onChange: (next: { minWeeks: number; maxWeeks: number }) => void;
  unit?: string;
}

/** Dual numeric range control (e.g. min/max weeks) with inline min <= max validation. */
export function DurationRangeInput({ minWeeks, maxWeeks, onChange, unit = 'weeks' }: DurationRangeInputProps) {
  const invalid = minWeeks < 1 || maxWeeks < 1 || minWeeks > maxWeeks;
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-support font-medium text-text-secondary">Minimum ({unit})</label>
          <Input
            type="number"
            min={1}
            max={104}
            value={minWeeks}
            aria-invalid={invalid || undefined}
            onChange={(e) => onChange({ minWeeks: Math.max(1, Number(e.target.value) || 1), maxWeeks })}
          />
        </div>
        <div className="space-y-1">
          <label className="text-support font-medium text-text-secondary">Maximum ({unit})</label>
          <Input
            type="number"
            min={1}
            max={104}
            value={maxWeeks}
            aria-invalid={invalid || undefined}
            onChange={(e) => onChange({ minWeeks, maxWeeks: Math.max(1, Number(e.target.value) || 1) })}
          />
        </div>
      </div>
      {invalid && (
        <p role="alert" className="flex items-center gap-1 text-support text-danger-fg">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          Minimum {unit} must be less than or equal to maximum {unit}.
        </p>
      )}
    </div>
  );
}
