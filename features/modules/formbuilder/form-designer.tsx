'use client';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus, Trash2, X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox, OptionLabel } from '@/components/ui/checkbox';
import { ConfirmDialog, Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { run } from '@/features/exam/common';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { saveForm, type FieldType, type FormDetail, type FormField } from '@/services/formbuilder';
import { CLASS_LABELS, FormPreview } from './form-preview';

const TYPES: { value: FieldType; label: string }[] = [
  { value: 'header', label: 'Heading' }, { value: 'text', label: 'Short text' }, { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' }, { value: 'date', label: 'Date' }, { value: 'select', label: 'Dropdown' },
];
const SUBTYPES: Partial<Record<string, { value: string; label: string }[]>> = {
  header: [{ value: 'h1', label: 'Largest' }, { value: 'h2', label: 'Large' }, { value: 'h3', label: 'Medium' }, { value: 'h4', label: 'Small' }],
  text: [{ value: 'text', label: 'Any text' }, { value: 'email', label: 'Email address' }, { value: 'tel', label: 'Phone number' }, { value: 'password', label: 'Hidden characters' }, { value: 'color', label: 'Colour' }],
  textarea: [{ value: 'textarea', label: 'Plain' }, { value: 'tinymce', label: 'With formatting tools' }],
};
const typeLabel = (type: string) => TYPES.find((t) => t.value === type)?.label ?? type;

/** `key` only identifies the card on screen. */
type Draft = FormField & { key: number };
let nextKey = 0;
const draft = (field: FormField): Draft => ({ ...field, key: (nextKey += 1) });
const blank = (type: FieldType): Draft => draft({
  type, supported: true, name: '', label: '', subtype: type === 'header' ? 'h3' : type === 'text' ? 'text' : type === 'textarea' ? 'textarea' : '',
  required: false, placeholder: '', description: '', multiple: false, options: type === 'select' ? [{ label: '', value: '' }] : [],
  maxlength: null, rows: null, min: null, max: null, step: null,
});
const stripKey = ({ key: _key, ...field }: Draft): FormField => field;

/** Creates a form (`form` null) or edits one. The list of fields is saved as a whole, in the order shown. */
export function FormDesigner({ form, onClose }: { form: FormDetail | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = React.useState(form?.name ?? '');
  const [fields, setFields] = React.useState<Draft[]>(() => (form?.fields ?? []).map(draft));
  const [saving, setSaving] = React.useState(false);
  const [preview, setPreview] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  useUnsavedChanges(dirty);

  const change = (next: (current: Draft[]) => Draft[]) => { setFields(next); setDirty(true); };
  const patch = (key: number, values: Partial<FormField>) => change((s) => s.map((f) => (f.key === key ? { ...f, ...values } : f)));
  const move = (at: number, by: -1 | 1) => change((s) => {
    const next = [...s];
    [next[at], next[at + by]] = [next[at + by], next[at]];
    return next;
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await run(
      () => saveForm({ id: form?.id ?? null, version: form?.version ?? '', name, fields: fields.map(stripKey) }),
      qc, ['formbuilder-forms', 'formbuilder-form'], 'Saved',
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" onClick={() => (dirty ? setLeaving(true) : onClose())}><ArrowLeft />All forms</Button>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setPreview(true)}><Eye />Preview</Button>
          <Button type="submit" loading={saving}>{form ? 'Save changes' : 'Create form'}</Button>
        </div>
      </div>

      {!!form?.answers && (
        <Alert variant="warning" title={`${form.answers} saved answer${form.answers === 1 ? '' : 's'} use this form`}>
          Removing a field hides what people already typed into it.
        </Alert>
      )}

      <Card>
        <CardContent className="pt-5">
          <Field label="Form name" required>{(a) => <Input {...a} value={name} maxLength={255} required onChange={(e) => { setName(e.target.value); setDirty(true); }} />}</Field>
        </CardContent>
      </Card>

      <ol className="space-y-3">
        {fields.map((field, i) => (
          <li key={field.key}>
            <FieldCard field={field} index={i} count={fields.length} onPatch={(v) => patch(field.key, v)} onMove={(by) => move(i, by)}
              onRemove={() => change((s) => s.filter((f) => f.key !== field.key))} />
          </li>
        ))}
      </ol>
      {!fields.length && <p className="text-sm text-text-secondary">No fields yet. Add one below.</p>}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Add a field">
        {TYPES.map((t) => <Button key={t.value} type="button" variant="outline" size="sm" onClick={() => change((s) => [...s, blank(t.value)])}><Plus />{t.label}</Button>)}
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent title={name || 'New form'} description="Preview" size="md">
          <FormPreview fields={fields} />
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} title="Leave without saving?" description="Your changes to this form will be lost."
        confirmLabel="Leave" cancelLabel="Keep editing" destructive onConfirm={onClose} />
    </form>
  );
}

function FieldCard({ field, index, count, onPatch, onMove, onRemove }: {
  field: Draft; index: number; count: number; onPatch: (v: Partial<FormField>) => void; onMove: (by: -1 | 1) => void; onRemove: () => void;
}) {
  const id = React.useId();
  const title = `Field ${index + 1}`;
  const numberInput = (label: string, key: 'min' | 'max' | 'step' | 'rows' | 'maxlength', limits: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label}>
      {(a) => <Input {...a} {...limits} type="number" value={field[key] ?? ''} onChange={(e) => onPatch({ [key]: e.target.value === '' ? null : Number(e.target.value) })} />}
    </Field>
  );
  const subtypes = SUBTYPES[field.type];
  // a style set in the old ERP that is not in the list stays selectable
  const styleOptions = subtypes && field.subtype && !subtypes.some((s) => s.value === field.subtype) ? [...subtypes, { value: field.subtype, label: field.subtype }] : subtypes;
  const fromClasses = field.type === 'select' && CLASS_LABELS.includes(field.label);

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-navy">{title}</span>
            <Badge variant="neutral">{typeLabel(field.type)}</Badge>
          </div>
          <div className="flex gap-1">
            <Button type="button" variant="ghost" size="icon-sm" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move ${title} up`}><ArrowUp /></Button>
            <Button type="button" variant="ghost" size="icon-sm" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Move ${title} down`}><ArrowDown /></Button>
            <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label={`Remove ${title}`}><Trash2 /></Button>
          </div>
        </div>

        {!field.supported ? (
          <p className="text-sm text-text-secondary">“{field.label || field.name || field.type}” was made in the old ERP and is kept as it is. You can move or remove it.</p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={field.type === 'header' ? 'Heading text' : 'Label'} required>
                {(a) => <Input {...a} value={field.label} maxLength={500} required={field.ref === undefined} onChange={(e) => onPatch({ label: e.target.value })} />}
              </Field>
              {styleOptions && (
                <Field label={field.type === 'header' ? 'Size' : field.type === 'text' ? 'Kind of answer' : 'Editor'}>
                  {(a) => <Select {...a} value={field.subtype} options={styleOptions} onValueChange={(v) => onPatch({ subtype: v })} />}
                </Field>
              )}
              {['text', 'number', 'select'].includes(field.type) && (
                <Field label="Hint shown in the empty box">{(a) => <Input {...a} value={field.placeholder} maxLength={255} onChange={(e) => onPatch({ placeholder: e.target.value })} />}</Field>
              )}
              {field.type === 'text' && numberInput('Longest answer (characters)', 'maxlength', { min: 1, step: 1 })}
              {field.type === 'textarea' && (
                <>
                  <Field label="Help text">{(a) => <Input {...a} value={field.description} maxLength={500} onChange={(e) => onPatch({ description: e.target.value })} />}</Field>
                  {numberInput('Height (lines)', 'rows', { min: 1, max: 50, step: 1 })}
                </>
              )}
            </div>
            {field.type === 'number' && (
              <div className="grid gap-3 sm:grid-cols-3">
                {numberInput('Smallest', 'min', { step: 'any' })}
                {numberInput('Largest', 'max', { step: 'any' })}
                {numberInput('Step', 'step', { step: 'any', min: 0 })}
              </div>
            )}
            {field.type === 'select' && <Options field={field} fromClasses={fromClasses} onPatch={onPatch} />}
            {field.type !== 'header' && (
              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-2">
                  <Checkbox id={`${id}-required`} checked={field.required} onCheckedChange={(v) => onPatch({ required: v === true })} />
                  <OptionLabel id={`${id}-required`}>Required</OptionLabel>
                </div>
                {field.type === 'select' && (
                  <div className="flex items-center gap-2">
                    <Checkbox id={`${id}-multiple`} checked={field.multiple} onCheckedChange={(v) => onPatch({ multiple: v === true })} />
                    <OptionLabel id={`${id}-multiple`}>More than one choice</OptionLabel>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Options({ field, fromClasses, onPatch }: { field: Draft; fromClasses: boolean; onPatch: (v: Partial<FormField>) => void }) {
  // a saved option keeps its value (saved answers point at it); a new one takes its label as value on the server
  const [saved] = React.useState(() => new Set(field.options.map((o) => o.value).filter(Boolean)));
  const set = (at: number, label: string) => onPatch({ options: field.options.map((o, n) => (n === at ? { label, value: saved.has(o.value) ? o.value : '' } : o)) });
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">Choices</legend>
      {fromClasses && <p className="text-support text-text-secondary">A dropdown labelled “{field.label}” is filled with the institute’s classes, so you can leave this empty.</p>}
      {field.options.map((o, n) => (
        <div key={n} className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><Input aria-label={`Choice ${n + 1}`} value={o.label} maxLength={255} required onChange={(e) => set(n, e.target.value)} /></div>
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove choice ${n + 1}`} onClick={() => onPatch({ options: field.options.filter((_, x) => x !== n) })}><X /></Button>
        </div>
      ))}
      <Button type="button" variant="secondary" size="sm" onClick={() => onPatch({ options: [...field.options, { label: '', value: '' }] })}><Plus />Add choice</Button>
    </fieldset>
  );
}
