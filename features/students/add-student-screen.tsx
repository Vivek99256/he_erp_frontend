'use client';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { AcademicScopeSelects } from '@/components/filters/academic-scope-selects';
import { Skeleton } from '@/components/ui/skeleton';
import { SuccessState } from '@/components/ui/states';
import { MOCK_NOTICE } from '@/lib/mock/gen';
import { useSession } from '@/hooks/use-session';
import { toast } from '@/stores/toast-store';
import { createStudent } from '@/services/students';
import { useLabels } from '@/hooks/use-labels';
import { divisionsForStandard, useAcademicLookups } from './live-hooks';
import { AddStudentWizard } from './add-student-wizard';
import type { CustomProps } from '@/features/engine/types';

/** Add student: live API form when connected to Laravel, otherwise the demo wizard. */
export function AddStudentScreen({ label }: CustomProps) {
  const { data: session } = useSession();
  if (!session?.live) {
    return (
      <>
        <PageHeader title={label} description="Three steps: personal details, academic placement, then address and documents." />
        <AddStudentWizard />
        <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
      </>
    );
  }
  return <LiveAddStudent />;
}

function LiveAddStudent() {
  const L = useLabels('add_student.index'); // words renamed in Language setting
  const router = useRouter();
  const { data: lookups, isLoading } = useAcademicLookups();
  const [saving, setSaving] = React.useState(false);
  const [createdId, setCreatedId] = React.useState<number | null>(null);
  const [section, setSection] = React.useState(''); // only narrows the semester list
  const [form, setForm] = React.useState({
    enrollment_no: '',
    first_name: '',
    middle_name: '',
    last_name: '',
    father_name: '',
    mother_name: '',
    gender: 'M',
    dob: '',
    mobile: '',
    mother_mobile: '',
    email: '',
    standard_id: '',
    division_id: '',
    roll_no: '',
    student_quota: '',
    house_id: '',
    admission_date: new Date().toISOString().slice(0, 10),
    address: '',
    city: '',
    state: '',
    pincode: '',
  });

  React.useEffect(() => {
    if (!lookups) return;
    setForm((prev) => ({
      ...prev,
      enrollment_no: prev.enrollment_no || lookups.next_enrollment_no || '',
      standard_id: prev.standard_id || (lookups.standards[0] ? String(lookups.standards[0].id) : ''),
    }));
  }, [lookups]);

  const divOpts = React.useMemo(
    () => divisionsForStandard(lookups?.divisions ?? [], lookups?.std_div_map ?? [], form.standard_id),
    [lookups, form.standard_id],
  );

  React.useEffect(() => {
    if (divOpts.length > 0 && !divOpts.some((d) => String(d.id) === form.division_id)) {
      setForm((prev) => ({ ...prev, division_id: String(divOpts[0].id) }));
    }
  }, [divOpts, form.division_id]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.standard_id || !form.division_id) {
      toast.error('Select semester and division');
      return;
    }
    setSaving(true);
    try {
      const res = await createStudent({
        ...form,
        standard_id: Number(form.standard_id),
        division_id: Number(form.division_id),
        roll_no: form.roll_no ? Number(form.roll_no) : null,
        house_id: form.house_id ? Number(form.house_id) : null,
        pincode: form.pincode ? Number(form.pincode) : null,
      });
      setCreatedId(res.data.id);
      toast.success('Student added', `${form.first_name} ${form.last_name} saved to ERP`);
    } catch (err) {
      toast.error('Could not create student', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) return <Skeleton className="h-96 w-full rounded-card" />;

  if (createdId !== null) {
    return (
      <Card className="p-6">
        <SuccessState
          title="Student added successfully"
          description={`Student #${createdId} (${form.first_name} ${form.last_name}) has been enrolled for this academic year.`}
          action={
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setCreatedId(null);
                  setForm((f) => ({ ...f, enrollment_no: '', first_name: '', middle_name: '', last_name: '', mobile: '', email: '' }));
                }}
              >
                <UserPlus className="size-4" />
                Add another student
              </Button>
              <Button onClick={() => router.back()}>
                <CheckCircle2 className="size-4" />
                Done
              </Button>
            </div>
          }
        />
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <form onSubmit={submit} className="space-y-6">
        <div>
          <h2 className="text-card-title text-navy">Personal &amp; guardian details</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Enrolment no">{(a) => <Input {...a} value={form.enrollment_no} onChange={(e) => setForm((f) => ({ ...f, enrollment_no: e.target.value }))} />}</Field>
            <Field label="First name" required>{(a) => <Input {...a} required value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} placeholder="e.g. Aarav" />}</Field>
            <Field label="Middle name">{(a) => <Input {...a} value={form.middle_name} onChange={(e) => setForm((f) => ({ ...f, middle_name: e.target.value }))} />}</Field>
            <Field label="Last name" required>{(a) => <Input {...a} required value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} placeholder="e.g. Patel" />}</Field>
            <Field label="Gender" required>
              {(a) => <Select {...a} value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))} options={[{ value: 'M', label: 'Male' }, { value: 'F', label: 'Female' }, { value: 'O', label: 'Other' }]} />}
            </Field>
            <Field label="Date of birth">{(a) => <Input {...a} type="date" value={form.dob} onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))} />}</Field>
            <Field label={L('mobile', 'Mobile number')} required>{(a) => <Input {...a} required value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))} placeholder="10-digit number" />}</Field>
            <Field label="Email">{(a) => <Input {...a} type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="name@example.com" />}</Field>
            <Field label={L('fathername', 'Father name')}>{(a) => <Input {...a} value={form.father_name} onChange={(e) => setForm((f) => ({ ...f, father_name: e.target.value }))} />}</Field>
            <Field label="Mother name">{(a) => <Input {...a} value={form.mother_name} onChange={(e) => setForm((f) => ({ ...f, mother_name: e.target.value }))} />}</Field>
            <Field label="Mother mobile">{(a) => <Input {...a} value={form.mother_mobile} onChange={(e) => setForm((f) => ({ ...f, mother_mobile: e.target.value }))} />}</Field>
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <h2 className="text-card-title text-navy">Academic placement</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AcademicScopeSelects
              lookups={lookups}
              requireSemesterOption
              required={{ standard: true, division: true }}
              allLabels={{ grade: 'All sections', division: 'Choose a division' }}
              value={{ gradeId: section, standardId: form.standard_id, divisionId: form.division_id }}
              onChange={(next) => { setSection(next.gradeId); setForm((f) => ({ ...f, standard_id: next.standardId, division_id: next.divisionId })); }}
            />
            <Field label="Roll no">{(a) => <Input {...a} type="number" min={1} value={form.roll_no} onChange={(e) => setForm((f) => ({ ...f, roll_no: e.target.value }))} />}</Field>
            <Field label="Admission quota">
              {(a) => <Select {...a} value={form.student_quota || '__none'} onValueChange={(v) => setForm((f) => ({ ...f, student_quota: v === '__none' ? '' : v }))} options={[{ value: '__none', label: 'None' }, ...(lookups?.quotas ?? []).map((q) => ({ value: String(q.id), label: q.title }))]} />}
            </Field>
            <Field label={L('house', 'House')}>
              {(a) => <Select {...a} value={form.house_id || '__none'} onValueChange={(v) => setForm((f) => ({ ...f, house_id: v === '__none' ? '' : v }))} options={[{ value: '__none', label: 'None' }, ...(lookups?.houses ?? []).map((h) => ({ value: String(h.id), label: h.house_name }))]} />}
            </Field>
            <Field label="Admission date">{(a) => <Input {...a} type="date" value={form.admission_date} onChange={(e) => setForm((f) => ({ ...f, admission_date: e.target.value }))} />}</Field>
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <h2 className="text-card-title text-navy">Address</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field label="Street address">{(a) => <Textarea {...a} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />}</Field>
            </div>
            <Field label="City">{(a) => <Input {...a} value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />}</Field>
            <Field label="State">{(a) => <Input {...a} value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))} />}</Field>
            <Field label="PIN code">{(a) => <Input {...a} type="number" value={form.pincode} onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))} />}</Field>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="submit" loading={saving}>Create student</Button>
        </div>
      </form>
    </Card>
  );
}
