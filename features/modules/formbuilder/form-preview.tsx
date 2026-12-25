'use client';
import * as React from 'react';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { FormField } from '@/services/formbuilder';

/** A dropdown with one of these labels is filled from the institute's classes when the form is used. */
export const CLASS_LABELS = ['Standard', 'Subject', 'Chapters'];

/** How the form looks to the person filling it in. Nothing typed here is sent anywhere. */
export function FormPreview({ fields }: { fields: FormField[] }) {
  if (!fields.length) return <p className="text-sm text-text-secondary">This form has no fields yet.</p>;
  return (
    <div className="space-y-4">
      {fields.map((field, i) => <PreviewField key={field.ref ?? `new-${i}`} field={field} />)}
    </div>
  );
}

function PreviewField({ field }: { field: FormField }) {
  const id = React.useId();
  const [choice, setChoice] = React.useState('');
  const [picked, setPicked] = React.useState<string[]>([]);
  const label = field.label || '(no label)';

  if (!field.supported) {
    return <p className="text-sm text-text-secondary">{label}: this kind of field ({field.type}) is not drawn by the form page.</p>;
  }
  if (field.type === 'header') {
    return <h3 className={field.subtype === 'h1' ? 'text-section text-navy' : 'text-card-title text-navy'}>{label}</h3>;
  }
  if (field.type === 'select') {
    const fromClasses = CLASS_LABELS.includes(field.label);
    const helper = fromClasses ? "Filled with the institute's classes when the form is used." : undefined;
    const options = field.options.filter((o) => o.label);
    if (field.multiple) {
      return (
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-foreground">{label}{field.required && <span className="ml-0.5 text-danger-fg">*</span>}</legend>
          {options.map((o, n) => (
            <div key={n} className="flex items-center gap-2">
              <Checkbox id={`${id}-${n}`} checked={picked.includes(o.value || o.label)}
                onCheckedChange={(on) => setPicked((s) => (on === true ? [...s, o.value || o.label] : s.filter((v) => v !== (o.value || o.label))))} />
              <OptionLabel id={`${id}-${n}`}>{o.label}</OptionLabel>
            </div>
          ))}
          {helper && <p className="text-support text-text-secondary">{helper}</p>}
        </fieldset>
      );
    }
    return (
      <Field label={label} required={field.required} helper={helper}>
        {(a) => <Select {...a} value={choice} onValueChange={setChoice} placeholder={field.placeholder || 'Select...'}
          options={options.map((o) => ({ value: o.value || o.label, label: o.label }))} />}
      </Field>
    );
  }
  if (field.type === 'textarea') {
    return (
      <Field label={label} required={field.required} helper={field.description || (field.subtype === 'tinymce' ? 'Shown with a text editor on the form page.' : undefined)}>
        {(a) => <Textarea {...a} rows={field.rows ?? 3} />}
      </Field>
    );
  }
  return (
    <Field label={label} required={field.required}>
      {(a) => (
        <Input {...a} type={field.type === 'text' ? field.subtype || 'text' : field.type} placeholder={field.placeholder} autoComplete="off"
          maxLength={field.maxlength ?? undefined} min={field.min ?? undefined} max={field.max ?? undefined} step={field.step ?? undefined} />
      )}
    </Field>
  );
}
