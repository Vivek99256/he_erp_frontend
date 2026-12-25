'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { liveGet } from '@/lib/api/live';

export interface PickedStudent { id: number; label: string }

/** Finds a student of the year by name or enrolment number on the server (min. 2 letters) and lets the user pick one of the matches. */
export function StudentSearchField({ label, path, value, onChange, error }: { label: string; path: string; value: PickedStudent | null; onChange: (s: PickedStudent) => void; error?: string }) {
  const [find, setFind] = React.useState('');
  const [term, setTerm] = React.useState('');
  React.useEffect(() => { const t = setTimeout(() => setTerm(find.trim()), 350); return () => clearTimeout(t); }, [find]);
  const found = useQuery({
    queryKey: ['live', 'student-search', path, term],
    queryFn: () => liveGet<{ data: { id: number; name: string; enrollment_no: string | null; class: string | null }[] }>(path, { q: term }).then((r) => r.data),
    enabled: term.length >= 2, staleTime: 30_000,
  });
  const list = found.data ?? [];
  const names = Object.fromEntries(list.map((s) => [String(s.id), `${s.name}${s.enrollment_no ? ` (${s.enrollment_no})` : ''}`]));
  const opts = list.map((s) => ({ value: String(s.id), label: `${s.name}${s.enrollment_no ? ` (${s.enrollment_no})` : ''}${s.class ? `, ${s.class}` : ''}` }));
  return (
    <Field label={label} required error={error} helper={value ? `Chosen: ${value.label}` : 'Type at least 2 letters of the name or enrolment number.'}>
      {(a) => (
        <div className="space-y-2">
          <Input {...a} value={find} placeholder="Search student" onChange={(e) => setFind(e.target.value)} />
          {term.length >= 2 && (found.isLoading ? <p className="text-support text-text-secondary">Searching</p> : opts.length === 0 ? <p className="text-support text-text-secondary">No students found.</p> : (
            <Select aria-label="Matching students" value={value ? String(value.id) : ''} placeholder="Choose from the matches" options={opts} onValueChange={(x) => onChange({ id: Number(x), label: names[x] ?? x })} />
          ))}
        </div>
      )}
    </Field>
  );
}
