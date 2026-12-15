'use client';
import * as React from 'react';
import { useController, type Control, type FieldPath, type FieldValues, type ControllerRenderProps, type UseFormReturn } from 'react-hook-form';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field, type FieldControlProps } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/stores/ui-store';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';

/** Form wrapper. Density ("comfortable" | "compact") restyles every control inside via the `group/form` variant. */
export function FormLayout({ children, onSubmit, density, className }: { children: React.ReactNode; onSubmit?: React.FormEventHandler; density?: 'comfortable' | 'compact'; className?: string }) {
  const global = useUIStore((s) => s.density);
  return <form noValidate onSubmit={onSubmit} data-density={density ?? global} className={cn('group/form', className)}>{children}</form>;
}

export function FormSection({ title, description, columns = 2, children }: { title?: string; description?: string; columns?: 1 | 2 | 3; children: React.ReactNode }) {
  return (
    <section className="border-b border-border py-5 first:pt-0 last:border-0">
      {title && <div className="mb-4"><h3 className="text-card-title text-navy">{title}</h3>{description && <p className="text-support text-text-secondary">{description}</p>}</div>}
      <div className={cn('grid gap-4 group-data-[density=compact]/form:gap-3', columns === 1 && 'grid-cols-1', columns === 2 && 'grid-cols-1 md:grid-cols-2', columns === 3 && 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3')}>{children}</div>
    </section>
  );
}

/** RHF-bound field: wires label, helper, required and the validation error from form state. */
export function FormField<T extends FieldValues, N extends FieldPath<T>>({ control, name, label, required, helper, disabled, className, span, children }: {
  control: Control<T>; name: N; label: string; required?: boolean; helper?: string; disabled?: boolean; className?: string; span?: 'full';
  children: (field: ControllerRenderProps<T, N>, a: FieldControlProps) => React.ReactNode;
}) {
  const { field, fieldState } = useController({ control, name });
  return <Field label={label} required={required} helper={helper} disabled={disabled} error={fieldState.error?.message} className={cn(span === 'full' && 'md:col-span-full', className)}>{(a) => children(field, a)}</Field>;
}

export function FormActions({ sticky, submitLabel = 'Save', loading, dirty, onCancel, onReset, extra }: { sticky?: boolean; submitLabel?: string; loading?: boolean; dirty?: boolean; onCancel?: () => void; onReset?: () => void; extra?: React.ReactNode }) {
  const [confirm, setConfirm] = React.useState(false);
  return (
    <>
      <div className={cn('flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface/95 px-1 py-3 backdrop-blur', sticky && 'sticky bottom-0 z-20 -mx-4 px-4 md:-mx-6 md:px-6')}>
        {dirty && <span className="mr-auto text-support text-warning-fg" role="status">Unsaved changes</span>}
        {extra}
        {onReset && <Button type="button" variant="ghost" onClick={onReset} disabled={!dirty}>Reset</Button>}
        {onCancel && <Button type="button" variant="outline" onClick={() => (dirty ? setConfirm(true) : onCancel())}>Cancel</Button>}
        <Button type="submit" loading={loading}>{submitLabel}</Button>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} destructive title="Discard unsaved changes?" description="You have unsaved changes. If you leave now they will be lost." confirmLabel="Discard changes" cancelLabel="Keep editing" onConfirm={() => { setConfirm(false); onCancel?.(); }} />
    </>
  );
}

export function FormModal({ open, onOpenChange, title, description, dirty, onSubmit, submitLabel = 'Save', loading, children, size = 'md' }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; dirty?: boolean; onSubmit: React.FormEventHandler; submitLabel?: string; loading?: boolean; children: React.ReactNode; size?: 'sm' | 'md' | 'lg' }) {
  const [confirm, setConfirm] = React.useState(false);
  const attempt = (o: boolean) => { if (!o && dirty) setConfirm(true); else onOpenChange(o); };
  return (
    <>
      <Dialog open={open} onOpenChange={attempt}>
        <DialogContent title={title} description={description} size={size} footer={<><Button variant="outline" onClick={() => attempt(false)}>Cancel</Button><Button type="submit" form="modal-form" loading={loading}>{submitLabel}</Button></>}>
          <form id="modal-form" noValidate onSubmit={onSubmit} data-density="comfortable" className="group/form">{children}</form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} destructive title="Discard unsaved changes?" description="Closing will lose what you entered." confirmLabel="Discard" cancelLabel="Keep editing" onConfirm={() => { setConfirm(false); onOpenChange(false); }} />
    </>
  );
}

export interface WizardStep<T extends FieldValues> { id: string; title: string; description?: string; fields: FieldPath<T>[]; content: React.ReactNode }
/** Multi-step wizard: validates the current step's fields before advancing. */
export function FormWizard<T extends FieldValues>({ form, steps, onSubmit, submitLabel = 'Submit', loading, onCancel }: { form: UseFormReturn<T>; steps: WizardStep<T>[]; onSubmit: (v: T) => void; submitLabel?: string; loading?: boolean; onCancel?: () => void }) {
  const [i, setI] = React.useState(0);
  const step = steps[i]; const last = i === steps.length - 1;
  useUnsavedChanges(form.formState.isDirty);
  const next = async () => { if (await form.trigger(step.fields)) setI((x) => x + 1); };
  return (
    <FormLayout onSubmit={form.handleSubmit(onSubmit)}>
      <ol className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar" aria-label="Progress">
        {steps.map((s, k) => (
          <li key={s.id} className="flex items-center gap-2" aria-current={k === i ? 'step' : undefined}>
            <span className={cn('flex size-7 items-center justify-center rounded-full border text-support font-semibold tabular', k < i && 'border-primary bg-primary text-primary-foreground', k === i && 'border-primary bg-primary-soft text-primary', k > i && 'border-border text-text-secondary')}>{k < i ? <Check className="size-4" aria-label="Completed" /> : k + 1}</span>
            <span className={cn('whitespace-nowrap text-sm font-medium', k === i ? 'text-navy' : 'text-text-secondary')}>{s.title}</span>
            {k < steps.length - 1 && <span className="mx-1 h-px w-8 bg-border" aria-hidden />}
          </li>
        ))}
      </ol>
      <FormSection title={step.title} description={step.description}>{step.content}</FormSection>
      <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
        <Button type="button" variant="ghost" onClick={() => (i === 0 ? onCancel?.() : setI(i - 1))}>{i === 0 ? 'Cancel' : 'Back'}</Button>
        {last ? <Button type="submit" loading={loading}>{submitLabel}</Button> : <Button type="button" onClick={next}>Continue</Button>}
      </div>
    </FormLayout>
  );
}
