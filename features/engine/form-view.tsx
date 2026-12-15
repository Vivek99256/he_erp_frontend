'use client';
import * as React from 'react';
import { useForm, type Control, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Checkbox, OptionLabel, RadioGroup, RadioGroupItem, Switch } from '@/components/ui/checkbox';
import { DatePicker, DateRangePicker, TimePicker, type DateRange } from '@/components/ui/pickers';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, PasswordInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormActions, FormField, FormLayout, FormSection, FormWizard, type WizardStep } from '@/components/forms/form-kit';
import { toast } from '@/stores/toast-store';
import type { FieldSpec, FormSpec } from './types';

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function schemaFor(fields: FieldSpec[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const fl of fields) {
    const req = !!fl.required;
    let s: z.ZodType;
    switch (fl.kind) {
      case 'email': s = req ? z.string().email('Enter a valid email address') : z.union([z.literal(''), z.string().email('Enter a valid email address')]); break;
      case 'phone': s = req ? z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number') : z.union([z.literal(''), z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number')]); break;
      case 'number': case 'money': {
        s = z.string().refine((v) => (!req && v === '') || (v !== '' && !Number.isNaN(Number(v))), req ? `Enter ${lower(fl.label)}` : 'Enter a number')
          .refine((v) => v === '' || fl.min === undefined || Number(v) >= fl.min, `Minimum ${fl.min}`).refine((v) => v === '' || fl.max === undefined || Number(v) <= fl.max, `Maximum ${fl.max}`); break;
      }
      case 'select': case 'radio': case 'date': case 'time': s = req ? z.string().min(1, fl.kind === 'date' || fl.kind === 'time' ? `Pick ${lower(fl.label)}` : `Select ${lower(fl.label)}`) : z.string().optional(); break;
      case 'daterange': s = req ? z.object({ from: z.string().optional(), to: z.string().optional() }).refine((v) => !!v.from && !!v.to, 'Pick a start and end date') : z.object({ from: z.string().optional(), to: z.string().optional() }).optional(); break;
      case 'checks': s = req ? z.array(z.string()).min(1, `Choose at least one ${lower(fl.label)}`) : z.array(z.string()); break;
      case 'switch': s = z.boolean(); break;
      case 'checkbox': s = req ? z.boolean().refine((v) => v === true, `${fl.label} is required`) : z.boolean(); break;
      case 'file': s = req ? z.array(z.custom<File>()).min(1, 'Upload at least one file') : z.array(z.custom<File>()); break;
      default: {
        let t = z.string(); if (req) t = t.trim().min(1, `Enter ${lower(fl.label)}`);
        if (fl.pattern) { const { re, message } = fl.pattern; s = t.refine((v) => v === '' || new RegExp(re).test(v), message); } else s = req ? t : z.string().optional();
      }
    }
    shape[fl.name] = s;
  }
  return z.object(shape);
}

function defaultsFor(fields: FieldSpec[]): FieldValues {
  const d: FieldValues = {};
  for (const fl of fields) d[fl.name] = fl.default ?? (fl.kind === 'switch' || fl.kind === 'checkbox' ? false : fl.kind === 'checks' || fl.kind === 'file' ? [] : fl.kind === 'daterange' ? {} : '');
  return d;
}

