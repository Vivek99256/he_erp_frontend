import { liveDelete, liveGet, livePost, livePut } from '@/lib/api/live';

/** API of the Form Builder (Laravel routes/modules/form_builder.php). */
export type FieldType = 'header' | 'text' | 'textarea' | 'number' | 'date' | 'select';

export interface FieldOption { label: string; value: string }

/** A field as the server describes it. `type` can also be a kind made in the old ERP that this screen cannot edit. */
export interface FormField {
  /** Position in the stored form when it was read; absent on a field that is not saved yet. */
  ref?: number;
  type: FieldType | (string & {});
  supported: boolean;
  name: string;
  label: string;
  subtype: string;
  required: boolean;
  placeholder: string;
  description: string;
  multiple: boolean;
  options: FieldOption[];
  maxlength: number | null;
  rows: number | null;
  min: number | null;
  max: number | null;
  step: number | null;
}

export interface FormRights { add: boolean; edit: boolean; delete: boolean }
export interface FormSummary { id: number; name: string; fields: number; answers: number; updated_at: string | null }
export interface FormList { data: FormSummary[]; meta: { ready: boolean; message: string | null; can: FormRights } }
export interface FormDetail { id: number; name: string; fields: FormField[]; answers: number; version: string; can: FormRights }

export const fetchForms = () => liveGet<FormList>('formbuilder/forms');
export const fetchForm = (id: number) => liveGet<{ data: FormDetail }>(`formbuilder/forms/${id}`).then((r) => r.data);

/** The order of `fields` is the order of the form; a saved field that is left out is removed. */
export function saveForm(form: { id: number | null; version: string; name: string; fields: FormField[] }) {
  const body = {
    name: form.name,
    version: form.version,
    // a kind of field this screen cannot edit only says where it goes; the server keeps it as stored
    fields: form.fields.map(({ supported, name: _name, ...field }) => (supported ? field : { ref: field.ref, type: field.type })),
  };
  return form.id
    ? livePut<{ message: string; id: number }>(`formbuilder/forms/${form.id}`, body)
    : livePost<{ message: string; id: number }>('formbuilder/forms', body);
}

export const deleteForm = (id: number) => liveDelete<{ message: string }>(`formbuilder/forms/${id}`);
