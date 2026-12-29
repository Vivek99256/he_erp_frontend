'use client';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { Posting, RecruitmentData } from '@/services/recruitment';

export const NONE = 'none';
export const picks = (rows: { id: number; name: string }[] | undefined, blank: string) => [{ value: NONE, label: blank }, ...(rows ?? []).map((r) => ({ value: String(r.id), label: r.name }))];
export const words = (values: string[], blank: string) => [{ value: NONE, label: blank }, ...values.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))];

/** A new or existing job opening. A new one can instead be sent for approval as a requisition. */
export function PostingForm({ posting: p, options, onSave, onClose }: {
  posting: Posting | null; options: RecruitmentData['options']; onSave: (body: Record<string, unknown>) => Promise<boolean>; onClose: () => void;
}) {
  const pickOf = (v: number | string | null | undefined) => (v ? String(v) : NONE);
  const [v, setV] = React.useState({
    title: p?.title ?? '', department_id: pickOf(p?.department_id), jobrole_id: pickOf(p?.jobrole_id), hiring_manager_id: pickOf(p?.hiring_manager_id),
    location: p?.location ?? '', employment_type: p?.employment_type ?? '', work_mode: pickOf(p?.work_mode), experience: p?.experience ?? '',
    education: p?.education ?? '', priority_level: pickOf(p?.priority_level), positions: String(p?.positions ?? 1), min_salary: p?.min_salary ?? '',
    max_salary: p?.max_salary ?? '', start_date: p?.start_date ?? '', deadline: p?.deadline ?? '', skills: p?.skills ?? '',
    certifications: p?.certifications ?? '', benefits: p?.benefits ?? '', description: p?.description ?? '', status: p?.status ?? 'draft',
  });
  const [busy, setBusy] = React.useState('');
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));
  const save = async (approval: boolean) => {
    setBusy(approval ? 'approval' : 'save');
    const none = (x: string) => (x === NONE || x === '' ? null : x);
    const ok = await onSave({
      title: v.title.trim(), department_id: none(v.department_id), jobrole_id: none(v.jobrole_id), hiring_manager_id: none(v.hiring_manager_id),
      location: none(v.location), employment_type: none(v.employment_type), work_mode: none(v.work_mode), experience: none(v.experience),
      education: none(v.education), priority_level: none(v.priority_level), positions: Number(v.positions) || 1, min_salary: none(v.min_salary),
      max_salary: none(v.max_salary), start_date: none(v.start_date), deadline: none(v.deadline), skills: none(v.skills),
      certifications: none(v.certifications), benefits: none(v.benefits), description: none(v.description), status: v.status, send_for_approval: approval,
    });
    setBusy('');
    if (ok) onClose();
  };
  const text = (label: string, key: keyof typeof v, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} required={extra.required}>{(f) => <Input {...f} maxLength={255} {...extra} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );
  const area = (label: string, key: keyof typeof v, rows = 2) => (
    <Field label={label}>{(f) => <Textarea {...f} rows={rows} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );
  const select = (label: string, key: keyof typeof v, choices: { value: string; label: string }[]) => (
    <Field label={label}>{(f) => <Select {...f} value={v[key]} onValueChange={(x) => set({ [key]: x })} options={choices} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={p ? 'Edit job opening' : 'New job opening'} description="Only published openings are shown on the careers page. Salary is never shown there.">
        <div className="max-h-[65vh] space-y-3 overflow-y-auto px-0.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {text('Job title', 'title', { required: true })}
            {select('Department', 'department_id', picks(options.departments, 'Not set'))}
            {select('Job role', 'jobrole_id', picks(options.roles, 'Not set'))}
            {select('Hiring manager', 'hiring_manager_id', picks(options.staff, 'Not set'))}
            {text('Location', 'location')}
            {text('Employment type', 'employment_type', { placeholder: 'Full time, part time, visiting…', maxLength: 100 })}
            {select('Work mode', 'work_mode', words(['onsite', 'hybrid', 'remote'], 'Not set'))}
            {select('Priority', 'priority_level', words(['low', 'medium', 'high', 'urgent'], 'Not set'))}
            {text('Experience', 'experience')}
            {text('Education', 'education')}
            {text('Number of positions', 'positions', { type: 'number', min: 1 })}
            {select('Status', 'status', [{ value: 'draft', label: 'Draft' }, { value: 'active', label: 'Published' }, { value: 'inactive', label: 'On hold' }, { value: 'closed', label: 'Closed' }])}
            {text('Lowest salary', 'min_salary', { type: 'number', min: 0 })}
            {text('Highest salary', 'max_salary', { type: 'number', min: 0 })}
            {text('Start date', 'start_date', { type: 'date' })}
            {text('Closing date', 'deadline', { type: 'date' })}
          </div>
          {area('Description', 'description', 4)}
          {area('Skills', 'skills')}
          {area('Certifications', 'certifications')}
          {area('Benefits', 'benefits')}
        </div>
        <div className="flex flex-wrap justify-end gap-2 pt-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          {!p && <Button variant="outline" disabled={!v.title.trim() || !!busy} loading={busy === 'approval'} onClick={() => save(true)}>Send for approval</Button>}
          <Button disabled={!v.title.trim() || !!busy} loading={busy === 'save'} onClick={() => save(false)}>Save</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
