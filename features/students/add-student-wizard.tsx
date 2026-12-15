'use client';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { FormWizard, FormField, type WizardStep } from '@/components/forms/form-kit';
import { Input, NumberInput, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Combobox, MultiSelect } from '@/components/ui/combobox';
import { DatePicker } from '@/components/ui/pickers';
import { FileUpload } from '@/components/ui/file-upload';
import { Checkbox, OptionLabel, Switch } from '@/components/ui/checkbox';
import { Card } from '@/components/ui/card';
import { SuccessState } from '@/components/ui/states';
import { Button } from '@/components/ui/button';
import { toast } from '@/stores/toast-store';
import { departmentOptions, electiveOptions, genderOptions, programOptions, studentSchema, type StudentForm } from './schema';

/** Multi-step Add Student wizard (React Hook Form + Zod). Submits to a mock handler. */
export function AddStudentWizard() {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false); const [done, setDone] = React.useState(false);
  const form = useForm<StudentForm>({ resolver: zodResolver(studentSchema), mode: 'onTouched',
    defaultValues: { firstName: '', lastName: '', dob: '', gender: '', email: '', phone: '', department: '', program: '', semester: 1, admissionDate: '', subjects: [], address: '', hostel: false, documents: [], consent: false as unknown as true } });
  const c = form.control;
  const steps: WizardStep<StudentForm>[] = [
    { id: 'personal', title: 'Personal', description: 'Basic identity and contact details.', fields: ['firstName', 'lastName', 'dob', 'gender', 'email', 'phone'], content: <>
      <FormField control={c} name="firstName" label="First name" required>{(f, a) => <Input {...f} {...a} placeholder="e.g. Aarav" />}</FormField>
      <FormField control={c} name="lastName" label="Last name" required>{(f, a) => <Input {...f} {...a} placeholder="e.g. Sharma" />}</FormField>
      <FormField control={c} name="dob" label="Date of birth" required>{(f, a) => <DatePicker {...a} value={f.value} onValueChange={f.onChange} max="2012-12-31" />}</FormField>
      <FormField control={c} name="gender" label="Gender" required>{(f, a) => <Select {...a} value={f.value} onValueChange={f.onChange} options={genderOptions} />}</FormField>
      <FormField control={c} name="email" label="Email" required helper="Used for portal login and notices.">{(f, a) => <Input {...f} {...a} type="email" placeholder="name@example.com" />}</FormField>
      <FormField control={c} name="phone" label="Mobile number" required>{(f, a) => <Input {...f} {...a} inputMode="tel" placeholder="10-digit number" />}</FormField>
    </> },
    { id: 'academic', title: 'Academic', description: 'Program, semester and electives.', fields: ['department', 'program', 'semester', 'admissionDate', 'subjects'], content: <>
      <FormField control={c} name="department" label="Department" required>{(f, a) => <Combobox {...a} value={f.value} onValueChange={f.onChange} options={departmentOptions} placeholder="Search department" />}</FormField>
      <FormField control={c} name="program" label="Program" required>{(f, a) => <Select {...a} value={f.value} onValueChange={f.onChange} options={programOptions} />}</FormField>
      <FormField control={c} name="semester" label="Semester" required>{(f, a) => <NumberInput {...a} value={f.value} onValueChange={f.onChange} min={1} max={8} />}</FormField>
      <FormField control={c} name="admissionDate" label="Admission date" required>{(f, a) => <DatePicker {...a} value={f.value} onValueChange={f.onChange} />}</FormField>
      <FormField control={c} name="subjects" label="Electives" required span="full">{(f, a) => <MultiSelect {...a} value={f.value} onValueChange={f.onChange} options={electiveOptions} placeholder="Choose electives" />}</FormField>
    </> },
    { id: 'extras', title: 'Documents', description: 'Address, hostel preference and supporting documents.', fields: ['documents', 'consent'], content: <>
      <FormField control={c} name="address" label="Address" span="full">{(f, a) => <Textarea {...f} {...a} placeholder="Street, city, state, PIN" />}</FormField>
      <FormField control={c} name="hostel" label="Hostel accommodation">{(f, a) => <div className="flex items-center gap-3"><Switch id={a.id} checked={f.value} onCheckedChange={f.onChange} /><OptionLabel id={a.id}>Requires hostel</OptionLabel></div>}</FormField>
      <FormField control={c} name="documents" label="Documents" required span="full" helper="Marksheets, ID proof, photograph.">{(f, a) => <FileUpload {...a} multiple files={f.value} onFilesChange={f.onChange} onError={(m) => toast.error('Upload failed', m)} accept=".pdf,.jpg,.png" />}</FormField>
      <FormField control={c} name="consent" label="Declaration" required span="full">{(f, a) => <div className="flex items-start gap-3"><Checkbox id={a.id} aria-invalid={a['aria-invalid']} checked={f.value === true} onCheckedChange={(v) => f.onChange(v === true)} /><OptionLabel id={a.id}>I confirm the information provided is correct.</OptionLabel></div>}</FormField>
    </> },
  ];
  const submit = async (v: StudentForm) => { setSaving(true); await new Promise((r) => setTimeout(r, 900)); setSaving(false); setDone(true); toast.success('Student added', `${v.firstName} ${v.lastName} was saved (mock)`); };
  if (done) return <Card><SuccessState title="Student added successfully" description="The record was created (mock submission)." action={<div className="flex gap-2"><Button variant="outline" onClick={() => { form.reset(); setDone(false); }}>Add another</Button><Button onClick={() => router.push('/academics/students/directory')}>Go to directory</Button></div>} /></Card>;
  return <Card className="max-w-4xl p-6"><FormWizard form={form} steps={steps} onSubmit={submit} loading={saving} submitLabel="Create student" onCancel={() => router.push('/academics/students/directory')} /></Card>;
}
