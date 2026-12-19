'use client';
import { AlertCircle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { EvaluationComponentRule } from '@/services/internships';

export interface WeightageRubricBuilderProps {
  components: EvaluationComponentRule[];
  onChange: (next: EvaluationComponentRule[]) => void;
}

/** Policy-driven evaluation component & rubric weightage builder validating total === 100%. */
export function WeightageRubricBuilder({ components, onChange }: WeightageRubricBuilderProps) {
  const total = components.reduce((sum, c) => sum + (Number(c.weightage) || 0), 0);
  const valid = Math.abs(total - 100) < 0.01 && components.length > 0;

  const updateAt = (idx: number, patch: Partial<EvaluationComponentRule>) => {
    onChange(components.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const addComponent = () => {
    const remaining = Math.max(5, Math.round(100 - total));
    const idx = components.length + 1;
    onChange([
      ...components,
      {
        key: `component_${idx}_${Date.now().toString().slice(-3)}`,
        label: `Component ${idx}`,
        evaluator: 'faculty',
        weightage: remaining,
        criteria: ['Performance & quality'],
      },
    ]);
  };

  const removeAt = (idx: number) => {
    if (components.length <= 1) return;
    onChange(components.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-foreground">Evaluation components & weightage</span>
          <Badge variant={valid ? 'success' : 'danger'} className="gap-1 tabular">
            {valid ? <CheckCircle2 className="size-3" /> : <AlertCircle className="size-3" />}
            Total: {total}%
          </Badge>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addComponent}>
          <Plus className="size-3.5" />
          Add component
        </Button>
      </div>

      <div className="space-y-2">
        {components.map((comp, idx) => (
          <div key={comp.key} className="grid grid-cols-1 items-center gap-2 rounded-control border border-border bg-background/60 p-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <Input
                aria-label={`Component ${idx + 1} label`}
                value={comp.label}
                placeholder="Component title"
                onChange={(e) => updateAt(idx, { label: e.target.value })}
              />
            </div>
            <div className="sm:col-span-4">
              <Select
                aria-label={`Evaluator for ${comp.label}`}
                value={comp.evaluator}
                onValueChange={(v) => updateAt(idx, { evaluator: v as EvaluationComponentRule['evaluator'] })}
                options={[
                  { value: 'faculty', label: 'Faculty mentor' },
                  { value: 'industry', label: 'Industry mentor' },
                  { value: 'panel', label: 'Viva / Review panel' },
                ]}
              />
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <Input
                type="number"
                min={1}
                max={100}
                aria-label={`Weightage for ${comp.label}`}
                value={comp.weightage}
                onChange={(e) => updateAt(idx, { weightage: Math.max(0, Number(e.target.value) || 0) })}
              />
              <span className="text-support text-text-secondary">%</span>
            </div>
            <div className="flex justify-end sm:col-span-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={components.length <= 1}
                aria-label={`Remove ${comp.label}`}
                onClick={() => removeAt(idx)}
              >
                <Trash2 className="size-4 text-danger-fg" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {!valid && (
        <p role="alert" className="flex items-center gap-1 text-support text-danger-fg">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          Weightages must add up to exactly 100% before saving (currently {total}%).
        </p>
      )}
    </div>
  );
}