/** Renders one field with the matching EduVanta control, bound to react-hook-form. */
export function SpecField({ control, field }: { control: Control<any>; field: FieldSpec }) {
  return (
    <FormField control={control} name={field.name} label={field.label} required={field.required} helper={field.helper} span={field.span}>
      {(fv, a) => {
        switch (field.kind) {
          case 'textarea': return <Textarea {...fv} {...a} placeholder={field.placeholder} />;
          case 'password': return <PasswordInput {...fv} {...a} autoComplete="new-password" />;
          case 'select': return <Select {...a} value={fv.value} onValueChange={fv.onChange} placeholder={field.placeholder ?? 'Select...'} options={(field.options ?? []).map((v) => ({ value: v, label: v }))} />;
          case 'date': return <DatePicker {...a} value={fv.value} onValueChange={fv.onChange} />;
          case 'time': return <TimePicker {...a} value={fv.value} onValueChange={fv.onChange} />;
          case 'daterange': return <DateRangePicker {...a} value={fv.value as DateRange} onValueChange={fv.onChange} />;
          case 'file': return <FileUpload id={a.id} files={fv.value ?? []} onFilesChange={fv.onChange} accept={field.accept} maxSizeMB={field.maxSizeMB ?? 5} multiple={field.multiple ?? true} aria-invalid={a['aria-invalid']} aria-describedby={a['aria-describedby']} onError={(m) => toast.error('File rejected', m)} />;
          case 'switch': return <div className="flex items-center gap-3 pt-1"><Switch id={a.id} checked={!!fv.value} onCheckedChange={fv.onChange} aria-label={field.label} /><OptionLabel id={a.id}>{fv.value ? 'On' : 'Off'}</OptionLabel></div>;
          case 'checkbox': return <div className="flex items-center gap-2 pt-1"><Checkbox id={a.id} checked={!!fv.value} onCheckedChange={(v) => fv.onChange(v === true)} aria-invalid={a['aria-invalid']} /><OptionLabel id={a.id}>{field.placeholder ?? 'Yes'}</OptionLabel></div>;
          case 'radio': return <RadioGroup value={fv.value} onValueChange={fv.onChange} className="flex flex-wrap gap-x-5 gap-y-2 pt-1.5" aria-label={field.label}>{(field.options ?? []).map((o) => { const rid = `${a.id}-${o}`; return <div key={o} className="flex items-center gap-2"><RadioGroupItem id={rid} value={o} /><OptionLabel id={rid}>{o}</OptionLabel></div>; })}</RadioGroup>;
          case 'checks': return <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1.5" role="group" aria-label={field.label}>{(field.options ?? []).map((o) => { const rid = `${a.id}-${o}`; const cur: string[] = fv.value ?? []; return <div key={o} className="flex items-center gap-2"><Checkbox id={rid} checked={cur.includes(o)} onCheckedChange={(v) => fv.onChange(v ? [...cur, o] : cur.filter((x) => x !== o))} /><OptionLabel id={rid}>{o}</OptionLabel></div>; })}</div>;
          case 'money': return <Input {...fv} {...a} inputMode="decimal" leading={<span aria-hidden>₹</span>} placeholder={field.placeholder ?? '0'} />;
          case 'number': return <Input {...fv} {...a} type="number" inputMode="decimal" min={field.min} max={field.max} placeholder={field.placeholder} />;
          case 'email': return <Input {...fv} {...a} type="email" autoComplete="off" placeholder={field.placeholder} />;
          case 'phone': return <Input {...fv} {...a} type="tel" inputMode="numeric" maxLength={10} placeholder={field.placeholder ?? '10-digit mobile number'} />;
          default: return <Input {...fv} {...a} placeholder={field.placeholder} />;
        }
      }}
    </FormField>
  );
}

export function FormView({ spec, label }: { spec: FormSpec; label: string }) {
  const router = useRouter(); const [saving, setSaving] = React.useState(false);
  const all = React.useMemo(() => spec.sections.flatMap((s) => s.fields), [spec]);
  const form = useForm<FieldValues>({ resolver: zodResolver(schemaFor(all)) as any, mode: 'onTouched', defaultValues: defaultsFor(all) });
  const save = async () => { setSaving(true); await new Promise((r) => setTimeout(r, 700)); setSaving(false); toast.success(spec.successMessage ?? `${spec.title ?? label} saved`, 'Sample submission: nothing was sent to a server'); form.reset(defaultsFor(all)); };
  const sectionNodes = spec.sections.map((s) => (
    <React.Fragment key={s.title}>{s.fields.map((fl) => <SpecField key={fl.name} control={form.control} field={fl} />)}</React.Fragment>
  ));

  if (spec.wizard) {
    const steps: WizardStep<FieldValues>[] = spec.sections.map((s, i) => ({ id: `step-${i}`, title: s.title, description: s.description, fields: s.fields.map((x) => x.name), content: sectionNodes[i] }));
    return <Card className="mx-auto max-w-4xl p-6"><FormWizard form={form} steps={steps} onSubmit={save} submitLabel={spec.submitLabel ?? 'Submit'} loading={saving} onCancel={() => router.back()} /></Card>;
  }
  return (
    <Card className={spec.width === 'wide' ? 'p-6 pb-3' : 'mx-auto max-w-4xl p-6 pb-3'}>
      <FormLayout onSubmit={form.handleSubmit(save)}>
        {spec.sections.map((s, i) => <FormSection key={s.title} title={s.title} description={s.description} columns={s.columns ?? 2}>{sectionNodes[i]}</FormSection>)}
        <FormActions sticky submitLabel={spec.submitLabel ?? 'Save'} loading={saving} dirty={form.formState.isDirty} onReset={() => form.reset(defaultsFor(all))} onCancel={() => router.back()} />
      </FormLayout>
    </Card>
  );
}
