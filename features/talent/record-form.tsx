'use client';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { RESUME_MAX_BYTES } from '@/lib/resume-file';

/** A small dialog form described by its fields. Empty values are sent as null. */
export interface FormField {
  key: string; label: string; type?: 'text' | 'date' | 'time' | 'number' | 'email' | 'url' | 'area' | 'select' | 'file'; required?: boolean;
  options?: { value: string; label: string }[]; accept?: string;
}
// not 'none': some option lists use that as a real value (e.g. an event that does not repeat)
const EMPTY = '__unset';

const readFile = (file: File) => new Promise<{ name: string; data: string }>((resolve, reject) => {
  if (file.size > RESUME_MAX_BYTES) return reject(new Error('The file may be at most 5 MB.'));
  const reader = new FileReader();
  reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] ?? '' });
  reader.onerror = () => reject(new Error('The file could not be read.'));
  reader.readAsDataURL(file);
});

export function RecordForm({ title, description, fields, initial, onSave, onClose }: {
  title: string; description?: string; fields: FormField[]; initial?: Record<string, unknown>;
  onSave: (values: () => Promise<Record<string, unknown>>) => Promise<boolean>; onClose: () => void;
}) {
  const [v, setV] = React.useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type !== 'file').map((f) => {
    const value = initial?.[f.key];
    return [f.key, value === null || value === undefined || value === '' ? (f.type === 'select' ? EMPTY : '') : String(typeof value === 'boolean' ? Number(value) : value)];
  })));
  const [file, setFile] = React.useState<File | null>(null);
  const [busy, setBusy] = React.useState(false);
  const set = (key: string, value: string) => setV((s) => ({ ...s, [key]: value }));
  const missing = fields.some((f) => f.required && (!v[f.key]?.trim() || v[f.key] === EMPTY));
  const save = async () => {
    setBusy(true);
    const ok = await onSave(async () => {
      const body: Record<string, unknown> = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' || x === EMPTY ? null : x]));
      const fileField = fields.find((f) => f.type === 'file');
      if (fileField && file) body[fileField.key] = await readFile(file);
      return body;
    });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={title} description={description ?? ''}>
        <div className="grid max-h-[65vh] gap-3 overflow-y-auto px-0.5 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.key} className={field.type === 'area' ? 'sm:col-span-2' : ''}>
              <Field label={field.label} required={field.required}>
                {(p) => field.type === 'select' ? <Select {...p} value={v[field.key]} onValueChange={(x) => set(field.key, x)} options={[{ value: EMPTY, label: 'Not set' }, ...(field.options ?? [])]} />
                  : field.type === 'area' ? <Textarea {...p} rows={3} value={v[field.key]} onChange={(e) => set(field.key, e.target.value)} />
                  : field.type === 'file' ? <Input {...p} type="file" accept={field.accept} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  : <Input {...p} type={field.type ?? 'text'} value={v[field.key]} onChange={(e) => set(field.key, e.target.value)} />}
              </Field>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={missing} onClick={save}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
